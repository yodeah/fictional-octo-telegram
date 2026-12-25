// What the Sutler screen and its item pages ask of the session.

import { buyGem } from '../rules/exchange.ts';
import type { GemId } from '../rules/gear.ts';
import { buy, buyLantern, drinkLethe } from '../rules/shop.ts';
import { outcome, type Action } from './session.ts';

/** Buys one `key` from the local sutler. A success answers with the key delivered to the Pack. */
export const purchase = (key: string): Action<string> => (draft, now) => {
  const error = buy(draft, key, now);
  return error === null ? { ok: true, value: key } : { ok: false, error };
};

export const gemPurchase = (gem: GemId): Action<null> => (draft, now) => outcome(buyGem(draft, gem, now));

export const lanternPurchase: Action<null> = draft => outcome(buyLantern(draft));

export const letheDraught: Action<null> = draft => outcome(drinkLethe(draft));
