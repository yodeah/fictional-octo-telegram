// What the away report puts first, what it folds together and where it sends you next. Reads only.

import { DELVE_LEVEL } from './catacombs.ts';
import { combatLevel } from './combat.ts';
import { energyFull } from './energy.ts';
import type { Report } from './farm.ts';
import { value } from './gear.ts';
import { nextHunt, nextQuest } from './next.ts';
import { PROTECT_CL } from './pk.ts';
import type { RaidRecord } from './raid.ts';
import type { Shade } from './shade.ts';
import { rarityOf, type Rarity } from './uniques.ts';

export interface AwayReport extends Report {
  raids: RaidRecord[];
  /** The purse as the shade left, before the first absence this report covers. */
  purseBefore: number;
}

/** Folds a later absence into a report the player hasn't closed yet, so a second catch-up (a phone
 * locked again, a throttled tab) never hides what the first one found. */
export function mergeAway(a: AwayReport, b: AwayReport): AwayReport {
  const add = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [k, n] of Object.entries(y)) out[k] = (out[k] ?? 0) + n;
    return out;
  };
  return {
    seconds: a.seconds + b.seconds, kills: a.kills + b.kills, xp: a.xp + b.xp, gold: a.gold + b.gold, lost: a.lost + b.lost,
    purseBefore: a.purseBefore,
    fromLevel: a.fromLevel, toLevel: Math.max(a.toLevel, b.toLevel), points: a.points + b.points,
    drops: add(a.drops, b.drops), gathered: add(a.gathered, b.gathered), forged: add(a.forged ?? {}, b.forged ?? {}), sold: add(a.sold, b.sold),
    soldFor: a.soldFor + b.soldFor, eaten: a.eaten + b.eaten, tasks: a.tasks + b.tasks,
    stopped: b.stopped ?? a.stopped, salvaged: (a.salvaged ?? 0) + (b.salvaged ?? 0) || undefined,
    movedTo: b.movedTo ?? a.movedTo, fell: b.fell ?? a.fell,
    equipped: [...(a.equipped ?? []), ...(b.equipped ?? [])],
    raids: [...a.raids, ...b.raids]
  };
}

/**
 * How the purse changed since the shade left, with `purse` what it holds now. `since` is whatever the
 * report's absences don't explain: hunting on with the report still open, or between two absences.
 */
export function obolChange(report: AwayReport, purse: number) {
  const net = purse - report.purseBefore;
  const raids = report.raids.reduce((sum, r) => sum + r.gold, 0);
  const hunt = report.gold, sales = report.soldFor, lost = report.lost;
  return { net, hunt, sales, raids, lost, since: net - (hunt + sales + raids - lost) };
}

const rarityRank: Record<Rarity, number> = { rare: 1, epic: 2, legendary: 3 };
const rank = (key: string) => { const r = rarityOf(key); return r ? rarityRank[r] : 0; };

/** Sorts the better find first: rarity, then value. */
export const byBestFind = (a: string, b: string) => rank(b) - rank(a) || value(b) - value(a);

/** The find to show off, keeping the first when two tie. */
export function mostValuableDrop(keys: string[]): string | undefined {
  return keys.filter(key => rank(key) || value(key) > 0).sort(byBestFind)[0];
}

export interface RivalRaids {
  bot: string;
  /** Obols won less obols lost across these raids. */
  gold: number;
  raids: RaidRecord[];
}

/** Raids grouped by rival, in the order each rival first appears. */
export function foldRaids(raids: RaidRecord[]): RivalRaids[] {
  const rivals = new Map<string, RivalRaids>();
  for (const raid of raids) {
    const rival = rivals.get(raid.bot) ?? { bot: raid.bot, gold: 0, raids: [] };
    rival.gold += raid.gold;
    rival.raids.push(raid);
    rivals.set(raid.bot, rival);
  }
  return [...rivals.values()];
}

export interface AwayLink {
  tab: 'shade' | 'quests' | 'hunt' | 'catacombs' | 'gloam';
  label: string;
}

/** Up to three things waiting for you, the most useful first. */
export function awayLinks(shade: Shade, now: number): AwayLink[] {
  const links: AwayLink[] = [];
  if (shade.unspent > 0) links.push({ tab: 'shade', label: `Spend ${shade.unspent} stat point${shade.unspent > 1 ? 's' : ''}` });
  const quest = nextQuest(shade);
  // A story step is turned in on its chapter card, which is on Hunt.
  if (quest?.ready) links.push({ tab: quest.at === 'quests' ? 'quests' : 'hunt', label: `${quest.title} is ready` });
  const hunt = nextHunt(shade);
  if (hunt?.kind === 'better') links.push({ tab: 'hunt', label: `${shade.hunt ? 'Better hunt' : 'Go hunting'}: ${hunt.enemy.name}` });
  if (energyFull(shade, now)) {
    if (shade.level >= DELVE_LEVEL && !shade.delve) links.push({ tab: 'catacombs', label: 'Energy is full: run the Catacombs' });
    else if (combatLevel(shade.stats) >= PROTECT_CL) links.push({ tab: 'gloam', label: 'Energy is full: raid in the Gloam' });
  }
  return links.slice(0, 3);
}
