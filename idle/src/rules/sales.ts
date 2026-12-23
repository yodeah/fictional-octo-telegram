// Selling from the Pack: what one tap sells, and taking a sale back.

import { socketed, item } from './gear.ts';
import { addItem, fits, isLocked, type Shade } from './shade.ts';
import { sell } from './shop.ts';
import { rarityOf } from './uniques.ts';

/** What a sale took and paid, so it can be undone. */
export interface Sale { items: Record<string, number>; gold: number }

/** How many copies "Sell spares" would sell: all but one of a plain item, never a rare, worked or locked one. */
export function spareCopies(shade: Shade, key: string): number {
  const it = item(key);
  if (!it || isLocked(shade, key) || socketed(key) || rarityOf(key)) return 0;
  if (it.kind === 'weapon' && (it.plus || it.enchant)) return 0;
  return Math.max(0, (shade.pack[key] ?? 0) - 1);
}

/** Sells the asked count of each item. What is locked or worth nothing stays in the Pack. */
export function sellLots(shade: Shade, lots: Record<string, number>): Sale {
  const sale: Sale = { items: {}, gold: 0 };
  for (const [key, qty] of Object.entries(lots)) {
    const held = shade.pack[key] ?? 0;
    const gold = sell(shade, key, qty);
    if (!gold) continue;
    sale.items[key] = held - (shade.pack[key] ?? 0);
    sale.gold += gold;
  }
  return sale;
}

/** Puts the items back and takes the obols, or says why not and changes nothing. */
export function undoSale(shade: Shade, sale: Sale): string | null {
  if (shade.purse < sale.gold) return 'Can’t undo: you have already spent some of those obols.';
  const pack = { ...shade.pack };
  for (const [key, n] of Object.entries(sale.items)) {
    if (!fits(pack, key, n)) return 'Can’t undo: your Pack is full.';
    addItem(pack, key, n);
  }
  shade.pack = pack;
  shade.purse -= sale.gold;
  return null;
}
