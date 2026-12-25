// What the Catacombs tab of Lanternfall asks of the session.

import { roomBattle, type CatacombSim, type DungeonId, type RoomBattle, type RoomResult, type Run } from '../rules/catacombs.ts';
import { beginDelve, collectScrap, openDelve, resumeDelve, stepDelve } from '../rules/delve.ts';
import { done, outcome, type Action } from './session.ts';

/** The room on screen: its run and its number, so it is settled only once. */
export interface RoomOrder { seed: number; room: number }

/** A settled room: what became of it and the bout that decided it, to be watched again. */
export interface RoomReport { room: number; result: RoomResult; replay: RoomBattle }

/** Fights the saved room to its end from its own seed and frozen build, watched or not. */
export const delveRoom = (sim: CatacombSim, { seed, room }: RoomOrder): Action<RoomReport> => (draft, now) => {
  const run = openDelve(draft);
  if (run?.seed !== seed || run.room !== room || run.phase !== 'fight') return { ok: false, error: 'That room is already settled.' };
  const replay = roomBattle(run, run.champion);
  return { ok: true, value: { room, replay, result: resumeDelve(draft, sim, now)! } };
};

export const enterDelve = (dungeon: DungeonId): Action<null> => (draft, now) => outcome(beginDelve(draft, dungeon, now));

/** Saves the run a step further on: a boon, a door or walking out. */
export const advanceDelve = (next: Run): Action<null> => (draft, now) => outcome(stepDelve(draft, next, now));

export const collectDelve = (dungeon: DungeonId): Action<null> => (draft, now) => outcome(collectScrap(draft, dungeon, now));

/** Puts away a run that has ended. */
export const leaveDelve: Action<null> = draft => {
  draft.delve = null;
  return done;
};
