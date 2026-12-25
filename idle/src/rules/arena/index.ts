import type { LineupSlot } from '../build.ts';
import type { Trap, Wave } from '../catacombs.ts';

/** Seconds advanced in one headless step. */
export const BOUT_STEP = 1 / 60;

/** The same inputs feed settlement and playback. Camera and playback speed belong to the view. */
export interface BoutRequest {
  slots: LineupSlot[];
  seed: number;
  map: string;
  waves?: Wave[];
  traps?: Trap[];
}

/** Seconds of fighting after which a comparable bout stops undecided. What that means is each feature's
 * own policy: a draw in the Pit and the Gloam, a fall in a catacomb room. */
export const BOUT_LIMIT = 150;

/** What a headless bout needs of the engine. */
export interface SimApi {
  createBattle(slots: LineupSlot[], seed: number, map: string): { winner: number | null; time: number; events: unknown[]; fighters?: { team: number; hp: number; maxHP: number }[] };
  step(duel: unknown, dt: number): void;
}

/** Steps a bout without drawing it, to its first terminal step or the time limit. Events are dropped
 * after each step, so a long bout doesn't pile them up. Returns the same duel. */
export function runToEnd<Duel extends { winner: number | null; time: number; events: unknown[] }>(
  sim: { step(duel: NoInfer<Duel>, dt: number): void }, duel: Duel, limit = BOUT_LIMIT
): Duel {
  while (duel.winner === null && duel.time < limit) {
    sim.step(duel, BOUT_STEP);
    duel.events.length = 0;
  }
  return duel;
}

/** Runs a bout to the end. `margin` is the share of life the winning side has left (0 for a draw):
 * the smaller it is, the closer the fight. */
export function boutResult(sim: SimApi, slots: LineupSlot[], seed: number, map: string): { winner: number | null; margin: number } {
  const duel = runToEnd(sim, sim.createBattle(slots, seed, map));
  const side = (duel.fighters ?? []).filter(f => f.team === duel.winner);
  const max = side.reduce((sum, f) => sum + f.maxHP, 0);
  const margin = duel.winner === null || !max ? 0 : side.reduce((sum, f) => sum + Math.max(0, f.hp), 0) / max;
  return { winner: duel.winner, margin };
}

/** Runs a bout to its end without drawing it. Returns the winning side, or null for a draw. */
export function runBout(sim: SimApi, slots: LineupSlot[], seed: number, map: string): number | null {
  return boutResult(sim, slots, seed, map).winner;
}
