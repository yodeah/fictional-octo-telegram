// What the Cinder Pit screen asks of the session.

import type { SimApi } from '../rules/arena/index.ts';
import { candidatesFor, nextCard, pitCard, pitRecord, placeWager, settle, type PitCard, type Settlement } from '../rules/pit.ts';
import { done, type Action } from './session.ts';

export interface WagerOrder {
  /** The card on screen: its number and the level it was drawn around. */
  n: number;
  around: number;
  side: 0 | 1;
  stake: number;
  odds: [number, number];
}

/** A recorded wager: the pair to replay, drawn from the wager as saved. */
export interface PitBout { card: PitCard; side: 0 | 1; stake: number }

/** Takes the stake, only on the pair the order was made for. */
export const pitWager = ({ n, around, side, stake, odds }: WagerOrder): Action<PitBout> => draft => {
  if (pitRecord(draft).n !== n || draft.level !== around) return { ok: false, error: 'That pair has left the sand.' };
  const error = placeWager(draft, side, stake, odds);
  if (error !== null) return { ok: false, error };
  const wager = draft.wager!;
  return { ok: true, value: { card: pitCard(draft, wager.n, wager.around, candidatesFor(wager)), side, stake: wager.stake } };
};

/** Fights and pays the open wager on card `n`. The answer carries the pair and seed that decided it. */
export const pitSettlement = (sim: SimApi, n: number): Action<Settlement> => (draft, now) => {
  const settled = draft.wager?.n === n ? settle(draft, sim, now) : null;
  return settled ? { ok: true, value: settled } : { ok: false, error: 'That wager is already settled.' };
};

/** Moves on to the next pair without a stake. */
export const skipPair: Action<null> = draft => {
  nextCard(draft);
  return done;
};
