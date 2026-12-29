// How a Gloam attack might go, from a few practice bouts. Their seeds are never the attack's own.

import { lineup, lineup2v2, shadeFighter, type LineupSlot, type SimFighter } from './build.ts';
import { swornFor } from './ladder.ts';
import { botFighter } from './pk.ts';
import type { BotView } from './bots.ts';
import { runBout, type BoutRequest, type SimApi } from './arena/index.ts';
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

/** Practice bout i against this rival: who fights, with which dice and where. */
export const trialRequest = (shade: Shade, v: BotView, i: number, ally: SimFighter | null = null): BoutRequest => {
  const seed = hash(`${shade.seed}:odds:${v.bot.id}:${i}`) >>> 0;
  return { slots: withBoons(trialSlots(shade, v, ally), seed), seed, map: v.hunting.zone };
};

/** Whether the shade wins practice bout i against this rival. */
export const trialBout = (sim: SimApi, shade: Shade, v: BotView, i: number, ally: SimFighter | null = null) => {
  const { slots, seed, map } = trialRequest(shade, v, i, ally);
  return runBout(sim, slots, seed, map) === 0;
};

/** A rival with its trial wins, the obols a win pays you and the XP it earns. */
export interface Scored { id: number; wins: number; gold: number; xp: number }

/** Ids best to attack first: by expected gain in obols (win share × obols won minus loss share ×
 * obols lost), ties by expected XP, so with empty purses a rival you can't beat doesn't lead. */
export function rankRivals(rivals: Scored[], trials: number, lost: number): number[] {
  const gain = (r: Scored) => r.wins * r.gold - (trials - r.wins) * lost;
  return [...rivals].sort((a, b) => gain(b) - gain(a) || b.wins * b.xp - a.wins * a.xp).map(r => r.id);
}

/** Whether even the best of them loses to you no more than one practice bout in four. */
export const allLikelyToBeatYou = (rivals: Scored[], trials: number) => rivals.length > 0 && rivals.every(r => r.wins * 4 <= trials);

/** `items` in the order of `ids`; those not named there follow as they came. */
export function inOrder<T>(items: T[], ids: number[], idOf: (item: T) => number): T[] {
  const at = (item: T) => { const i = ids.indexOf(idOf(item)); return i < 0 ? ids.length : i; };
  return [...items].sort((a, b) => at(a) - at(b));
}
