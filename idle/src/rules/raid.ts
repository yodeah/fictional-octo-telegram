// Bots raiding you while you're away (plan §5.8): each bot spends its own grudges a day against
// targets weighted by purse, resolved in the sim on a seed from the save so a reload never rerolls
// a raid. Folded into the same catch-up the farming runs through, so live play and offline time away
// share one path and every raid sees your purse and level exactly as they stood at that moment.

import { advance, emptyReport, offlineCap, type Report } from './farm.ts';
import { aggressionOf, botAt, raidsFrom, type Bot, type BotView } from './bots.ts';
import { lineup, shadeFighter, type LineupSlot } from './build.ts';
import { combatLevel } from './combat.ts';
import { enemyById } from './enemies.ts';
import { boutResult, type SimApi } from './pit.ts';
import { withBoons } from './boons.ts';
import { botFighter, botProtected, botPurse, DEFENCE_INFAMY, failedAttack, goldTaken, inRange, marked, pkState, shadeProtected } from './pk.ts';
import { hash } from './rng.ts';
import { note, type Shade } from './shade.ts';

const DAY = 24 * 3600000;
/** The rough size of a level bracket (plan §5.8): how many shades a bot's grudge is weighed against. */
export const BOT_BRACKET = 20;
/** Keep the most recent raids so they can be watched again later. */
export const RAID_HISTORY = 10;

export interface RaidRecord {
  at: number; bot: string; cl: number; won: boolean; draw: boolean; gold: number; infamy: number;
  seed: number; map: string; slots: LineupSlot[];
  /** The winner's share of life left (0 for a draw); missing on raids saved before it was kept. */
  margin?: number;
}

interface Candidate { bot: Bot; at: number; day: number; i: number }

/**
 * Every moment some bot might spend a grudge in `[from, to)`, before we know who it targets. Pure
 * and seeded off the bot's own name and day, so the same window always offers the same candidates.
 */
export function raidCandidates(bots: Bot[], from: number, to: number): Candidate[] {
  if (to <= from) return [];
  const fromDay = Math.floor(from / DAY), toDay = Math.floor(to / DAY);
  const out: Candidate[] = [];
  for (const bot of bots) {
    const start = raidsFrom(bot);
    if (start > to) continue;
    const rate = 4 * aggressionOf(bot); // grudges spent a day, on average (plan §5.8)
    if (rate <= 0) continue;
    for (let day = fromDay; day <= toDay; day++) {
      const whole = Math.floor(rate), frac = rate - whole;
      const extra = (hash(`${bot.name}:raid-extra:${day}`) >>> 0) / 4294967296 < frac ? 1 : 0;
      const n = whole + extra;
      for (let i = 0; i < n; i++) {
        const at = day * DAY + ((hash(`${bot.name}:raid-time:${day}:${i}`) >>> 0) / 4294967296) * DAY;
        if (at >= from && at < to && at >= start) out.push({ bot, at, day, i });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Neither side is protected and you are at or above the bot's level (plan §5.3, §5.6). */
function inReach(shade: Shade, view: BotView, at: number): boolean {
  if (botProtected(view, at) || shadeProtected(shade, at)) return false;
  return inRange(view.cl, combatLevel(shade.stats));
}

/** The odds this grudge lands on you rather than one of the bot's other neighbours in range,
 * weighted by purse and tripled for a Bloodmarked you (plan §5.8). */
function pickChance(shade: Shade, view: BotView, at: number, robbedAt: number): number {
  const yours = shade.purse * (marked(shade, at) ? 3 : 1);
  const typical = botPurse(view, at, robbedAt);
  const total = yours + (BOT_BRACKET - 1) * typical;
  return total > 0 ? yours / total : 1 / BOT_BRACKET;
}

/** Resolves one raid the sim has already decided, taking or giving gold and logging it like a PK fight. */
function applyRaid(shade: Shade, bot: Bot, view: BotView, winner: number | null, at: number, seed: number, map: string, slots: LineupSlot[]): RaidRecord {
  const pk = pkState(shade, at);
  const record: RaidRecord = { at, bot: bot.name, cl: view.cl, won: winner === 1, draw: winner === null, gold: 0, infamy: 0, seed, map, slots };
  if (winner === 1) {
    record.gold = failedAttack(botPurse(view, at, pk.robbed[bot.id] ?? 0), view.cl);
    record.infamy = DEFENCE_INFAMY;
    shade.purse += record.gold;
    shade.infamy = (shade.infamy ?? 0) + record.infamy;
    note(shade, at, 'rare', `You drove off ${bot.name} (CL ${view.cl}) in the Gloam: +${record.gold} obols, +${record.infamy} Infamy.`);
  } else if (winner === 0) {
    record.gold = -goldTaken(shade.purse, combatLevel(shade.stats), marked(shade, at));
    shade.purse += record.gold;
    note(shade, at, 'info', `${bot.name} (CL ${view.cl}) raided you in the Gloam and took ${-record.gold} obols.`);
  } else {
    note(shade, at, 'info', `You fought ${bot.name} to a standstill in the Gloam.`);
  }
  return record;
}

/** Keeps the shade's raid history to the last RAID_HISTORY, newest first. `raids` arrives oldest
 * first (the order they were resolved in), so it's reversed before going on top of what's kept. */
export function recordRaids(shade: Shade, raids: RaidRecord[]) {
  if (raids.length === 0) return;
  shade.raids = [...raids].reverse().concat(shade.raids ?? []).slice(0, RAID_HISTORY);
}

/**
 * Runs catch-up like farm.ts's catchUp(), but interleaves bot raids in time order so each one sees
 * your purse and level as they stood at that moment. Needs the sim loaded, so the caller passes it in.
 */
export function catchUpWithRaids(shade: Shade, bots: Bot[], now: number, sim: SimApi): { report: Report; raids: RaidRecord[] } {
  const away = (now - shade.lastSeen) / 1000;
  const report = emptyReport(shade.level);
  const raids: RaidRecord[] = [];
  if (away <= 0) { shade.lastSeen = now; return { report, raids }; }
  const from = now - Math.min(away, offlineCap(shade)) * 1000;
  let t = from;
  for (const c of raidCandidates(bots, from, now)) {
    if (c.at > t) { advance(shade, (c.at - t) / 1000, c.at, report); t = c.at; }
    const view = botAt(c.bot, c.at);
    if (!view || !inReach(shade, view, c.at)) continue;
    const pk = pkState(shade, c.at);
    const pick = (hash(`${shade.seed}:raid-pick:${c.bot.id}:${c.day}:${c.i}`) >>> 0) / 4294967296;
    if (pick >= pickChance(shade, view, c.at, pk.robbed[c.bot.id] ?? 0)) continue;
    const seed = hash(`${shade.seed}:raid:${c.bot.id}:${c.day}:${c.i}`) >>> 0;
    const map = (shade.hunt && enemyById(shade.hunt)?.zone) ?? view.hunting.zone;
    const slots = withBoons(lineup(botFighter(view), shadeFighter(shade)), seed);
    const { winner, margin } = boutResult(sim, slots, seed, map);
    raids.push({ ...applyRaid(shade, c.bot, view, winner, c.at, seed, map, slots), margin });
  }
  if (now > t) advance(shade, (now - t) / 1000, now, report);
  report.seconds = Math.max(0, away);
  shade.lastSeen = now;
  recordRaids(shade, raids);
  return { report, raids };
}

/** The raid most worth watching: the decided fight that came down to the least life, else a standstill.
 * Raids saved without a margin count as decided by everything. */
export function closestRaid(raids: RaidRecord[]): RaidRecord | null {
  let best: RaidRecord | null = null, bar = Infinity;
  for (const r of raids) {
    const score = r.draw ? 2 : r.margin ?? 1;
    if (score < bar) { best = r; bar = score; }
  }
  return best;
}
