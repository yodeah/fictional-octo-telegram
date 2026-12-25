// What the Pack and its item pages ask of the session.

import { autoEquip } from '../rules/farm.ts';
import { sellLots, undoSale, type Sale } from '../rules/sales.ts';
import { salvageSpares } from '../rules/salvage.ts';
import { equip, setLock, swapWeapons, unequip, type EquipSlot } from '../rules/shade.ts';
import { done, outcome, type Action } from './session.ts';

export const wear = (key: string, as?: 'reserve'): Action<null> => draft => outcome(equip(draft, key, as));

/** With `key`, only that item comes off: a drag may end after the slot has changed. */
export const takeOff = (slot: EquipSlot, key?: string): Action<null> => draft =>
  key === undefined || draft.equip[slot] === key ? outcome(unequip(draft, slot)) : done;

export const swapHands: Action<null> = draft => outcome(swapWeapons(draft));

export const lockChoice = (key: string, on: boolean): Action<null> => draft => {
  setLock(draft, key, on);
  return done;
};

export const salvageChoice = (on: boolean): Action<null> => draft => {
  draft.salvage = on;
  return done;
};

/** The auto-equip box. Answers with what was put on by ticking it. */
export const autoEquipChoice = (on: boolean): Action<string[]> => (draft, now) => {
  draft.autoEquip = on;
  return { ok: true, value: on ? autoEquip(draft, now) : [] };
};

/** Answers with how many spares became scrap. */
export const salvageAll: Action<number> = draft => ({ ok: true, value: salvageSpares(draft) });

export const sellItems = (lots: Record<string, number>): Action<Sale> => draft => {
  const sale = sellLots(draft, lots);
  return sale.gold ? { ok: true, value: sale } : { ok: false, error: 'Nothing was sold.' };
};

export const takeBack = (sale: Sale): Action<null> => draft => outcome(undoSale(draft, sale));
