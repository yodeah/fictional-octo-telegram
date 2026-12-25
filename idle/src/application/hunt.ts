// What the Hunt screen asks of the session.

import type { Enemy, LocationId } from '../rules/enemies.ts';
import { followHunt, shadeHunt, startHunt, stopHunt, travel } from '../rules/farm.ts';
import { done, outcome, type Action } from './session.ts';

/** How likely the hunt just started is to fell the shade, for the warning. */
export interface Started { risky: boolean; fall: number }

export const beginHunt = (enemy: Enemy): Action<Started> => (draft, now) => {
  const error = startHunt(draft, enemy, now);
  if (error !== null) return { ok: false, error };
  const { risky, fall } = shadeHunt(draft, enemy);
  return { ok: true, value: { risky, fall } };
};

export const endHunt: Action<null> = draft => {
  stopHunt(draft);
  return done;
};

/** The "move to a better safe hunt" box. Ticking it moves at once if there is one. */
export const followChoice = (on: boolean): Action<null> => (draft, now) => {
  draft.follow = on;
  followHunt(draft, now);
  return done;
};

export const journey = (place: LocationId): Action<null> => (draft, now) => outcome(travel(draft, place, now));
