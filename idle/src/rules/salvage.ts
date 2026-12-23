// Spare loot turned into scrap. One of each item is always kept, and so is anything better in metal
// than what is worn in its slot.

import { item, slotOf } from './gear.ts';
import { addItem, isLocked, removeItem, slotsUsed, takeForged, trimForged, PACK_SLOTS, type Shade } from './shade.ts';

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
    // A new kind of scrap needs a slot of its own, which a spare's stack doesn't free.
    const scrap = scrapOf(key);
    if (!shade.pack[scrap] && slotsUsed(shade.pack) >= PACK_SLOTS) continue;
    takeForged(shade, key, n);
    removeItem(shade.pack, key, n);
    trimForged(shade, key);
    addItem(shade.pack, scrap, n);
    done += n;
  }
  return done;
}
