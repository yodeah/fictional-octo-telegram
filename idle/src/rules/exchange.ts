// The Grand Exchange: where the dead trade gems, which no sutler sells, and the Workshop's gem
// setting. Stock and prices come from the UTC day, so a reload never rerolls them.

import { gemIds, gems, item, itemName, withGem, type GemId } from './gear.ts';
import { hash } from './rng.ts';
import { addItem, carryLock, fits, note, removeItem, type Shade } from './shade.ts';

export const EXCHANGE_LEVEL = 10;
const DAY = 24 * 3600000;
/** Base price and the most a day can stock. Gems never come cheap: a 3-socket weapon takes a purse. */
export const GEM_MARKET: Record<GemId, { price: number; stock: number }> = {
  r: { price: 4000, stock: 3 }, s: { price: 4000, stock: 3 }, o: { price: 7000, stock: 2 }
};

export const exchangeOpen = (shade: Shade) => shade.level >= EXCHANGE_LEVEL;
export const exchangeDay = (now: number) => Math.floor(now / DAY);
export const untilExchange = (now: number) => (exchangeDay(now) + 1) * DAY - now;

export interface Listing { gem: GemId; price: number; left: number }

/** Today's offers: price within −15% to +25% of the base, and 0 to the day's stock for sale. */
export function listings(shade: Shade, now: number): Listing[] {
  const day = exchangeDay(now), ex = shade.exchange?.day === day ? shade.exchange : { day, bought: {} };
  return gemIds.map(gem => {
    const roll = (n: string) => (hash(`exchange:${day}:${gem}:${n}`) >>> 0) / 4294967296;
    const price = Math.round(GEM_MARKET[gem].price * (.85 + .4 * roll('price')) / 10) * 10;
    const stock = Math.floor(roll('stock') * (GEM_MARKET[gem].stock + 1));
    return { gem, price, left: Math.max(0, stock - (ex.bought[gem] ?? 0)) };
  });
}

export function buyGem(shade: Shade, gem: GemId, now: number): string | null {
  if (!exchangeOpen(shade)) return `The Grand Exchange opens at level ${EXCHANGE_LEVEL}.`;
  const offer = listings(shade, now).find(l => l.gem === gem);
  if (!offer || offer.left <= 0) return 'Sold out for today.';
  if (shade.purse < offer.price) return `Needs ${offer.price} obols.`;
  const key = `gem.${gem}`;
  if (!fits(shade.pack, key)) return 'Make room in your pack first.';
  if (shade.exchange?.day !== exchangeDay(now)) shade.exchange = { day: exchangeDay(now), bought: {} };
  shade.exchange.bought[gem] = (shade.exchange.bought[gem] ?? 0) + 1;
  shade.purse -= offer.price;
  addItem(shade.pack, key);
  note(shade, now, 'info', `Bought a ${gems[gem].name} gem at the Grand Exchange for ${offer.price} obols.`);
  return null;
}

/** Sets a gem in the first open socket of a weapon from the Pack, the weapon hand or the secondary. Permanent. */
export function socketGem(shade: Shade, weaponKey: string, gem: GemId, now: number): string | { result: string } {
  const it = item(weaponKey);
  if (!it || it.kind !== 'weapon' || !it.sockets) return 'That weapon has no sockets.';
  const result = withGem(weaponKey, gem);
  if (!result) return 'Every socket is already set.';
  const slot = shade.equip.weapon === weaponKey ? 'weapon' : shade.equip.reserve === weaponKey ? 'reserve' : null;
  if (!slot && !((shade.pack[weaponKey] ?? 0) > 0)) return 'That weapon is not in your Pack.';
  if (!((shade.pack[`gem.${gem}`] ?? 0) > 0)) return `You have no ${gems[gem].name} gem.`;
  const pack = { ...shade.pack };
  removeItem(pack, `gem.${gem}`);
  if (!slot) { removeItem(pack, weaponKey); addItem(pack, result); }
  else shade.equip[slot] = result;
  shade.pack = pack;
  carryLock(shade, weaponKey, result);
  note(shade, now, 'rare', `Set a ${gems[gem].name} in ${itemName(result)}.`);
  return { result };
}
