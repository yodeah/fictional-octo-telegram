// Spare loot turned into scrap. One of each item is always kept, and so is anything better in metal
// than what is worn in its slot.

import { item, slotOf } from './gear.ts';
import { addItem, holds, isLocked, removeItem, takeForged, trimForged, type Shade } from './shade.ts';

/** Whether a further copy of this item may be salvaged. */
export function salvageable(shade: Shade, key: string): boolean {
  const it = item(key);
  if (!it || (it.kind !== 'weapon' && it.kind !== 'shield' && it.kind !== 'armor' && it.kind !== 'head')) return false;
  if (isLocked(shade, key)) return false;
  if (it.kind === 'weapon' && (it.plus || it.enchant || it.sockets || it.def.champion || it.def.base)) return false;
  if (it.kind === 'head' && it.def.unique) return false;
  const slot = slotOf(key)!;
  const worn = shade.equip[slot] ? item(shade.equip[slot]!) : null;
  return !!worn && 'tier' in worn && it.tier <= worn.tier;
}

export const scrapOf = (key: string) => `scrap.${(item(key) as { tier: number }).tier}`;

/** The spare copies in the Pack, by item. */
export function spares(shade: Shade): Record<string, number> {
  return Object.fromEntries(Object.entries(shade.pack)
    .filter(([key, n]) => n > 1 && salvageable(shade, key)).map(([key, n]) => [key, n - 1]));
}

/** Salvages every spare there is room for. Returns how many. */
export function salvageSpares(shade: Shade): number {
  let done = 0;
  for (const [key, n] of Object.entries(spares(shade))) {
    // A new kind of scrap, or a full stack of it, needs a slot that a spare's stack doesn't free.
    const after = { ...shade.pack };
    removeItem(after, key, n);
    addItem(after, scrapOf(key), n);
    if (!holds(shade.pack, after)) continue;
    takeForged(shade, key, n);
    shade.pack = after;
    trimForged(shade, key);
    done += n;
  }
  return done;
}
