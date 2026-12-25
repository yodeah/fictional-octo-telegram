// Weapon balance as the game plays it: both fighters are built by rules/build.ts from a sample shade
// of the path that fits the weapon (Blade, Bow or Staff preset; stats, hp, armor and tier from the save
// rules). A staff is named with its spellbook, as staff:ember, staff:frost or staff:storm.
// tools/fight-lab.js asks the same question on bare, unrated sim fighters; this one includes the
// hit roll, glances and stat power, so its numbers are the ones a player sees.
//   node tools/arena-balance.ts [bouts per pair] [level] [weapon ... | melee | ranged | all]
// Prints each weapon's average win rate, its worst and best matchup, bout length and draw rate.
// Seeded: a number changes only when the sim, the data or the rules do. Also used by
// tests/arena-balance.test.ts, which pins the spread.
import { createRequire } from 'node:module';
import { sampleShade, shadeFighter, type LineupSlot } from '../src/rules/build.ts';
import { weapons as ruleWeapons } from '../src/rules/gear.ts';
import { grimoires, type Book } from '../src/rules/magic.ts';
import type { Path } from '../src/rules/shade.ts';

const load = createRequire(import.meta.url);
const { createBattle, step } = load('../public/engine/sim.js');
const DT = 1 / 60, LIMIT = 150;

const own = (style: string) => Object.keys(ruleWeapons).filter(k => ruleWeapons[k]!.style === style && !ruleWeapons[k]!.base);
export const meleeWeapons = own('melee');
export const rangedWeapons = own('ranged');
export const staves = (Object.keys(grimoires) as Book[]).map(b => `staff:${b}`);
const pathOf: Record<string, Path> = { melee: 'blade', ranged: 'bow', magic: 'staff' };

function fighter(spec: string, level: number, name: string) {
  const [weapon, book] = spec.split(':');
  const style = ruleWeapons[weapon!]!.style;
  const shade = sampleShade(name, level, pathOf[style]!);
  if (book) shade.book = book as Book;
  const tier = Number(/@(\d)/.exec(shade.equip.weapon ?? '')?.[1] ?? 1);
  // Blades keep the Blade path's round shield and shooters the buckler; two hands or NOSHIELD go without.
  shade.equip = { ...shade.equip, weapon: `${weapon}@${tier}`, reserve: null, shield: ruleWeapons[weapon!]!.twoHanded || process.env.NOSHIELD ? null : shade.equip.shield };
  return shadeFighter(shade).entry;
}

/** One bout; returns the winning team (0, 1 or null for a draw) and its length. */
export function bout(a: string, b: string, seed: number, level = 30) {
  const slots: LineupSlot[] = [{ entry: fighter(a, level, 'A'), team: 0, name: 'A' }, { entry: fighter(b, level, 'B'), team: 1, name: 'B' }];
  const duel = createBattle(slots, seed, 'temple');
  while (duel.winner === null && duel.time < LIMIT) { step(duel, DT); duel.events.length = 0; }
  return { winner: duel.winner as number | null, time: duel.time as number };
}

export interface Row { weapon: string; avg: number; worst: [string, number]; best: [string, number]; seconds: number; draws: number }

/** Every weapon against every other, `bouts` per pair, sides swapped every other bout. */
export function matrix<W extends string>(list = meleeWeapons as W[], bouts = 8, level = 30) {
  const rate = {} as Record<W, Record<W, number>>;
  const time = {} as Record<W, number>, draws = {} as Record<W, number>;
  for (const w of list) { rate[w] = {} as Record<W, number>; time[w] = 0; draws[w] = 0; }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i]!, b = list[j]!;
    let winsA = 0, decided = 0;
    for (let k = 0; k < bouts; k++) {
      const swap = k % 2 === 1, seed = 7000 + k * 101 + i * 13 + j;
      const r = swap ? bout(b, a, seed, level) : bout(a, b, seed, level);
      time[a] += r.time; time[b] += r.time;
      if (r.winner === null) { draws[a]++; draws[b]++; continue; }
      decided++;
      if ((r.winner === 0) !== swap) winsA++;
    }
    const p = decided ? winsA / decided : .5;
    rate[a][b] = p; rate[b][a] = 1 - p;
  }
  const n = (list.length - 1) * bouts;
  const rows: Row[] = list.map(w => {
    const vs = Object.entries<number>(rate[w]).sort((x, y) => x[1] - y[1]);
    return { weapon: w, avg: vs.reduce((s, [, r]) => s + r, 0) / vs.length, worst: vs[0]!, best: vs[vs.length - 1]!, seconds: time[w] / n, draws: draws[w] / n };
  }).sort((x, y) => y.avg - x.avg);
  return { rows, rate };
}

const pct = (x: number) => (100 * x).toFixed(0).padStart(3) + '%';

if (import.meta.main) {
  const [boutsText, levelText, ...only] = process.argv.slice(2);
  const bouts = Number(boutsText) || 8, level = Number(levelText) || 30;
  const started = Date.now();
  const sets: Record<string, string[]> = { melee: meleeWeapons, ranged: [...rangedWeapons, ...staves], all: [...meleeWeapons, ...rangedWeapons, ...staves] };
  const list = only.length === 1 && sets[only[0]!] ? sets[only[0]!]! : only.length ? only : meleeWeapons;
  const { rows } = matrix(list, bouts, level);
  console.log(`Level ${level} sample shades (Blade, Bow or Staff by weapon), ${bouts} bouts a pair. avg = mean win rate against the others.`);
  console.log('weapon         avg   worst              best               bout   draws');
  for (const r of rows) {
    console.log(`${r.weapon.padEnd(14)} ${pct(r.avg)}  ${(r.worst[0] + ' ' + pct(r.worst[1])).padEnd(18)} ${(r.best[0] + ' ' + pct(r.best[1])).padEnd(18)} ${r.seconds.toFixed(0).padStart(3)} s ${pct(r.draws)}`);
  }
  const avgs = rows.map(r => r.avg), mean = avgs.reduce((s, x) => s + x, 0) / avgs.length;
  const sd = Math.sqrt(avgs.reduce((s, x) => s + (x - mean) ** 2, 0) / avgs.length);
  console.log(`spread: top ${pct(avgs[0]!)}, bottom ${pct(avgs[avgs.length - 1]!)}, sd ${(100 * sd).toFixed(1)} points. ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
