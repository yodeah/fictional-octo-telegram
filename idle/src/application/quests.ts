// What the Quest Journal and the chapter cards on Hunt ask of the session.

import type { LocationId } from '../rules/enemies.ts';
import { completeErrand } from '../rules/errands.ts';
import { challengeTollkeeper, claimCrossing } from '../rules/quests.ts';
import { claimApprenticeship } from '../rules/skillUnlocks.ts';
import { challenge, claimStep, winDuel, type Chapter } from '../rules/story.ts';
import { done, outcome, type Action } from './session.ts';

export const learnTrade = (skill: Parameters<typeof claimApprenticeship>[1]): Action<null> => (draft, now) =>
  outcome(claimApprenticeship(draft, skill, now));

export const turnIn = (errand: string): Action<null> => (draft, now) => outcome(completeErrand(draft, errand, now));

/** Spends a try at the chapter's boss. Answers with the bout's seed, or null if there is no duel to fight. */
export const storyChallenge = (chapter: Chapter['id']): Action<number | null> => draft =>
  ({ ok: true, value: challenge(draft, chapter) });

export const storyClaim = (chapter: Chapter['id'], at: LocationId): Action<null> => (draft, now) =>
  outcome(claimStep(draft, chapter, at, now));

export const storyDuelWon = (chapter: Chapter['id']): Action<null> => draft => outcome(winDuel(draft, chapter));

/** As `storyChallenge`, for the Tollkeeper who holds the last crossing. */
export const tollChallenge: Action<number | null> = draft => ({ ok: true, value: challengeTollkeeper(draft) });

export const crossingClaim = (chapter: number): Action<null> => (draft, now) => outcome(claimCrossing(draft, chapter, now));

export const tollDuelWon: Action<null> = draft => {
  if (draft.crossingChapter === 2) draft.crossingWon = true;
  return done;
};
