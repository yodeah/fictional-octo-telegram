// The one way the screens sell (ask before a rare piece goes, then offer Undo), and the Sutler's Buy.

import { purchase } from '../application/sutler.ts';
import { itemName } from '../rules/gear.ts';
import { sellLots, undoSale, type Sale } from '../rules/sales.ts';
import { packPrice } from '../rules/shop.ts';
import type { Shade } from '../rules/shade.ts';
import { rarityNames, rarityOf, uniqueOf } from '../rules/uniques.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';

export interface ToastAction { label: string; run: () => void }
export type Say = (message: string | null, action?: ToastAction) => void;

function question(shade: Shade, key: string, qty: number): string {
  const rarity = rarityOf(key)!;
  const article = rarity === 'epic' ? 'an' : 'a';
  const what = `${qty > 1 ? `${qty} × ` : ''}${itemName(key)}`;
  return `Sell ${what}, ${article} ${rarityNames[rarity]} ${uniqueOf(key) ? 'unique' : 'item'}, for ${fmt(packPrice(shade, key, qty))} obols?`;
}

function summary({ items, gold }: Sale): string {
  const sold = Object.entries(items);
  const [key, qty] = sold[0];
  const what = sold.length > 1 ? `${fmt(sold.reduce((sum, [, n]) => sum + n, 0))} items`
    : `${qty > 1 ? `${fmt(qty)} × ` : ''}${itemName(key)}`;
  return `Sold ${what} for ${fmt(gold)} obols`;
}

/** Sells these counts of Pack items. */
export function trade(game: Game, say: Say, lots: Record<string, number>) {
  for (const [key, qty] of Object.entries(lots)) if (rarityOf(key) && !confirm(question(game.shade, key, qty))) return;
  let sale: Sale = { items: {}, gold: 0 };
  const error = game.act(s => {
    sale = sellLots(s, lots);
    return sale.gold ? null : 'Nothing was sold.';
  });
  if (error) return say(error);
  say(summary(sale), { label: 'Undo', run: () => say(game.act(s => undoSale(s, sale)) ?? 'Sale undone.') });
}

/** Buys one from the local sutler and says how it went. */
export function buyFromSutler(game: Game, say: Say, key: string) {
  const bought = game.execute(purchase(key));
  say(bought.ok ? `Bought ${itemName(bought.value)}. Equip it from your Pack.` : bought.error);
}
