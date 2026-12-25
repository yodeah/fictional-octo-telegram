// Local sutlers sell gear, buy at 40%, and offer the Draught of Lethe.

import { armors, helms, salePrice, shields, value, weapons } from './gear.ts';
import { zones, type LocationId } from './enemies.ts';
import { locationOf } from './locations.ts';
import { addItem, forgedInPack, isLocked, fits, refundTraining, removeItem, takeForged, type Shade, type ShopState } from './shade.ts';
import { forgedPrice } from './trades.ts';

export const STOCK = 5;
const DAY = 86400000;
const HOUR = 3600000;
const gearTypes = [
  ...Object.keys(weapons).filter(k => !weapons[k]!.champion && !weapons[k]!.base),
  ...Object.keys(shields),
  ...Object.keys(armors),
  ...Object.keys(helms).filter(k => !helms[k]!.unique)
];

function localGear(tier: number, featured: string[]) {
  return [...featured, ...gearTypes.filter(type => !featured.includes(type))].map(type => `${type}@${tier}`);
}

export const sutlers = {
  temple: { name: 'Eudora of the Steps', specialty: 'Bronze blades, shields and gear for the newly dead.', reset: 0,
    items: localGear(1, ['sword', 'rapier', 'buckler', 'round', 'scutum', 'kite']) },
  forge: { name: 'The Iron Widow', specialty: 'Iron arms and armor, with bronze hammers and other heavy weapons.', reset: 8 * HOUR,
    items: [...localGear(2, ['hammer', 'maul', 'greatsword', 'heavycrossbow']), 'hammer@1', 'maul@1', 'greatsword@1'] },
  garden: { name: 'Ione the Gravekeeper', specialty: 'Grave-steel gear, staves, codices and charms.', reset: 16 * HOUR,
    items: [...localGear(3, ['staff', 'reedwand', 'cinderstaff', 'codex']), 'staff@2', 'codex@2',
      ...['a', 's', 'd', 'r', 'm'].map(stat => `charm.${stat}2`)] }
} satisfies Record<LocationId, { name: string; specialty: string; reset: number; items: string[] }>;

export const utcDay = (now: number) => Math.floor(now / DAY);
const sutlerDay = (now: number, id: LocationId) => utcDay(now - sutlers[id].reset);
export const untilReset = (now: number, id: LocationId) => (sutlerDay(now, id) + 1) * DAY + sutlers[id].reset - now;

const emptyStock: Record<string, number> = {};
export const stockFor = (shade: Shade, id = locationOf(shade)) =>
  (id === 'temple' ? shade.shop : shade.otherShops?.[id])?.stock ?? emptyStock;

export function restock(shade: Shade, now: number) {
  // Before the descent, all three metals shared the Temple clock and stock record.
  const legacyStock = !shade.otherShops && shade.shop.day === utcDay(now) ? shade.shop.stock : null;
  shade.otherShops ??= {};
  for (const { id } of zones) {
    const day = sutlerDay(now, id);
    const saved = id === 'temple' ? shade.shop : shade.otherShops[id];
    const state: ShopState = saved?.day === day ? saved : { day, stock: {} };
    for (const key of sutlers[id].items) {
      // Only move the old higher-metal purchases. Overlapping items start independently.
      const legacy = id === 'forge' ? key.endsWith('@2') : id === 'garden' && key.endsWith('@3');
      state.stock[key] ??= (legacy ? legacyStock?.[key] : undefined) ?? STOCK;
    }
    if (id === 'temple') shade.shop = state;
    else shade.otherShops[id] = state;
  }
}

export function buy(shade: Shade, key: string, now: number): string | null {
  const id = locationOf(shade);
  if (!sutlers[id].items.includes(key)) return 'This sutler does not sell that.';
  restock(shade, now);
  const stock = stockFor(shade, id);
  if (!(stock[key]! > 0)) return 'Sold out until the reset.';
  const price = value(key);
  if (shade.purse < price) return `You need ${price} obols.`;
  if (!fits(shade.pack, key)) return 'Your pack is full.';
  shade.purse -= price;
  stock[key]!--;
  addItem(shade.pack, key);
  return null;
}

/** What `qty` copies from the Pack would sell for. Forged ones go first and pay little. */
export function packPrice(shade: Shade, key: string, qty: number): number {
  const forged = Math.min(qty, forgedInPack(shade, key));
  return forged * forgedPrice(key) + salePrice(key, qty - forged);
}

/** Sells up to `qty` from the Pack and returns the obols. A locked item or a sale worth nothing stays. */
export function sell(shade: Shade, key: string, qty = 1): number {
  if (isLocked(shade, key)) return 0;
  const n = Math.min(qty, shade.pack[key] ?? 0);
  const gold = n > 0 ? packPrice(shade, key, n) : 0;
  if (gold <= 0) return 0;
  takeForged(shade, key, n);
  removeItem(shade.pack, key, n);
  shade.purse += gold;
  return gold;
}

export const LANTERN_PRICE = 25000;
export const LANTERN_LEVEL = 15;
/** The Ferryman's Lantern: a one-time purchase that lets hunts run 48 h while you are away. */
export function buyLantern(shade: Shade): string | null {
  if (shade.lantern) return 'You already carry the Lantern.';
  if (shade.level < LANTERN_LEVEL) return `The Ferryman sells the Lantern from level ${LANTERN_LEVEL}.`;
  if (shade.purse < LANTERN_PRICE) return `You need ${LANTERN_PRICE} obols.`;
  shade.purse -= LANTERN_PRICE;
  shade.lantern = true;
  return null;
}

export const lethePrice = (level: number) => 10 * level * level;

export function drinkLethe(shade: Shade): string | null {
  const price = lethePrice(shade.level);
  if (shade.purse < price) return `You need ${price} obols.`;
  shade.purse -= price;
  refundTraining(shade);
  return null;
}

