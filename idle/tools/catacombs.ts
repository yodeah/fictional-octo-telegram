// How hard the catacombs are: plays whole runs on the real rules and sim.
//   node tools/catacombs.ts [level] [runs] [blade|bow|staff ...]
// Defaults to level 30, 40 runs and all three paths; give each path its own process to run them at once.
// The player takes a font under half life and otherwise the most rewarding door, and picks the rarest
// boon offered. clear: runs that beat the boss; boss: runs that reached it.
import { createRequire } from 'node:module';
import {
  boonOffers, doorsFor, enterDoor, finishRoom, practiceChampion, startRun, takeBoon, DUNGEONS,
  type CatacombSim, type ChampionId, type DungeonId, type Run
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
  return doors.reduce((best, d, i) => worth[d.kind] > worth[doors[best].kind] ? i : best, 0);
}

export interface Tally {
  clear: number; boss: number;
  /** Seconds a fought room, fighting minutes a run, boons a run. */
  room: number; minutes: number; boons: number;
}

export function tally(path: Path, dungeon: DungeonId, level: number, runs: number): Tally {
  const champion = practiceChampion(champions[path], level);
  let clear = 0, boss = 0, rooms = 0, time = 0, boons = 0;
  for (let i = 0; i < runs; i++) {
    const run = startRun(dungeon, level, champion.entry.stats.hp, hash(`balance:${dungeon}:${level}:${i}`));
    while (run.phase !== 'over') {
      if (run.phase === 'doors') enterDoor(run, choose(run));
      else if (run.phase === 'fight') {
        if (run.door!.kind === 'boss') boss++;
        time += finishRoom(run, champion, sim)!.time;
        rooms++;
      } else {
        const offers = boonOffers(run);
        takeBoon(run, offers.reduce((best, o, k) => o.rank > offers[best].rank ? k : best, 0));
        boons++;
      }
    }
    if (run.end === 'cleared') clear++;
  }
  return { clear: clear / runs, boss: boss / runs, room: time / rooms, minutes: time / runs / 60, boons: boons / runs };
}

if (import.meta.main) {
  const [level = '30', runs = '40', ...paths] = process.argv.slice(2);
  for (const path of (paths.length ? paths : ['blade', 'bow', 'staff']) as Path[]) {
    for (const dungeon of [1, 2, 3] as DungeonId[]) {
      const started = performance.now();
      const t = tally(path, dungeon, Number(level), Number(runs));
      console.log(`${path.padEnd(5)} L${level} ${DUNGEONS[dungeon].name.padEnd(21)} clear ${String(Math.round(t.clear * 100)).padStart(3)}%  boss ${String(Math.round(t.boss * 100)).padStart(3)}%  room ${t.room.toFixed(1)}s  run ${t.minutes.toFixed(1)}min  boons ${t.boons.toFixed(1)}  (${((performance.now() - started) / 1000).toFixed(0)}s)`);
    }
  }
}
