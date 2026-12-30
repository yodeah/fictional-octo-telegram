// Bots raiding you while you're away (plan §5.8): bots near your level spend their grudges, a few of
// them on you each day, resolved in the sim on a seed from the save so a reload never rerolls
// a raid. Folded into the same catch-up the farming runs through, so live play and offline time away
// share one path and every raid sees your purse and level exactly as they stood at that moment.

import { advance, emptyReport, offlineCap, turnBack, type Report } from './farm.ts';
import { boutResult, type BoutRequest, type SimApi } from './arena/index.ts';
import { aggressionOf, botAt, raidsFrom, type Bot, type BotView } from './bots.ts';
import { lineup, shadeFighter, type LineupSlot } from './build.ts';
import { combatLevel } from './combat.ts';
import { enemyById } from './enemies.ts';
import { withBoons } from './boons.ts';
import { botFighter, botProtected, botPurse, bracket, DEFENCE_INFAMY, failedAttack, goldTaken, inRange, marked, pkState, shadeProtected } from './pk.ts';
import { hash, next } from './rng.ts';
import { note, type Shade } from './shade.ts';

const DAY = 24 * 3600000;
/** The rough size of a level bracket (plan §5.8): when no bot is within two brackets below you, this
 * many of the nearest ones below raid you instead. */
export const BOT_BRACKET = 20;
/** Raids to expect a day while unmarked, before the daily cap. */
export const RAIDS_A_DAY = 1.2;
/** How many times as many raids a Bloodmark draws. */
export const MARKED_RAIDS = 2.2;
/** How far the purse moves that: a purse far fatter than the raider's draws this share more, a thin one this much less. */
export const PURSE_SWAY = .2;
/** The most raids in one UTC day, unmarked and while Bloodmarked. */
export const RAID_CAP = 3, MARKED_RAID_CAP = 6;
/** Keep the most recent raids so they can be watched again later. */
export const RAID_HISTORY = 10;

export interface RaidRecord extends BoutRequest<LineupSlot> {
  at: number; bot: string; cl: number; won: boolean; draw: boolean; gold: number; infamy: number;
  /** The winner's share of life left (0 for a draw); missing on raids saved before it was kept. */
  margin?: number | undefined;
}

interface Candidate { bot: Bot; at: number; day: number; i: number }

/** A draw from 0 to 1 for one key. The bare hash of two keys that differ only at the end, like one
 * bot's grudges on a day, comes out nearly the same, so it seeds the generator instead. */
const roll = (key: string) => next(hash(key))[0];

/** A catch-up is capped at 48 h, which touches three UTC days at most. */
const DAYS_KEPT = 4;
const schedules = new WeakMap<Bot[], Map<number, Candidate[]>>();

/** Every grudge any bot might spend on one UTC day, in time order. It depends on the roster and the day
 * alone, so a day is worked out once and ticks only pick from it. */
function scheduleOn(bots: Bot[], day: number): Candidate[] {
  let days = schedules.get(bots);
  if (!days) schedules.set(bots, days = new Map());
  let out = days.get(day);
  if (out) return out;
  out = [];
  for (const bot of bots) {
    const start = raidsFrom(bot);
    const rate = 4 * aggressionOf(bot); // grudges spent a day, on average (plan §5.8)
    if (rate <= 0 || start >= (day + 1) * DAY) continue;
    const whole = Math.floor(rate), frac = rate - whole;
    const extra = roll(`${bot.name}:raid-extra:${day}`) < frac ? 1 : 0;
    const n = whole + extra;
    for (let i = 0; i < n; i++) {
      const at = day * DAY + roll(`${bot.name}:raid-time:${day}:${i}`) * DAY;
      if (at >= start) out.push({ bot, at, day, i });
    }
  }
  out.sort((a, b) => a.at - b.at);
  // Oldest asked for goes first, so a clock moved about can't pile days up.
  if (days.size >= DAYS_KEPT) days.delete(days.keys().next().value!);
  days.set(day, out);
  return out;
}

/**
 * Every moment some bot might spend a grudge in `[from, to)`, before we know who it targets. Pure
 * and seeded off the bot's own name and day, so the same window always offers the same candidates.
 */
export function raidCandidates(bots: Bot[], from: number, to: number): Candidate[] {
  if (to <= from) return [];
  const out: Candidate[] = [];
  for (let day = Math.floor(from / DAY); day <= Math.floor(to / DAY); day++) {
    for (const c of scheduleOn(bots, day)) if (c.at >= from && c.at < to) out.push(c);
  }
  return out;
}

interface Raider { cl: number; rate: number }

const roster = new WeakMap<Bot[], { day: number; raiders: Raider[] }>();

/** Every bot able to raid as this UTC day begins, strongest first. It depends on the day alone, so a
 * span gets the same answer however it is split, and it is read once a day. */
function raidersOn(bots: Bot[], day: number): Raider[] {
  const held = roster.get(bots);
  if (held?.day === day) return held.raiders;
  const at = day * DAY, raiders: Raider[] = [];
  for (const bot of bots) {
    const view = botAt(bot, at);
    if (view && raidsFrom(bot) <= at && !botProtected(view, at)) raiders.push({ cl: view.cl, rate: 4 * aggressionOf(bot) });
  }
  raiders.sort((a, b) => b.cl - a.cl);
  roster.set(bots, { day, raiders });
  return raiders;
}

/** A bot raids at its own level or higher, and no more than two of its brackets above. */
const near = (botCL: number, myCL: number) => inRange(botCL, myCL) && myCL - botCL <= 2 * bracket(botCL);

/** Who comes for a shade at `myCL` that day, and how many grudges a day they spend between them.
 * `floor` is only set when two brackets leave nobody: the nearest BOT_BRACKET below then reach up. */
function reach(raiders: Raider[], myCL: number) {
  let pool = raiders.filter(r => near(r.cl, myCL)), floor = Infinity;
  if (pool.length === 0) {
    const below = raiders.filter(r => inRange(r.cl, myCL));
    if (below.length) {
      floor = below[Math.min(BOT_BRACKET, below.length) - 1]!.cl;
      pool = below.filter(r => r.cl >= floor);
    }
  }
  return { floor, rate: pool.reduce((sum, r) => sum + r.rate, 0) };
}

/** The odds one grudge from those `rate` a day lands on you: RAIDS_A_DAY shared between them,
 * more while Bloodmarked, and a little more the fatter your purse is beside the raider's. */
function pickChance(shade: Shade, view: BotView, at: number, robbedAt: number, rate: number): number {
  if (shade.purse <= 0) return 0;
  const typical = botPurse(view, at, robbedAt);
  const sway = 1 + PURSE_SWAY * (shade.purse - typical) / (shade.purse + typical);
  return Math.min(1, RAIDS_A_DAY * (marked(shade, at) ? MARKED_RAIDS : 1) * sway / rate);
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
  if (away <= 0) { turnBack(shade, now); return { report, raids }; }
  const from = now - Math.min(away, offlineCap(shade)) * 1000;
  let t = from;
  for (const c of raidCandidates(bots, from, now)) {
    if (c.at > t) { advance(shade, (c.at - t) / 1000, c.at, report); t = c.at; }
    const view = botAt(c.bot, c.at);
    if (!view || botProtected(view, c.at) || shadeProtected(shade, c.at)) continue;
    const pk = pkState(shade, c.at);
    if (pk.raidDay !== c.day) { pk.raidDay = c.day; pk.raided = 0; }
    if (pk.raided! >= (marked(shade, c.at) ? MARKED_RAID_CAP : RAID_CAP)) continue;
    const myCL = combatLevel(shade.stats);
    const { floor, rate } = reach(raidersOn(bots, c.day), myCL);
    if (!near(view.cl, myCL) && !(inRange(view.cl, myCL) && view.cl >= floor)) continue;
    if (roll(`${shade.seed}:raid-pick:${c.bot.id}:${c.day}:${c.i}`) >= pickChance(shade, view, c.at, pk.robbed[c.bot.id] ?? 0, rate)) continue;
    pk.raided!++;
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
