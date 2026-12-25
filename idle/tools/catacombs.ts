// How hard the catacombs are: plays whole runs on the real rules and sim.
//   node tools/catacombs.ts [level] [runs] [blade|bow|staff ...] [--boon=<id>]
// --boon starts every run already holding that boon at Common, which is how one boon is weighed
// against another.
// Defaults to level 30, 40 runs and all three paths; give each path its own process to run them at once.
// The player takes a font under half life and otherwise the most rewarding door, and picks the rarest
// boon offered. clear: runs that beat the boss; boss: runs that reached it.
import { createRequire } from 'node:module';
import {
  boonOffers, doorsFor, BOON_IDS, enterDoor, finishRoom, boonValue, practiceChampion, startRun, takeBoon, DUNGEONS,
  type BoonId, type CatacombSim, type ChampionId, type DungeonId, type Run
} from '../src/rules/catacombs.ts';
import { hash } from '../src/rules/rng.ts';
import type { Path } from '../src/rules/shade.ts';

export const sim = createRequire(import.meta.url)('../public/engine/sim.js') as CatacombSim;

// Each path is played by its practice champion.
const champions: Record<Path, ChampionId> = { blade: 'varro', bow: 'cassian', staff: 'livia' };

const worth = { elite: 4, hoard: 3, fight: 2, font: 1, boss: 0 };

function choose(run: Run): number {
  const doors = doorsFor(run);
  const font = doors.findIndex(d => d.kind === 'font');
  if (font >= 0 && run.hp < run.maxHp * .5) return font;
  return doors.reduce((best, d, i) => worth[d.kind] > worth[doors[best]!.kind] ? i : best, 0);
}

export interface Tally {
  clear: number; boss: number;
  /** Seconds a fought room, fighting minutes a run, boons a run. */
  room: number; minutes: number; boons: number;
  /** Median seconds of a boss fight. */
  bossTime: number;
}

export function tally(path: Path, dungeon: DungeonId, level: number, runs: number, start?: BoonId,
  champion = practiceChampion(champions[path], level)): Tally {
  const bossTimes: number[] = [];
  let clear = 0, boss = 0, rooms = 0, time = 0, boons = 0;
  for (let i = 0; i < runs; i++) {
    const run = startRun(dungeon, level, champion.entry.stats.hp, hash(`balance:${dungeon}:${level}:${i}`));
    if (start) {
      run.boons.push({ id: start, rank: 0 });
      if (start === 'breath') run.hp = run.maxHp = Math.round(run.maxHp * (1 + boonValue(run, 'breath')));
    }
    while (run.phase !== 'over') {
      if (run.phase === 'doors') enterDoor(run, choose(run));
      else if (run.phase === 'fight') {
        const atBoss = run.door!.kind === 'boss';
        const fought = finishRoom(run, champion, sim)!.time;
        if (atBoss) { boss++; bossTimes.push(fought); }
        time += fought;
        rooms++;
      } else {
        const offers = boonOffers(run);
        takeBoon(run, offers.reduce((best, o, k) => o.rank > offers[best]!.rank ? k : best, 0));
        boons++;
      }
    }
    if (run.end === 'cleared') clear++;
  }
  return { clear: clear / runs, boss: boss / runs, room: time / rooms, minutes: time / runs / 60, boons: boons / runs,
    bossTime: bossTimes.sort((a, b) => a - b)[bossTimes.length >> 1] ?? 0 };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const boon = args.find(a => a.startsWith('--boon='))?.slice(7) as BoonId | undefined;
  if (boon && !BOON_IDS.includes(boon)) throw new Error(`No boon called ${boon}. They are ${BOON_IDS.join(', ')}.`);
  const [level = '30', runs = '40', ...paths] = args.filter(a => !a.startsWith('--'));
  for (const path of (paths.length ? paths : ['blade', 'bow', 'staff']) as Path[]) {
    for (const dungeon of [1, 2, 3] as DungeonId[]) {
      const started = performance.now();
      const t = tally(path, dungeon, Number(level), Number(runs), boon);
      console.log(`${path.padEnd(5)} L${level} ${DUNGEONS[dungeon].name.padEnd(21)} clear ${String(Math.round(t.clear * 100)).padStart(3)}%  boss ${String(Math.round(t.boss * 100)).padStart(3)}%  room ${t.room.toFixed(1)}s  run ${t.minutes.toFixed(1)}min  boons ${t.boons.toFixed(1)}  boss fight ${t.bossTime.toFixed(0)}s  (${((performance.now() - started) / 1000).toFixed(0)}s)`);
    }
  }
}
