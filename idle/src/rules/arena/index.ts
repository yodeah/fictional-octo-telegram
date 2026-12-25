import type { LineupSlot, SimEntry } from '../build.ts';
import type { CreatureEntry, Trap, Wave } from '../catacombs.ts';

/** Seconds advanced in one headless step. */
export const BOUT_STEP = 1 / 60;

/** A seat in a bout: a shade's or bot's entry, or a catacomb creature's, whose arms come from its kit. */
export interface BoutSlot extends Omit<LineupSlot, 'entry'> { entry: SimEntry | CreatureEntry }

/** The same inputs feed settlement and playback. Camera and playback speed belong to the view. */
export interface BoutRequest<Slot extends BoutSlot = BoutSlot> {
  slots: Slot[];
  seed: number;
  map: string;
  waves?: Wave[];
  traps?: Trap[];
}

/** Seconds of fighting after which a comparable bout stops undecided. What that means is each feature's
 * own policy: a draw in the Pit and the Gloam, a fall in a catacomb room. */
export const BOUT_LIMIT = 150;

export interface ArenaEvent { type: string; who?: number; by?: number; name?: string; heavy?: boolean }
export interface ArenaFighter { team: number; hp: number; maxHP: number; dead?: boolean }
export interface ArenaDuel { winner: number | null; time: number; events: ArenaEvent[]; fighters: ArenaFighter[] }
/** A catacomb room's later waves and floor traps. */
export interface BoutOptions { waves?: Wave[]; traps?: Trap[] }

/** engine/sim.js as rooms, demos and playback use it, each asking only for the duel it reads. */
export interface ArenaSim<Duel> {
  createBattle(slots: BoutSlot[], seed: number, map: string, options?: BoutOptions): Duel;
  step(duel: Duel, dt: number): void;
}

/** What a headless bout needs of the engine. */
export interface SimApi {
  createBattle(slots: BoutSlot[], seed: number, map: string): { winner: number | null; time: number; events: unknown[]; fighters?: ArenaFighter[] };
  step(duel: unknown, dt: number): void;
}

/** Steps a bout without drawing it, to its first terminal step or the time limit. Events are handed to
 * `heard` and dropped after each step, so a long bout doesn't pile them up. Returns the same duel. */
export function runToEnd<Duel extends { winner: number | null; time: number; events: unknown[] }>(
  sim: { step(duel: NoInfer<Duel>, dt: number): void }, duel: Duel, limit = BOUT_LIMIT,
  heard?: (event: NoInfer<Duel>['events'][number]) => void
): Duel {
  while (duel.winner === null && duel.time < limit) {
    sim.step(duel, BOUT_STEP);
    if (heard) duel.events.forEach(heard);
    duel.events.length = 0;
  }
  return duel;
}

/** A bout's outcome once it has reached a terminal step, else null. The fighters are copied, so what a
 * view plays afterwards (the fall, stray bolts) can't change what it reports. */
export function terminalOutcome<Fighter extends object>(
  duel: { winner: number | null; time: number; fighters: Fighter[] }, limit = BOUT_LIMIT
): { winner: number | null; time: number; fighters: Fighter[] } | null {
  if (duel.winner === null && duel.time < limit) return null;
  return { winner: duel.winner, time: duel.time, fighters: duel.fighters.map(f => ({ ...f })) };
}

/** Runs a bout to the end. `margin` is the share of life the winning side has left (0 for a draw):
 * the smaller it is, the closer the fight. */
export function boutResult(sim: SimApi, slots: BoutSlot[], seed: number, map: string): { winner: number | null; margin: number } {
  const duel = runToEnd(sim, sim.createBattle(slots, seed, map));
  const side = (duel.fighters ?? []).filter(f => f.team === duel.winner);
  const max = side.reduce((sum, f) => sum + f.maxHP, 0);
  const margin = duel.winner === null || !max ? 0 : side.reduce((sum, f) => sum + Math.max(0, f.hp), 0) / max;
  return { winner: duel.winner, margin };
}

/** Runs a bout to its end without drawing it. Returns the winning side, or null for a draw. */
export function runBout(sim: SimApi, slots: BoutSlot[], seed: number, map: string): number | null {
  return boutResult(sim, slots, seed, map).winner;
}
