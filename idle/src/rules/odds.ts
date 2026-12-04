// How a Gloam attack might go, from a few practice bouts. Their seeds are never the attack's own.

import { lineup, shadeFighter } from './build.ts';
import { botFighter } from './pk.ts';
import type { BotView } from './bots.ts';
import { runBout, type SimApi } from './pit.ts';
import { hash } from './rng.ts';
import { withBoons } from './boons.ts';
import type { Shade } from './shade.ts';

export const TRIAL_BOUTS = 8;

export const trialSlots = (shade: Shade, v: BotView) => lineup(shadeFighter(shade), botFighter(v));

/** Whether the shade wins practice bout i against this rival. */
export const trialBout = (sim: SimApi, shade: Shade, v: BotView, i: number) => {
  const seed = hash(`${shade.seed}:odds:${v.bot.id}:${i}`) >>> 0;
  return runBout(sim, withBoons(trialSlots(shade, v), seed), seed, v.hunting.zone) === 0;
};
