// What is waiting for you that you have not looked at yet: the "!" marks on the tabs.

import { combatLevel } from './combat.ts';
import { item } from './gear.ts';
import { PROTECT_CL } from './pk.ts';
import { questReady } from './quests.ts';
import type { Shade } from './shade.ts';
import { CART_SIZE, cartYield } from './trades.ts';

export interface Seen {
  /** How many of each piece of gear you had, worn or packed, when you last looked at the Pack. */
  items: Record<string, number>;
  /** The quest chapter whose finished state you have seen. */
  quest?: number;
  /** The start time of the full cart you have seen. */
  cart?: number;
  /** Set once you have visited the Gloam after it opened. */
  gloam?: boolean;
}

/** Gear you own, worn or packed, so swapping equipment is never news. Scrap is left out. */
function owned(shade: Shade) {
  const counts: Record<string, number> = {};
  for (const [key, qty] of Object.entries(shade.pack)) {
    const gear = item(key);
    if (qty > 0 && gear && gear.kind !== 'scrap') counts[key] = qty;
  }
  for (const key of Object.values(shade.equip)) if (key) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

const gloamOpen = (shade: Shade) => combatLevel(shade.stats) >= PROTECT_CL;
const questDone = (shade: Shade) => questReady(shade, shade.crossingChapter ?? 0);

/** Carry forward everything already present at the last tick of an older save. */
export function seenNow(shade: Shade): Seen {
  const seen: Seen = { items: owned(shade), gloam: gloamOpen(shade) };
  if (questDone(shade)) seen.quest = shade.crossingChapter ?? 0;
  if (shade.mine && cartYield(shade, shade.lastSeen) >= CART_SIZE) seen.cart = shade.mine.started;
  return seen;
}

export function newItems(shade: Shade): string[] {
  const before = shade.seen?.items;
  return before ? Object.entries(owned(shade)).filter(([key, n]) => n > (before[key] ?? 0)).map(([key]) => key) : [];
}

const fullCart = (shade: Shade, now: number) => cartYield(shade, now) >= CART_SIZE ? shade.mine : null;

/** Which tabs have something you have not seen. */
export function news(shade: Shade, now: number) {
  const seen = shade.seen;
  const cart = fullCart(shade, now);
  return {
    hunt: !!seen && questDone(shade) && seen.quest !== (shade.crossingChapter ?? 0),
    pack: newItems(shade).length > 0 || (!!seen && !!cart && seen.cart !== cart.started),
    gloam: !!seen && gloamOpen(shade) && !seen.gloam
  };
}

/** What `seen` becomes while this tab is open. Returns null when nothing changes. */
export function look(shade: Shade, tab: string, now: number): Seen | null {
  if (!shade.seen) return seenNow(shade);
  const have = owned(shade);
  const next: Seen = { ...shade.seen };
  // Away from the Pack, only forget what is gone, so getting it again counts as new.
  next.items = tab === 'pack' ? have : Object.fromEntries(Object.entries(shade.seen.items)
    .filter(([key]) => have[key]).map(([key, n]) => [key, Math.min(n, have[key])]));
  const cart = fullCart(shade, now);
  if (tab === 'pack' && cart) next.cart = cart.started;
  if (tab === 'hunt' && questDone(shade)) next.quest = shade.crossingChapter ?? 0;
  if (tab === 'gloam' && gloamOpen(shade)) next.gloam = true;
  return JSON.stringify(next) === JSON.stringify(shade.seen) ? null : next;
}
