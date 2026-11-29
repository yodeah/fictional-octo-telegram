// The arena bout shown for the live hunt. The hunt's outcome follows the formulas in farm.ts, so
// the bout is only the picture of it: one the shade wins, paced so the enemy falls as the kill
// lands. Nothing here changes the save.

import type { LineupSlot } from './build.ts';
import { BOUT_LIMIT, type SimApi } from './pit.ts';

const STEP = 1 / 60;
const TRIES = 8;
// How far the bout may be slowed or hurried to fit the hunt's time to kill.
const SLOWEST = .6, FASTEST = 2.5;
// The killing blow plays in slow motion, as in a watched bout.
const SLOW_FOR = 1.1, SLOW_RATE = .3;

export interface HuntBout { slots: LineupSlot[]; seed: number; kill: number }

/**
 * Finds a bout that side 0 wins and when it ends. If it loses every try, the enemy is weakened in
 * the picture until the shade wins.
 */
export function planBout(sim: SimApi, slots: LineupSlot[], seed: number, map: string): HuntBout {
  let tried = slots;
  for (let round = 0; ; round++) {
    for (let i = 0; i < TRIES; i++) {
      const s = (seed + round * TRIES + i) >>> 0;
      const duel = sim.createBattle(tried, s, map);
      while (duel.winner === null && duel.time < BOUT_LIMIT) { sim.step(duel, STEP); duel.events.length = 0; }
      if (duel.winner === 0 || round === 4) return { slots: tried, seed: s, kill: duel.time };
    }
    tried = tried.map(slot => {
      if (slot.team === 0) return slot;
      const { stats } = slot.entry, hp = Math.ceil(stats.hp * .5), { melee, ranged, magic } = stats.power;
      return { ...slot, entry: { ...slot.entry, stats: { ...stats, hp, power: { melee: melee * .5, ranged: ranged * .5, magic: magic * .5 } } } };
    });
  }
}

/** The moment of the bout to show `t` seconds into a hunt cycle whose kill lands at `ttk`. */
export function boutTime(t: number, ttk: number, kill: number): number {
  const after = t - ttk;
  if (after >= 0) return kill + (after < SLOW_FOR ? after * SLOW_RATE : after - SLOW_FOR * (1 - SLOW_RATE));
  const rate = Math.min(FASTEST, Math.max(SLOWEST, kill / ttk));
  return Math.max(0, kill + after * rate);
}
