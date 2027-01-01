// The arena bout shown for the live hunt. The hunt's outcome follows the formulas in farm.ts, so
// the bout is only the picture of it: one the shade wins, paced so the enemy falls as the kill
// lands. Nothing here changes the save.

import { runToEnd, type BoutSlot, type SimApi } from './arena/index.ts';

const TRIES = 8;
// How far the bout may be slowed or hurried to fit the hunt's time to kill.
const SLOWEST = .6, FASTEST = 2.5;
// The killing blow plays in slow motion, as in a watched bout.
const SLOW_FOR = 1.1, SLOW_RATE = .3;

export interface HuntBout { slots: BoutSlot[]; seed: number; kill: number }

/**
 * Finds a bout that side 0 wins and when it ends. If it loses every try, the enemy is weakened in
 * the picture until the shade wins.
 */
export function planBout(sim: SimApi, slots: BoutSlot[], seed: number, map: string): HuntBout {
  let tried = slots;
  for (let round = 0; ; round++) {
    for (let i = 0; i < TRIES; i++) {
      const s = (seed + round * TRIES + i) >>> 0;
      const duel = runToEnd(sim, sim.createBattle(tried, s, map));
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
export function boutTime(t: number, ttk: number, kill: number, [slowest, fastest] = [SLOWEST, FASTEST] as [number, number]): number {
  const after = t - ttk;
  if (after >= 0) return kill + (after < SLOW_FOR ? after * SLOW_RATE : after - SLOW_FOR * (1 - SLOW_RATE));
  const rate = Math.min(fastest, Math.max(slowest, kill / ttk));
  return Math.max(0, kill + after * rate);
}

// ---- The same in 3D ----
// There the blows are drawn for their own speed, so the bout has to fit the kill instead: the enemy gets just the life that one of the blows ends.

export const SOLID_RATE: [slowest: number, fastest: number] = [.9, 1.15];
// A trial has to end some time, and another is only played if no blow of the last one lands near enough.
const LONGEST = 40, TRIALS = 6, AT_A_TIME = 12, ENDLESS = 1e6;
const WORST = .9, LEAST = .05;

export type Lives = [shade: number, enemy: number];
/** A 3D bout as the planner sees it. Nothing either of them does depends on how much life they have. */
export interface HuntTrial {
  readonly time: number;
  /** What each of them has lost of his life. */
  readonly lost: readonly number[];
  /** One step on, and for how long the picture stands still for it. `seen` is false while nobody watches. */
  step: (seen: boolean) => number;
}
export interface SolidPlan { seed: number; life: Lives; kill: number }

/**
 * Looks for a bout whose enemy falls about `ttk` seconds in, and how much life each has in it. `hurt` is the share of his life that the kill
 * costs the shade. It yields now and then, so that the work can be spread over many pictures.
 */
export function* planSolid(start: (seed: number, life: Lives) => HuntTrial, seed: number, ttk: number, hurt: number): Generator<void, SolidPlan | null> {
  const [slowest, fastest] = SOLID_RATE;
  let best: SolidPlan | null = null;
  const off = (kill: number) => Math.abs(kill - ttk);
  for (let i = 0; i < TRIALS && !(best && best.kill >= ttk * slowest && best.kill <= ttk * fastest); i++) {
    const trial = start((seed + i) >>> 0, [ENDLESS, ENDLESS]);
    let most = 0, steps = 0;
    while (trial.time < LONGEST + ttk && !(trial.time > ttk * fastest && most)) {
      trial.step(false);
      if (++steps % AT_A_TIME === 0) yield;
      const [mine = 0, his = 0] = trial.lost, life = Math.floor(his);
      if (life <= most) continue;
      most = his;
      if (!best || off(trial.time) < off(best.kill)) {
        best = { seed: (seed + i) >>> 0, kill: trial.time, life: [Math.ceil(mine / Math.min(WORST, Math.max(LEAST, hurt))) || 100, life] };
      }
    }
  }
  return best;
}
