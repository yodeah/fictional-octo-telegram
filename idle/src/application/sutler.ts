// What the Sutler screen asks of the session.

import { buy } from '../rules/shop.ts';
import type { Action } from './session.ts';

/** Buys one `key` from the local sutler. A success answers with the key delivered to the Pack. */
export const purchase = (key: string): Action<string> => (draft, now) => {
  const error = buy(draft, key, now);
  return error === null ? { ok: true, value: key } : { ok: false, error };
};
