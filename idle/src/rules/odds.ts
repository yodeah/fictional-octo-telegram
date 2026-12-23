// How a Gloam attack might go, from a few practice bouts. Their seeds are never the attack's own.

import { lineup, lineup2v2, shadeFighter, type LineupSlot, type SimFighter } from './build.ts';
import { swornFor } from './ladder.ts';
import { botFighter } from './pk.ts';
import type { BotView } from './bots.ts';
import { runBout, type SimApi } from './pit.ts';
import { hash } from './rng.ts';
import { withBoons } from './boons.ts';
import type { Shade } from './shade.ts';

export const TRIAL_BOUTS = 8;
/** Four fighters take up to twice as long to simulate, so 2v2 practises half as often. */
export const trialCount = (ally: SimFighter | null) => ally ? TRIAL_BOUTS / 2 : TRIAL_BOUTS;

/** Who fights an attack on this rival: alone, or 2v2 when your Sworn (`ally`) is along, against the
 * rival and their own stand-in Sworn. The real attack and the practice bouts both use it. */
export const trialSlots = (shade: Shade, v: BotView, ally: SimFighter | null = null): LineupSlot[] => ally
  ? lineup2v2(shadeFighter(shade), ally, botFighter(v), swornFor(v.bot.name, v.level, shade.seed))
  : lineup(shadeFighter(shade), botFighter(v));

/** Whether the shade wins practice bout i against this rival. */
export const trialBout = (sim: SimApi, shade: Shade, v: BotView, i: number, ally: SimFighter | null = null) => {
  const seed = hash(`${shade.seed}:odds:${v.bot.id}:${i}`) >>> 0;
  return runBout(sim, withBoons(trialSlots(shade, v, ally), seed), seed, v.hunting.zone) === 0;
};
