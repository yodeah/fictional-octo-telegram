// AFK farming and offline progress (plan §4). The same advance() runs every quarter second while the
// app is open and once on return, so live and offline progress follow identical rules.

import { bestArm, dps, SWAP_SECONDS, type Combatant } from './combat.ts';
import { MAX_LEVEL, maxHP, POINTS_PER_LEVEL, xpToNext } from './curve.ts';
import { dropTable, enemies, enemyById, enemyCombatant, goldPerKill, xpPerKill, type Enemy, type LocationId } from './enemies.ts';
import { pkState } from './energy.ts';
import { gather } from './gathering.ts';
import { forgeWork } from './trades.ts';
import { HOOD_BONUS, itemName, sellPrice, slotOf, socketed, stacks } from './gear.ts';
import { locationGate, locationInfo, locationOf } from './locations.ts';
import { storyKill } from './story.ts';
import { Rng } from './rng.ts';
import { rarityOf, uniqueOf } from './uniques.ts';
import { salvageable, scrapOf } from './salvage.ts';
import { assignTask, countKill, onTask, slayerAllows } from './slayer.ts';
import { pendingFood, rationHeal } from './supplies.ts';
import { addItem, combatOf, equip, fits, note, removeItem, trimForged, spendByPreset, type Shade } from './shade.ts';

export const LOOT_SECONDS = 3;
export const REST_RATE = .024;         // share of max HP healed per second between fights
export const DANGER = .75;             // an enemy that takes more than this per kill is a risky hunt
export const FALL_FULL = 1;            // a kill that takes all your life falls 25% of the time, and past it the chance keeps rising
export const FALL_MAX = .9;
export const FALL_MIN = .01;          // no Defence takes a risky kill below this
export const DEADLY = .5;             // from this fall chance a risky hunt reads Deadly and its button Dare it
export const STEADY_CUT = .6;         // the share of the fall chance full steadiness takes off
export const SHORE_SECONDS = 5 * 60;   // time washed up on the shore after a fall
export const RISK_BONUS = 1.25;        // risky kills pay this much more XP and obols
export const OFFLINE_CAP = 24 * 3600;  // seconds
export const LANTERN_CAP = 48 * 3600;
/** How long the shade keeps hunting while away: 24 h, or 48 h with the Ferryman's Lantern. */
export const offlineCap = (shade: { lantern?: true }) => shade.lantern ? LANTERN_CAP : OFFLINE_CAP;
export const SLAYER_XP_BONUS = 1.15;   // Slayer-only enemies pay this much more XP
export const WORTH_MOVING = 1.05;      // another hunt must pay this much more XP to be worth a switch
// A new shade's first kills are quick, so the first level-up comes within a minute.
export const QUICK_KILLS = 10;         // lifetime kills the head start covers
export const QUICK_TTK = 4;
export const QUICK_REST = 1;

/** What helps on a hunt beyond the loadout: life per meal, and whether this is the Slayer task. */
export interface HuntAids {
  heal?: number;
  task?: boolean;
  /** One of the first QUICK_KILLS kills, against the Restless Shade. */
  quick?: boolean;
}

export interface HuntInfo {
  ttk: number; hurt: number; rest: number; cycle: number;
  hurtShare: number; dangerous: boolean;
  /** True when the secondary weapon does the killing. */
  swapped: boolean;
  /** Dangerous: always farmable, with `fall` chance per kill of losing the run. */
  risky: boolean; fall: number;
  /** The share of the fall chance that Defence takes off. */
  eased: number;
  xpKill: number; goldKill: number;
  killsPerHour: number; xpPerHour: number; goldPerHour: number;
}

export function huntInfo(self: Combatant, enemy: Enemy, foe: Combatant = enemyCombatant(enemy), aids: HuntAids = {}): HuntInfo {
  // The shade opens with the main weapon and draws the secondary if it hits this foe harder.
  const me = bestArm(self, foe), swapped = me !== self;
  const hooded = self.hood && aids.task ? 1 + HOOD_BONUS : 1;
  const fight = foe.hp / (dps(me, foe) * hooded) + (swapped ? SWAP_SECONDS : 0);
  const ttk = aids.quick ? Math.min(fight, QUICK_TTK) : fight;
  // The hunt's one meal closes this much of every kill's wounds; a leeching signature some more.
  const wounds = dps(foe, me) * (me.sig?.foeDps ?? 1) * fight;
  const healed = (aids.heal ?? 0) + (me.sig?.leech ?? 0) * foe.hp;
  const hurt = wounds - Math.min(healed, wounds);
  const recovery = hurt / (REST_RATE * (me.mend ?? 1) * me.hp);
  const rest = aids.quick ? Math.min(recovery, QUICK_REST) : recovery;
  const cycle = ttk + LOOT_SECONDS + rest;
  const hurtShare = hurt / me.hp;
  const dangerous = hurtShare > DANGER, risky = dangerous;
  const bonus = risky ? RISK_BONUS : 1;
  const xpKill = Math.round(xpPerKill(enemy.level) * bonus * (enemy.slayer ? SLAYER_XP_BONUS : 1)), goldKill = goldPerKill(enemy.level) * bonus * (me.sig?.obols ?? 1);
  const killsPerHour = 3600 / cycle;
  // Read from `self`: the drawn secondary is the same shade, on the same feet.
  const fall = risky ? fallChance(hurtShare, self.steady) : 0;
  const eased = risky ? 1 - fall / fallChance(hurtShare) : 0;
  return {
    ttk, hurt, rest, cycle, hurtShare, dangerous, swapped, risky, fall, eased,
    xpKill, goldKill, killsPerHour, xpPerHour: killsPerHour * xpKill, goldPerHour: killsPerHour * goldKill
  };
}

/** The odds for this shade as it stands, with its rations and Slayer task. */
export const shadeHunt = (shade: Shade, enemy: Enemy, foe: Combatant = enemyCombatant(enemy)) =>
  huntInfo(combatOf(shade), enemy, foe, { heal: rationHeal(shade), task: onTask(shade, enemy), quick: quickKill(shade, enemy) });

export const quickKill = (shade: Shade, enemy: Enemy) => enemy.id === 'shade' && shade.kills < QUICK_KILLS;

/**
 * The safe hunt in this location that pays clearly more XP than the current one, if any. A risky
 * hunt or a Slayer task is the player's choice, so neither is left.
 */
export function betterHunt(shade: Shade): Enemy | null {
  const current = shade.hunt ? enemyById(shade.hunt) : undefined;
  if (!current || onTask(shade, current)) return null;
  // Judged past the head start, which flatters the first enemy.
  const settled = { ...shade, kills: Math.max(shade.kills, QUICK_KILLS) };
  const now = shadeHunt(settled, current);
  if (now.risky) return null;
  let best: Enemy | null = null, bar = now.xpPerHour * WORTH_MOVING;
  for (const e of enemies) {
    if (e.zone !== current.zone || e.id === current.id || !slayerAllows(shade, e)) continue;
    const info = shadeHunt(settled, e);
    if (!info.dangerous && info.xpPerHour > bar) { best = e; bar = info.xpPerHour; }
  }
  return best;
}

/** Moves a following shade to a better hunt. Returns the new enemy, if it moved. */
export function followHunt(shade: Shade, at: number): Enemy | null {
  const next = shade.follow ? betterHunt(shade) : null;
  if (!next) return null;
  shade.hunt = next.id;
  shade.huntStartKills = shade.kills;
  shade.run = null;
  note(shade, at, 'info', `Moved on to hunt ${next.name}.`);
  return next;
}

/** An upgrade has to speed the hunt up by this much before auto-equip puts it on, so it never dithers. */
export const AUTO_EQUIP_GAIN = 1.02;

/**
 * The item among `keys` that most clearly improves the hunt against `enemy`, each tried on a copy of the
 * shade: safe beats dangerous, then more kills an hour. `gain` is the share of extra kills.
 */
export function bestSwap(shade: Shade, enemy: Enemy, keys = Object.keys(shade.pack), foe: Combatant = enemyCombatant(enemy)) {
  const score = (s: Shade) => {
    const info = shadeHunt({ ...s, kills: Math.max(s.kills, QUICK_KILLS) }, enemy, foe);
    return { safe: !info.dangerous, rate: info.killsPerHour, hurt: info.hurtShare };
  };
  type Score = ReturnType<typeof score>;
  // Filling an empty slot only has to help; replacing worn gear has to beat it by AUTO_EQUIP_GAIN.
  const beats = (next: Score, bar: Score, gain: number) => next.safe !== bar.safe ? next.safe
    : next.rate > bar.rate * gain || (next.rate >= bar.rate && next.hurt < bar.hurt && gain === 1);
  const now = score(shade);
  let best: string | null = null, bestScore: Score | null = null;
  for (const key of keys) {
    const slot = slotOf(key);
    if (!slot || shade.equip[slot] === key) continue;
    const trial = { ...shade, equip: { ...shade.equip }, pack: { ...shade.pack } };
    if (equip(trial, key)) continue;
    const next = score(trial);
    if (!beats(next, now, shade.equip[slot] ? AUTO_EQUIP_GAIN : 1)) continue;
    if (!bestScore || beats(next, bestScore, 1)) { best = key; bestScore = next; }
  }
  return best ? { key: best, gain: bestScore!.rate / now.rate - 1, madeSafe: bestScore!.safe && !now.safe } : null;
}

/**
 * With auto-equip on, puts on Pack gear that is a clear upgrade for the current hunt. Takes the best
 * swap, then looks again, so a new weapon and the shield it allows can both go on. Returns what it put on.
 */
export function autoEquip(shade: Shade, at: number): string[] {
  const enemy = shade.autoEquip && shade.hunt ? enemyById(shade.hunt) : undefined;
  if (!enemy) return [];
  const foe = enemyCombatant(enemy);
  const put: string[] = [];
  for (let pass = 0; pass < 5; pass++) {
    const best = bestSwap(shade, enemy, Object.keys(shade.pack), foe)?.key;
    if (!best || equip(shade, best)) break;
    put.push(best);
    note(shade, at, 'info', `Put on ${itemName(best)}.`, best);
  }
  return put;
}

/**
 * 2% a kill just past the danger line, 25% when a kill takes all your life, then up to 90% beyond.
 * `steady` Defence (0 to 1) takes off up to STEADY_CUT of that, never below FALL_MIN.
 */
export function fallChance(hurtShare: number, steady = 0): number {
  const t = Math.max(0, (hurtShare - DANGER) / (FALL_FULL - DANGER));
  const bare = hurtShare > FALL_FULL ? Math.min(FALL_MAX, .25 + (hurtShare - FALL_FULL) * .5) : .02 + .23 * t;
  return Math.max(FALL_MIN, bare * (1 - STEADY_CUT * steady));
}

/** What a new shade's first kill always drops. */
export const FIRST_WEAPON = 'sword@1';

export interface Report {
  seconds: number;
  kills: number;
  xp: number;
  /** Obols from kills, before any fall. */
  gold: number;
  /** Obols a fall took back: the whole risky run, which can reach back before this span. */
  lost: number;
  fromLevel: number;
  toLevel: number;
  points: number;
  drops: Record<string, number>;
  gathered: Record<string, number>;
  /** Pieces the anvil finished. */
  forged?: Record<string, number>;
  sold: Record<string, number>;
  soldFor: number;
  /** Cooked food eaten, and Slayer tasks finished. */
  eaten: number;
  tasks: number;
  stopped: string | null;
  /** Spare loot turned into scrap. */
  salvaged?: number | undefined;
  /** The last enemy a following shade moved on to. */
  movedTo?: string | undefined;
  /** Gear auto-equip put on. */
  equipped?: string[] | undefined;
  /** What a fall cost, when the shade fell on a risky hunt. */
  fell?: { enemy: string; gold: number; items: number } | null | undefined;
}

export const emptyReport = (level: number): Report => ({
  seconds: 0, kills: 0, xp: 0, gold: 0, lost: 0, fromLevel: level, toLevel: level, points: 0,
  drops: {}, gathered: {}, sold: {}, soldFor: 0, eaten: 0, tasks: 0, stopped: null
});

/** Gives XP and handles level-ups at the same rate as the stat budget. */
export function gainXp(shade: Shade, xp: number, report: Report, at: number) {
  shade.totalXp += xp;
  report.xp += xp;
  if (shade.level >= MAX_LEVEL) return;
  shade.xp += xp;
  while (shade.level < MAX_LEVEL && shade.xp >= xpToNext(shade.level)) {
    shade.xp -= xpToNext(shade.level);
    shade.level++;
    shade.unspent += POINTS_PER_LEVEL;
    report.points += POINTS_PER_LEVEL;
    report.toLevel = shade.level;
    note(shade, at, 'level', `Reached level ${shade.level}. +1 stat point, ${maxHP(shade.level)} HP.`);
    if (shade.auto) spendByPreset(shade, shade.auto);
  }
  if (shade.level >= MAX_LEVEL) shade.xp = 0;
}

/** Puts loot in the pack; what doesn't fit goes to the Sutler at 40%. */
export function stow(shade: Shade, key: string, report: Report, at: number) {
  if (shade.salvage && shade.pack[key] && salvageable(shade, key)) {
    report.salvaged = (report.salvaged ?? 0) + 1;
    stow(shade, scrapOf(key), report, at);
    return;
  }
  // A socketed weapon or a named unique is never sold: with no room it is kept anyway and the Pack runs over.
  if (fits(shade.pack, key) || socketed(key) || uniqueOf(key)) {
    addItem(shade.pack, key);
    if (shade.run) shade.run.drops[key] = (shade.run.drops[key] ?? 0) + 1;
    report.drops[key] = (report.drops[key] ?? 0) + 1;
    if (!stacks(key)) {
      note(shade, at, key.startsWith('charm.') || key.endsWith('@8') || socketed(key) || rarityOf(key) ? 'rare' : 'drop', `Found ${itemName(key)}.`, key);
    }
  } else {
    const price = sellPrice(key);
    shade.purse += price;
    shade.earned += price;
    report.sold[key] = (report.sold[key] ?? 0) + 1;
    report.soldFor += price;
  }
}

/**
 * Runs `seconds` of farming. Whole kills only: the remainder carries into the next call. `now` is
 * the wall-clock time at the end of the span, used to stamp log entries.
 */
export function advance(shade: Shade, seconds: number, now: number, report = emptyReport(shade.level)): Report {
  report.seconds += seconds;
  let gatheringFrom = now - seconds * 1000;
  const gatherThrough = (at: number) => {
    if (shade.mine || shade.creel) gather(shade, gatheringFrom, at, report.gathered);
    if (shade.forge?.length) forgeWork(shade, gatheringFrom, at, report.forged ??= {});
    gatheringFrom = at;
  };
  let enemy = shade.hunt ? enemyById(shade.hunt) : undefined;
  if (!enemy) {
    shade.hunt = null;
    shade.fed = null;
    shade.carry = 0;
    gatherThrough(now);
    return report;
  }
  let foe = enemyCombatant(enemy);
  const rng = new Rng(shade.rng);
  const start = now - seconds * 1000;
  shade.carry += seconds;
  let elapsed = -(shade.carry - seconds);
  let info = shadeHunt(shade, enemy, foe);
  if (!slayerAllows(shade, enemy)) {
    shade.hunt = null;
    shade.fed = null;
    shade.carry = 0;
    shade.run = null;
    report.stopped = `${enemy.name} needs Slayer ${enemy.slayer}.`;
    gatherThrough(now);
    return report;
  }
  let drops = dropTable(enemy);
  while (shade.carry >= info.cycle) {
    shade.carry -= info.cycle;
    elapsed += info.cycle;
    const at = Math.round(start + elapsed * 1000);
    gatherThrough(Math.max(gatheringFrom, Math.min(now, at)));
    if (info.risky) {
      shade.run ??= { gold: 0, drops: {} };
      if (rng.chance(info.fall)) { fall(shade, enemy, at, report); break; }
    } else shade.run = null;
    const purse = shade.purse, held = Object.keys(shade.pack).length;
    shade.kills++;
    report.kills++;
    storyKill(shade, enemy.zone);
    const gold = Math.max(1, Math.round(info.goldKill * rng.range(.5, 1.5)));
    shade.purse += gold;
    shade.earned += gold;
    report.gold += gold;
    for (const line of drops) if (rng.chance(line.chance)) stow(shade, line.key, report, at);
    if (shade.kills === 1 && shade.apprenticeship) stow(shade, FIRST_WEAPON, report, at);
    if (shade.run) shade.run.gold += shade.purse - purse;
    const level = shade.level;
    gainXp(shade, info.xpKill, report, at);
    const essence = countKill(shade, enemy, at);
    if (essence) {
      report.tasks++;
      for (let i = 0; i < essence; i++) stow(shade, 'essence', report, at);
    }
    const moved = shade.level !== level ? followHunt(shade, at) : null;
    if (moved) {
      enemy = moved;
      foe = enemyCombatant(moved);
      drops = dropTable(moved);
      report.movedTo = moved.name;
    }
    // Only a new kind of item or a level (new stat requirements met, or a new hunt) can change the best kit.
    const put = shade.autoEquip && (shade.level !== level || Object.keys(shade.pack).length > held) ? autoEquip(shade, at) : [];
    if (put.length) report.equipped = [...(report.equipped ?? []), ...put];
    if (shade.level !== level || essence || put.length || shade.kills === QUICK_KILLS) info = shadeHunt(shade, enemy, foe);
  }
  shade.rng = rng.state;
  gatherThrough(now);
  return report;
}

/** The shade falls on a risky hunt: the run's obols and the items still in the pack are lost. XP stays. */
export function fall(shade: Shade, enemy: Enemy, at: number, report: Report) {
  const run = shade.run ?? { gold: 0, drops: {} };
  const gold = Math.min(run.gold, shade.purse);
  shade.purse -= gold;
  report.lost += gold;
  let items = 0;
  for (const [key, n] of Object.entries(run.drops)) {
    const lost = Math.min(n, shade.pack[key] ?? 0);
    if (!lost) continue;
    removeItem(shade.pack, key, lost);
    trimForged(shade, key);
    items += lost;
    if (report.drops[key]) {
      report.drops[key] -= Math.min(lost, report.drops[key]);
      if (!report.drops[key]) delete report.drops[key];
    }
  }
  shade.hunt = null;
  shade.fed = null;
  shade.carry = 0;
  shade.run = null;
  shade.shore = at + SHORE_SECONDS * 1000;
  const cost = [gold ? `${gold} obols` : '', items ? `${items} item${items > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
  const text = `Fell to ${enemy.name}${cost ? ` and lost the run's ${cost}` : ''}. Washed up on the shore.`;
  note(shade, at, 'fall', text);
  report.stopped = text;
  report.fell = { enemy: enemy.name, gold, items };
}

/** A new task from the Gaoler, among enemies this shade can farm without risk. */
export const takeTask = (shade: Shade, now: number) => assignTask(shade, e => !shadeHunt(shade, e).dangerous, now);

/** Starts hunting an enemy, or returns why not. A risky hunt starts a fresh run; the shore blocks hunting for a while. */
export function startHunt(shade: Shade, enemy: Enemy, now: number): string | null {
  if ((shade.shore ?? 0) > now) return 'You are still washed up on the shore.';
  if (enemy.zone !== locationOf(shade)) return `Travel to the ${locationInfo(enemy.zone)?.name ?? enemy.zone} to hunt ${enemy.name}.`;
  if (!slayerAllows(shade, enemy)) return `${enemy.name} needs Slayer ${enemy.slayer}.`;
  // One meal covers the whole hunt; a hunt already fed keeps its meal when you switch targets.
  if (!shade.fed) {
    const tier = pendingFood(shade);
    if (tier) { removeItem(shade.pack, `food.${tier}`); shade.fed = tier; }
  }
  const info = shadeHunt(shade, enemy);
  shade.hunt = enemy.id;
  shade.huntStartKills = shade.kills;
  shade.carry = 0;
  shade.run = info.risky ? { gold: 0, drops: {} } : null;
  return null;
}

/** Stops hunting. Whatever a risky run won is now safe. */
export function stopHunt(shade: Shade) {
  shade.hunt = null;
  shade.fed = null;
  shade.carry = 0;
  shade.run = null;
}

/** Travel ends the hunt and banks anything it won. */
export function travel(shade: Shade, id: LocationId, now: number): string | null {
  const destination = locationInfo(id);
  if (!destination) return 'That location is unknown.';
  const gate = locationGate(shade, id);
  if (gate) return `${gate} to reach the ${destination.name}.`;
  if (locationOf(shade) === id) return null;
  stopHunt(shade);
  shade.location = id;
  note(shade, now, 'info', `Arrived at the ${destination.name}.`);
  return null;
}

/** The clock was moved back to `now`: it gives nothing, and whatever was waiting for its moment keeps the time it had left. */
export function turnBack(shade: Shade, now: number) {
  const by = shade.lastSeen - now;
  const earlier = (at: number) => Math.max(0, Math.round(at - by));
  for (const job of [shade.mine, shade.creel, ...(shade.forge ?? [])]) {
    if (!job) continue;
    job.started = earlier(job.started);
    if (job.nextAt !== undefined) job.nextAt = earlier(job.nextAt);
  }
  if (shade.shore) shade.shore = earlier(shade.shore);
  if (shade.pk) {
    const pk = pkState(shade, shade.lastSeen);
    pk.energyAt = earlier(pk.energyAt);
    pk.markedUntil = earlier(pk.markedUntil);
    for (const [bot, at] of Object.entries(pk.robbed)) pk.robbed[Number(bot)] = earlier(at);
  }
  shade.lastSeen = now;
}

/** Catches up on time away, capped at 24 hours (48 with the Lantern). */
export function catchUp(shade: Shade, now: number): Report {
  const away = (now - shade.lastSeen) / 1000;
  const report = emptyReport(shade.level);
  if (away < 0) turnBack(shade, now);
  if (away > 0) advance(shade, Math.min(away, offlineCap(shade)), now, report);
  report.seconds = Math.max(0, away);
  shade.lastSeen = now;
  return report;
}

/** Where the current kill cycle is, for the live view. */
export function phase(info: HuntInfo, carry: number): { label: string; foeHp: number; myHp: number; progress: number } {
  const t = Math.min(carry, info.cycle);
  const progress = t / info.cycle;
  if (t < info.ttk) {
    const f = t / info.ttk;
    return { label: 'Fighting', foeHp: 1 - f, myHp: 1 - info.hurtShare * f, progress };
  }
  if (t < info.ttk + LOOT_SECONDS) return { label: 'Looting', foeHp: 0, myHp: 1 - info.hurtShare, progress };
  const healed = (t - info.ttk - LOOT_SECONDS) / Math.max(.001, info.rest);
  return { label: 'Resting', foeHp: 0, myHp: 1 - info.hurtShare * (1 - healed), progress };
}
