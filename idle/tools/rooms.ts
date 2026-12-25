// Fights every catacomb room and its mirror image many times, to find one that traps somebody.
//   node tools/rooms.ts [bouts a room]
// longest: the longest bout. quiet: the longest stretch with nobody losing life. Either one far above
// the rest means fighters are stuck behind something.
import { createRequire } from 'node:module';
import { practiceChampion, roomBattle, roomPool, startRun, type ChampionId, type CreatureId, type DungeonId } from '../src/rules/catacombs.ts';

const require = createRequire(import.meta.url);
const sim = require('../public/engine/sim.js') as {
  createBattle(slots: unknown, seed: number, map: string, options: unknown): Duel;
  step(duel: Duel, dt: number): void;
};

interface Duel { time: number; winner: number | null; events: unknown[]; fighters: { hp: number; team: number }[] }

/** Every room key the runs can draw, plain and mirrored. */
export const ROOM_KEYS = ([1, 2, 3] as DungeonId[])
  .flatMap(d => [...roomPool(d), `${roomPool(d)[0]}-gate`])
  .flatMap(key => [key, `${key}~`]);

const WAVES: CreatureId[][] = [['ash-hound', 'grave-wisp', 'tomb-brute'], ['ash-hound', 'ash-hound']];
const champions: ChampionId[] = ['varro', 'cassian', 'livia'];

/** Bout i of a room: the champions take turns, and every third bout brings the champion's gate room foe. */
export function bout(map: string, i: number) {
  const champion = practiceChampion(champions[i % 3]!, 30);
  const dungeon = (map.startsWith('temple') ? 1 : map.startsWith('forge') ? 2 : 3) as DungeonId;
  const run = startRun(dungeon, 30, champion.entry.stats.hp, i + 1);
  const boss = map.includes('-gate');
  const waves = boss ? [['gate-hound' as const], ['ash-hound' as const, 'ash-hound' as const]] : WAVES;
  Object.assign(run, { room: 1, phase: 'fight', door: { kind: boss ? 'boss' : 'fight', waves, creatures: waves.flat(), layout: map } });
  const battle = roomBattle(run, champion);
  const duel = sim.createBattle(battle.slots, battle.seed, map, { waves: battle.waves });
  let quiet = 0, since = 0, life = Infinity;
  while (duel.winner === null && duel.time < 150) {
    sim.step(duel, 1 / 60);
    duel.events.length = 0;
    const now = duel.fighters.reduce((sum, f) => sum + Math.max(0, f.hp), 0);
    // A wave arriving adds life; only a loss counts as something happening.
    if (now < life - .5) since = duel.time;
    life = now;
    quiet = Math.max(quiet, duel.time - since);
  }
  return { time: duel.time, quiet, winner: duel.winner };
}

if (import.meta.main) {
  const bouts = Number(process.argv[2] ?? 100);
  for (const key of ROOM_KEYS) {
    let longest = 0, quiet = 0, timeouts = 0, won = 0;
    for (let i = 0; i < bouts; i++) {
      const r = bout(key, i);
      longest = Math.max(longest, r.time);
      quiet = Math.max(quiet, r.quiet);
      if (r.winner === null) timeouts++;
      if (r.winner === 0) won++;
    }
    console.log(`${key.padEnd(19)} longest ${longest.toFixed(0).padStart(3)}s  quiet ${quiet.toFixed(0).padStart(3)}s  timeouts ${timeouts}  won ${Math.round(won / bouts * 100)}%`);
  }
}
