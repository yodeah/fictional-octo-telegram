// PK in the Gloam (plan §5): energy, the Bloodmark, protections, level brackets,
// rewards and gold taken, plus the Vault that keeps gold out of reach. Pure rules: the bout itself
// is run by the caller in the sim on attackSeed(), so a reload never rerolls a fight.

import { combatLevel } from './combat.ts';
import { xpToNext } from './curve.ts';
import { aggressionOf, botAt, raidsFrom, type Bot, type BotView } from './bots.ts';
import { fighterFrom, type SimFighter } from './build.ts';
import { huntInfo } from './farm.ts';
import { combatant } from './combat.ts';
import { gainXp, emptyReport } from './farm.ts';
import { hash } from './rng.ts';
import { energyIn, pkState, spendEnergy } from './energy.ts';
import { note, type Shade } from './shade.ts';

export { claimDailyEnergy, DAILY_ENERGY, ENERGY_HOURS, ENERGY_MAX, energyIn, pkState } from './energy.ts';

const HOUR = 3600000, DAY = 24 * HOUR;
/** What one attack costs; the bar itself is in rules/energy.ts. */
export const ENERGY_COST = 1;
/** Share of the XP to the next level that an equal-level win pays, before the factor. */
export const PK_XP_SHARE = .3;
export const MARK_HOURS = 12;
export const PROTECT_HOURS = 72;
export const PROTECT_CL = 10;
export const VAULT_FEE = .01;
/** Share of a 2v2 win's obols that is yours; your Sworn keeps the rest. */
export const SWORN_SHARE = .6;
export const swornCut = (gold: number) => Math.floor(gold * SWORN_SHARE);


export const marked = (shade: Shade, now: number) => (shade.pk?.markedUntil ?? 0) > now;

/** New shades are safe for 72 h (ended early by attacking) and always below CL 10. */
export function shadeProtected(shade: Shade, now: number): boolean {
  if (combatLevel(shade.stats) < PROTECT_CL) return true;
  return !shade.pk?.attacked && now < shade.created + PROTECT_HOURS * HOUR;
}
export const botProtected = (v: BotView, now: number) => v.cl < PROTECT_CL || now < v.bot.joined + PROTECT_HOURS * HOUR;

/** Bracket width B, the level gap Δ and the reward factor (§5.3). */
export const bracket = (cl: number) => Math.max(4, Math.round(cl / 10));
export function factor(yourCL: number, targetCL: number): number {
  const b = bracket(yourCL);
  return Math.max(1, Math.min(1.5, 1 + (targetCL - yourCL) / (2 * b)));
}
/** You can only attack shades at your level or above, and bots only raid you the same way. */
export const inRange = (yourCL: number, targetCL: number) => targetCL >= yourCL;
/** XP for a win: a share of your own next level, scaled up to 1.5× for a higher target. The target's
 * level counts only up to two brackets above yours, so a far stronger shade can't skip you ahead. */
export const pkXp = (yourCL: number, targetCL: number) =>
  Math.round(PK_XP_SHARE * xpToNext(Math.min(targetCL, yourCL + 2 * bracket(yourCL))) * factor(yourCL, targetCL));
export const pkInfamy = (yourCL: number, targetCL: number) => Math.round(10 * factor(yourCL, targetCL));
export const DEFENCE_INFAMY = 3;

/** Gold a loss takes from a victim's purse (§5.4); a Bloodmark makes it 2.5×. */
export function goldTaken(purse: number, victimCL: number, isMarked: boolean): number {
  const [rate, cap] = isMarked ? [.25, 250] : [.1, 100];
  return Math.floor(Math.min(rate * purse, cap * victimCL));
}
/** What you take from a bot. Its Bloodmark raises that by half, less than the 2.5× you lose when
 * marked: at the full rate a typical marked win was worth more than an hour of hunting. */
export function botGoldTaken(purse: number, victimCL: number, isMarked: boolean): number {
  return isMarked ? Math.floor(Math.min(.15 * purse, 150 * victimCL)) : goldTaken(purse, victimCL, false);
}
/** A failed attacker drops 5% of the purse to the defender, at most 100 × the attacker's CL. */
export const failedAttack = (purse: number, attackerCL: number) => Math.floor(Math.min(.05 * purse, 100 * attackerCL));

/** A bot banks once a day at its own hour, so it carries what it farmed since then or since it was robbed. */
export function botPurse(v: BotView, now: number, robbedAt = 0): number {
  const bankHour = (hash(`${v.bot.name}:bank`) >>> 0) % 24;
  const lastBank = Math.floor((now - bankHour * HOUR) / DAY) * DAY + bankHour * HOUR;
  const since = Math.max(lastBank, robbedAt, v.bot.joined);
  const me = combatant(v.level, v.stats, botLoadout(v));
  const perHour = huntInfo(me, v.hunting).goldPerHour * v.bot.diligence;
  return Math.max(0, Math.floor(perHour * (now - since) / HOUR));
}

export function botLoadout(v: BotView) {
  const t = v.tier, k = v.bot.kit;
  return { weapon: `${k.weapon}@${t}`, shield: k.shield ? `${k.shield}@${t}` : null, armor: `${k.armor}@${t}`, charm: null };
}
export const botFighter = (v: BotView): SimFighter => fighterFrom(v.bot.name, v.level, v.stats, botLoadout(v));

/**
 * A bot's own Bloodmark (plan §5.5), from the same aggression that paces its raids on you
 * (rules/raid.ts): deterministic from its name, so it needs no stored state.
 */
export function botMarkedUntil(bot: Bot, now: number): number {
  const start = raidsFrom(bot);
  if (now < start) return 0;
  const aggression = aggressionOf(bot);
  if (aggression <= 0) return 0;
  // A quarter of the pace of its raids on you: at full aggression that is marked about half the
  // time, tapering off fast, so the Bloodmark stays the exception rather than the rule.
  const gap = DAY / aggression;
  const lastAttack = start + Math.floor((now - start) / gap) * gap;
  return lastAttack + MARK_HOURS * HOUR;
}
export const botMarked = (bot: Bot, now: number) => botMarkedUntil(bot, now) > now;

export interface Target { v: BotView; purse: number; marked: boolean }
export const TARGET_COUNT = 12;
const NEAREST = 9, MARKED_MAX = 3;

/** The shades the Gloam offers: the nearest by combat level, with room kept for a few Bloodmarked
 * ones within two brackets, lowest level first. Marked shades beyond that only fill empty places. */
export function gloamTargets(bots: Bot[], now: number, myCL: number, robbed: Record<number, number>): Target[] {
  const near = bots.map(b => botAt(b, now))
    .filter((v): v is BotView => !!v && !botProtected(v, now) && inRange(myCL, v.cl))
    .map(v => ({ v, purse: botPurse(v, now, robbed[v.bot.id]), marked: botMarked(v.bot, now) }))
    .sort((x, y) => x.v.cl - y.v.cl || y.purse - x.purse);
  const picked = new Set<Target>();
  let markedCount = 0;
  const take = (from: Target[], size: number, markedMax = MARKED_MAX) => {
    for (const t of from) {
      if (picked.size >= size) return;
      if (picked.has(t) || (t.marked && markedCount >= markedMax)) continue;
      picked.add(t);
      if (t.marked) markedCount++;
    }
  };
  take(near, NEAREST);
  take(near.filter(t => t.marked && t.v.cl - myCL <= 2 * bracket(myCL)), TARGET_COUNT);
  take(near, TARGET_COUNT);
  take(near, TARGET_COUNT, TARGET_COUNT);
  return near.filter(t => picked.has(t));
}

/** Why you can't attack this bot now, or null. */
export function cantAttack(shade: Shade, v: BotView, now: number): string | null {
  const pk = pkState(shade, now);
  if (combatLevel(shade.stats) < PROTECT_CL) return `You can hunt shades from CL ${PROTECT_CL}.`;
  if (pk.energy < ENERGY_COST) return `Out of energy. The next point returns in ${Math.ceil(energyIn(shade, now) / 60000)} min.`;
  if (botProtected(v, now)) return `${v.bot.name} is still protected.`;
  if (!inRange(combatLevel(shade.stats), v.cl)) return `${v.bot.name} is below your level. You can only attack equals and better.`;
  return null;
}

/** The seed of your next attack, drawn from the save. */
export const attackSeed = (shade: Shade) => hash(`${shade.seed}:pk:${shade.pk?.n ?? 0}`) >>> 0;

export interface AttackResult { won: boolean; draw: boolean; gold: number; xp: number; infamy: number; seed: number; n: number }

/** Spends energy, marks you (unless the target is marked) and applies the bout's result. */
export function resolveAttack(shade: Shade, bot: Bot, winner: number | null, now: number, withSworn = false): AttackResult | string {
  const v = botAt(bot, now);
  if (!v) return 'That shade is not in the world yet.';
  const why = cantAttack(shade, v, now);
  if (why) return why;
  const pk = pkState(shade, now);
  const seed = attackSeed(shade), n = pk.n;
  const myCL = combatLevel(shade.stats);
  spendEnergy(shade, ENERGY_COST, now);
  pk.n++;
  pk.attacked = true;
  pk.markedUntil = now + MARK_HOURS * HOUR;
  const result: AttackResult = { won: winner === 0, draw: winner === null, gold: 0, xp: 0, infamy: 0, seed, n };
  if (winner === 0) {
    const gold = botGoldTaken(botPurse(v, now, pk.robbed[bot.id]), v.cl, botMarked(bot, now));
    result.gold = withSworn ? swornCut(gold) : gold;
    result.xp = pkXp(myCL, v.cl);
    result.infamy = pkInfamy(myCL, v.cl);
    pk.robbed[bot.id] = now;
    pk.won++;
    pk.taken += result.gold;
    shade.purse += result.gold;
    shade.infamy = (shade.infamy ?? 0) + result.infamy;
    gainXp(shade, result.xp, emptyReport(shade.level), now);
    note(shade, now, 'rare', `You beat ${bot.name} (CL ${v.cl}) in the Gloam: +${result.gold} obols, +${result.xp} XP, +${result.infamy} Infamy.`);
  } else if (winner === 1) {
    result.gold = -failedAttack(shade.purse, myCL);
    shade.purse += result.gold;
    pk.lost++;
    note(shade, now, 'info', `${bot.name} (CL ${v.cl}) drove you off in the Gloam and took ${-result.gold} obols.`);
  } else {
    note(shade, now, 'info', `You and ${bot.name} fought to a standstill in the Gloam.`);
  }
  return result;
}

/** Banks gold: 1% fee (at least 1), refused while Bloodmarked. Returns an error, or null. */
export function deposit(shade: Shade, amount: number, now: number): string | null {
  if (marked(shade, now)) return 'The Vault refuses a Bloodmarked shade.';
  const n = Math.floor(Math.min(amount, shade.purse));
  if (n < 2) return 'Not enough obols to bank.';
  const fee = Math.max(1, Math.ceil(n * VAULT_FEE));
  shade.purse -= n;
  shade.vault = (shade.vault ?? 0) + n - fee;
  return null;
}

export function withdraw(shade: Shade, amount: number): string | null {
  const n = Math.floor(Math.min(amount, shade.vault ?? 0));
  if (n < 1) return 'The Vault is empty.';
  shade.vault = (shade.vault ?? 0) - n;
  shade.purse += n;
  return null;
}
