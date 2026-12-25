// A top-10 PK ladder for 1v1 and 2v2 (plan §6 keeps the Sworn you recruit for 2v2 PK). Online, your
// Sworn would be another real player you pick off the highscores; locally there's only the bot
// world, so you recruit one of them instead, fighting with its actual build. Your rival's own
// companion is auto-raised at your CL − 5 on gear one tier down, since a bot can't recruit one of
// its own yet. A ladder rank is yours once you beat whoever holds it; nothing else can take it back,
// since there is no other living player to challenge you for it.

import { archetypes, botAt, statsFor, type Bot } from './bots.ts';
import { fighterFrom, type SimFighter } from './build.ts';
import { tierForLevel } from './gear.ts';
import { botFighter } from './pk.ts';
import { hash, Rng } from './rng.ts';
import type { Shade } from './shade.ts';

export const LADDER_SIZE = 10;
export type LadderKind = '1v1' | '2v2';

/** The top LADDER_SIZE bots by CL right now: the ladder's default holders. */
export function ladderBots(bots: Bot[], now: number): Bot[] {
  return bots
    .map(b => ({ b, v: botAt(b, now) }))
    .filter((x): x is { b: Bot; v: NonNullable<ReturnType<typeof botAt>> } => !!x.v)
    .sort((x, y) => y.v.cl - x.v.cl)
    .slice(0, LADDER_SIZE)
    .map(x => x.b);
}

/** This bot's rank on the current board (1 = top), or null if it's not in the top LADDER_SIZE. */
export function ladderRankOf(bots: Bot[], now: number, botId: number): number | null {
  const rank = ladderBots(bots, now).findIndex(b => b.id === botId);
  return rank < 0 ? null : rank + 1;
}

const key = (kind: LadderKind) => kind === '1v1' ? 'ladder1v1' : 'ladder2v2' as const;

/** Your best rank ever earned in that ladder, or null. */
export const ladderRank = (shade: Shade, kind: LadderKind): number | null => shade[key(kind)] ?? null;

/** Beating whoever holds `rank` takes it, keeping whichever of your ranks was already better. */
export function claimLadderRank(shade: Shade, kind: LadderKind, rank: number) {
  const k = key(kind);
  shade[k] = Math.min(shade[k] ?? Infinity, rank);
}

/** The bot you've recruited as your Sworn, or null if you haven't picked one yet. */
export const swornOf = (shade: Shade, bots: Bot[]): Bot | null => shade.sworn != null ? bots[shade.sworn] ?? null : null;

/** Recruits a bot as your Sworn for 2v2 PK, replacing whoever you had before. */
export function recruitSworn(shade: Shade, botId: number) {
  shade.sworn = botId;
}

/** Bots worth recruiting: joined, sorted closest first to a companion's usual CL − 5 (plan §5.2). */
export function swornCandidates(bots: Bot[], now: number, myCL: number, count = 12): Bot[] {
  const target = myCL - 5;
  return bots
    .map(b => ({ b, v: botAt(b, now) }))
    .filter((x): x is { b: Bot; v: NonNullable<ReturnType<typeof botAt>> } => !!x.v)
    .sort((x, y) => Math.abs(x.v.cl - target) - Math.abs(y.v.cl - target))
    .slice(0, count)
    .map(x => x.b);
}

/** Your recruited Sworn's actual build, fighting as it really stands right now. */
export const swornFighter = (bot: Bot, now: number): SimFighter | null => {
  const v = botAt(bot, now);
  return v ? botFighter(v) : null;
};

/**
 * A stand-in Sworn (plan §5.2) for a bot's own 2v2 companion: at CL − 5 on gear one tier down,
 * drawn the same way a bot's own kit is. Deterministic from the owner's name and the save's seed,
 * so the same pairing fights the same way every time.
 */
export function swornFor(ownerName: string, ownerLevel: number, seed: number): SimFighter {
  const level = Math.max(1, ownerLevel - 5);
  const rng = new Rng(hash(`${seed}:sworn:${ownerName}`));
  let pick = rng.float(), arch = archetypes[0]!;
  for (const a of archetypes) { if (pick < a.share) { arch = a; break; } pick -= a.share; }
  const kit = rng.pick(arch.kits);
  const tier = Math.max(1, tierForLevel(level) - 1);
  const stats = statsFor(level, arch.split);
  return fighterFrom(`${ownerName}'s Sworn`, level, stats,
    { weapon: `${kit.weapon}@${tier}`, shield: kit.shield ? `${kit.shield}@${tier}` : null, armor: `${kit.armor}@${tier}`, charm: null });
}
