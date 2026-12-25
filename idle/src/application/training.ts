// What the Shade tab asks of the session, and the note of what you have looked at.

import { stopHunt } from '../rules/farm.ts';
import type { StatKey } from '../rules/gear.ts';
import { grimoires, type Book } from '../rules/magic.ts';
import type { Seen } from '../rules/seen.ts';
import { allocate, choosePreset, refundTraining, type Preset } from '../rules/shade.ts';
import { done, type Action } from './session.ts';

/** Spends up to `points` unspent points on one stat. */
export const train = (stat: StatKey, points: number): Action<null> => draft => {
  allocate(draft, stat, points);
  return done;
};

/** Spends every point by a preset. Answers whether it also became how later points are spent. */
export const spendAs = (preset: Preset): Action<boolean> => draft => ({ ok: true, value: choosePreset(draft, preset) });

/** How points earned while away are spent; null waits for the player. */
export const autoSpend = (preset: Preset | null): Action<null> => draft => {
  draft.auto = preset;
  draft.autoSet = true;
  return done;
};

export const studyBook = (book: Book): Action<null> => draft => {
  if (draft.stats.m < grimoires[book].magic) return { ok: false, error: 'Train Magic to unlock this book.' };
  draft.book = book;
  return done;
};

export const freeRebuild: Action<null> = draft => {
  if (!draft.freeRebuild) return { ok: false, error: 'Your free rebuild has already been used.' };
  refundTraining(draft);
  stopHunt(draft);
  draft.freeRebuild = null;
  return done;
};

export const acknowledge = (seen: Seen): Action<null> => draft => {
  draft.seen = seen;
  return done;
};
