import { apprenticeships, skillOpen, skillQuestId } from './skillUnlocks.ts';
// What is waiting for you that you have not looked at yet: the "!" marks on the tabs.

import { combatLevel } from './combat.ts';
import { errandReady, errands } from './errands.ts';
import { gatheringBlocked } from './gathering.ts';
import { forgeBlocked } from './trades.ts';
import { item } from './gear.ts';
import { readyStoryKey } from './story.ts';
import { PROTECT_CL } from './pk.ts';
import { questReady } from './quests.ts';
import { DELVE_LEVEL } from './catacombs.ts';
import { energyFull } from './energy.ts';
import type { Shade } from './shade.ts';

export interface Seen {
  /** How many of each piece of gear you had, worn or packed, when you last looked at the Pack. */
  items: Record<string, number>;
  /** The quest chapter whose finished state you have seen. */
  quest?: number;
  /** The ready story step (`chapter:step`) you have seen on Hunt. */
  story?: string;
  /** The start time of the Pack-blocked mining job you have seen. */
  cart?: number;
  /** The start time of the Pack-blocked fishing job you have seen. */
  creel?: number;
  /** The start time of the Pack-blocked forge order you have seen. */
  forge?: number;
  /** Side quests whose ready state you have seen. */
  errands?: string[];
  /** Set once you have visited the Gloam after it opened. */
  gloam?: boolean;
  /** You have seen the Catacombs with the Energy bar full. Cleared once it is not. */
  delve?: boolean;
}

/** Gear you own, worn or packed, so swapping equipment is never news. Scrap is left out. */
function owned(shade: Shade) {
  const counts: Record<string, number> = {};
  for (const [key, qty] of Object.entries(shade.pack)) {
    const gear = item(key);
    if (qty > 0 && gear && gear.kind !== 'scrap' && gear.kind !== 'supply') counts[key] = qty;
  }
  for (const key of Object.values(shade.equip)) if (key) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

const gloamOpen = (shade: Shade) => combatLevel(shade.stats) >= PROTECT_CL;
const delveFull = (shade: Shade, now: number) => shade.level >= DELVE_LEVEL && !shade.delve && energyFull(shade, now);
const questDone = (shade: Shade) => questReady(shade, shade.crossingChapter ?? 0);
const readyErrands = (shade: Shade) => [
  ...apprenticeships.filter(q => !skillOpen(shade, q.skill) && q.offered(shade) && q.ready(shade)).map(q => skillQuestId(q.skill)),
  ...errands.filter(e => errandReady(shade, e)).map(e => e.id)
];
const blockedMine = (shade: Shade) => gatheringBlocked(shade, 'mine') ? shade.mine : null;
const blockedForge = (shade: Shade) => forgeBlocked(shade) ? shade.forge![0] : null;
const blockedCreel = (shade: Shade) => gatheringBlocked(shade, 'creel') ? shade.creel : null;

/** Carry forward everything already present at the last tick of an older save. */
export function seenNow(shade: Shade): Seen {
  const seen: Seen = { items: owned(shade), gloam: gloamOpen(shade) };
  if (questDone(shade)) seen.quest = shade.crossingChapter ?? 0;
  if (shade.mine && blockedMine(shade)) seen.cart = shade.mine.started;
  if (shade.creel && blockedCreel(shade)) seen.creel = shade.creel.started;
  const anvil = blockedForge(shade);
  if (anvil) seen.forge = anvil.started;
  const ready = readyErrands(shade);
  if (ready.length) seen.errands = ready;
  return seen;
}

export function newItems(shade: Shade): string[] {
  const before = shade.seen?.items;
  return before ? Object.entries(owned(shade)).filter(([key, n]) => n > (before[key] ?? 0)).map(([key]) => key) : [];
}

/** Which tabs have something you have not seen. */
export function news(shade: Shade, now = shade.lastSeen) {
  const seen = shade.seen;
  const cart = blockedMine(shade), creel = blockedCreel(shade), anvil = blockedForge(shade);
  return {
    workshop: !!seen && ((!!cart && seen.cart !== cart.started) || (!!creel && seen.creel !== creel.started) || (!!anvil && seen.forge !== anvil.started)),
    quests: !!seen && readyErrands(shade).some(id => !seen.errands?.includes(id)),
    hunt: !!seen && ((questDone(shade) && seen.quest !== (shade.crossingChapter ?? 0)) || (!!readyStoryKey(shade) && seen.story !== readyStoryKey(shade))),
    pack: newItems(shade).length > 0,
    catacombs: !!seen && !seen.delve && delveFull(shade, now),
    gloam: !!seen && gloamOpen(shade) && !seen.gloam
  };
}

/** What `seen` becomes while this tab is open. Returns null when nothing changes. */
export function look(shade: Shade, tab: string): Seen | null {
  if (!shade.seen) return seenNow(shade);
  const have = owned(shade);
  const next: Seen = { ...shade.seen };
  // Away from the Pack, only forget what is gone, so getting it again counts as new.
  next.items = tab === 'pack' ? have : Object.fromEntries(Object.entries(shade.seen.items)
    .filter(([key]) => have[key]).map(([key, n]) => [key, Math.min(n, have[key]!)]));
  const cart = blockedMine(shade);
  if (!cart) delete next.cart;
  else if (tab === 'workshop') next.cart = cart.started;
  if (tab === 'hunt' && questDone(shade)) next.quest = shade.crossingChapter ?? 0;
  const story = readyStoryKey(shade);
  if (tab === 'hunt' && story) next.story = story;
  const creel = blockedCreel(shade);
  if (!creel) delete next.creel;
  else if (tab === 'workshop') next.creel = creel.started;
  const anvil = blockedForge(shade);
  if (!anvil) delete next.forge;
  else if (tab === 'workshop') next.forge = anvil.started;
  const ready = readyErrands(shade);
  // Like items: away from Quests, only forget what is no longer ready.
  const marked = tab === 'quests' ? ready : (shade.seen.errands ?? []).filter(id => ready.includes(id));
  if (marked.length || shade.seen.errands) next.errands = marked;
  if (tab === 'gloam' && gloamOpen(shade)) next.gloam = true;
  if (!energyFull(shade, shade.lastSeen)) delete next.delve;
  else if (tab === 'catacombs' && delveFull(shade, shade.lastSeen)) next.delve = true;
  return JSON.stringify(next) === JSON.stringify(shade.seen) ? null : next;
}
