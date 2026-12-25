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
