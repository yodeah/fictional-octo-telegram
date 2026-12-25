// What the Gloam screen asks of the session.

import { runBout, type BoutRequest, type SimApi } from '../rules/arena/index.ts';
import { withBoons } from '../rules/boons.ts';
import { botAt, type Bot } from '../rules/bots.ts';
import type { LineupSlot } from '../rules/build.ts';
import { claimLadderRank, ladderRankOf, recruitSworn, swornFighter, swornOf, type LadderKind } from '../rules/ladder.ts';
import { trialSlots } from '../rules/odds.ts';
import { attackSeed, cantAttack, claimDailyEnergy, deposit, resolveAttack, withdraw, type AttackResult } from '../rules/pk.ts';
import { done, outcome, type Action } from './session.ts';

export interface AttackOrder {
  /** The bot world of the shade that attacks. */
  bots: Bot[];
  bot: Bot;
  mode: LadderKind;
  /** How many attacks the shade had made when this one was ordered, so it is settled only once. */
  n: number;
}

/** A settled attack: its result and the bout that decided it, to be watched again. */
export interface AttackReport extends BoutRequest<LineupSlot> { foe: string; result: AttackResult }

/** Fights and settles one attack from the shade as it stands when committed. */
export const gloamAttack = (sim: SimApi, { bots, bot, mode, n }: AttackOrder): Action<AttackReport> => (draft, now) => {
  const refuse = (error: string) => ({ ok: false as const, error });
  if ((draft.pk?.n ?? 0) !== n) return refuse('That attack is already settled.');
  const v = botAt(bot, now);
  if (!v) return refuse('That shade is not in the world yet.');
  const why = cantAttack(draft, v, now);
  if (why) return refuse(why);
  const paired = mode === '2v2';
  const sworn = paired ? swornOf(draft, bots) : null;
  const companion = sworn && swornFighter(sworn, now);
  if (paired && !companion) return refuse('Recruit a Sworn first.');
  if (sworn?.id === bot.id) return refuse(`${bot.name} is your Sworn.`);
  const seed = attackSeed(draft), map = v.hunting.zone;
  const slots = withBoons(trialSlots(draft, v, companion), seed);
  const winner = runBout(sim, slots, seed, map);
  const rank = ladderRankOf(bots, now, bot.id);
  const result = resolveAttack(draft, bot, winner, now, paired);
  if (typeof result === 'string') return refuse(result);
  if (result.won && rank) claimLadderRank(draft, mode, rank);
  return { ok: true, value: { foe: bot.name, slots, map, seed, result } };
};

/** The first visit of a day adds Energy. Answers with how much. */
export const dailyEnergy: Action<number> = (draft, now) => ({ ok: true, value: claimDailyEnergy(draft, now) });

export const recruit = (bot: number): Action<null> => draft => {
  recruitSworn(draft, bot);
  return done;
};

export const bankPurse: Action<null> = (draft, now) => outcome(deposit(draft, draft.purse, now));

export const emptyVault: Action<null> = draft => outcome(withdraw(draft, draft.vault ?? 0));
