// How often bots raid you: whole days away on the real rules and sim.
//   node tools/raids.ts [worlds] [age]
// Defaults to 60 worlds (seeds 7 and up), each entered 10 days before the measured day. Each row is a
// shade that stays away for one day in each world, unmarked and then Bloodmarked, and reads raids in
// seed 7, on the middle day, on the busiest one and on average.
import { createRequire } from 'node:module';
import { makeBots } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { pointsAt } from '../src/rules/curve.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { pkState } from '../src/rules/pk.ts';
import { catchUpWithRaids, type RaidRecord } from '../src/rules/raid.ts';
import { spendByPreset, type Path, type Preset, type Shade } from '../src/rules/shade.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

const DAY = 24 * 3600000;
/** When the measured day begins. */
export const START = Date.UTC(2026, 11, 24);

export interface Row { level: number; name: string; path: Path; preset?: Preset; purse: number }

/** The five shades of the report that asked for a cap, with their test purses. */
export const ROWS: Row[] = [
  { level: 22, name: 'archer', path: 'bow', purse: 21000 },
  { level: 38, name: 'mage', path: 'staff', purse: 140000 },
  { level: 52, name: 'tank', path: 'blade', preset: 'tank', purse: 990000 },
  { level: 90, name: 'mage', path: 'staff', purse: 12300000 },
  { level: 100, name: 'blade', path: 'blade', purse: 98800000 }
];

/** `age` is how many days the shade has been in the world. */
export function shadeFor(row: Row, seed: number, age = 10): Shade {
  const shade = sampleShade('Target', row.level, row.path, seed);
  if (row.preset) {
    shade.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 };
    shade.unspent = pointsAt(row.level);
    spendByPreset(shade, row.preset);
  }
  shade.created = START - age * DAY;
  shade.purse = row.purse;
  shade.lastSeen = START;
  return shade;
}

/** The raids of one day away in each of `worlds` worlds, seeds 7 and up. */
export function raidDays(row: Row, marked: boolean, worlds: number, age = 10): RaidRecord[][] {
  return Array.from({ length: worlds }, (_, i) => {
    const shade = shadeFor(row, 7 + i, age);
    if (marked) pkState(shade, START).markedUntil = START + 2 * DAY;
    return catchUpWithRaids(shade, makeBots(shade.seed, shade.created), START + DAY, sim).raids;
  });
}

export function summary(days: RaidRecord[][]) {
  const counts = days.map(d => d.length).sort((a, b) => a - b);
  const all = days.flat();
  return {
    first: days[0]!.length,
    median: (counts[(counts.length - 1) >> 1]! + counts[counts.length >> 1]!) / 2,
    most: counts[counts.length - 1],
    mean: all.length / days.length,
    off: all.length ? all.filter(r => r.won).length / all.length : 0
  };
}

if (import.meta.main) {
  const [worlds = '60', age = '10'] = process.argv.slice(2);
  console.log(`Raids in one day away, ${worlds} worlds, ${age} days after arrival.`);
  console.log('Shade           CL   seed 7  median  most  mean  driven off');
  const line = (row: Row, marked: boolean) => {
    const t = summary(raidDays(row, marked, Number(worlds), Number(age)));
    console.log(`${`L${row.level} ${row.name}`.padEnd(15)} ${String(combatLevel(shadeFor(row, 7).stats)).padStart(2)}   ${String(t.first).padStart(6)}  ${String(t.median).padStart(6)}  ${String(t.most).padStart(4)}  ${t.mean.toFixed(1).padStart(4)}  ${String(Math.round(t.off * 100)).padStart(9)}%`);
  };
  for (const marked of [false, true]) {
    console.log(marked ? '-- Bloodmarked' : '-- unmarked');
    for (const row of ROWS) line(row, marked);
  }
  // A thin purse, about a level's worth of hunting, at every tenth level.
  for (const marked of [false, true]) {
    console.log(marked ? '-- by level, Bloodmarked, purse 100 x level' : '-- by level, unmarked, purse 100 x level');
    for (const level of [20, 30, 40, 50, 60, 70, 80, 90, 100]) line({ level, name: 'blade', path: 'blade', purse: 100 * level }, marked);
  }
}
