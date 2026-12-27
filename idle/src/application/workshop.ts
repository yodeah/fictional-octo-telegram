// What the Workshop's stations and the ration picker ask of the session.

import { enchant } from '../rules/enchant.ts';
import { socketGem } from '../rules/exchange.ts';
import { stopGathering } from '../rules/gathering.ts';
import type { EnchantId, GemId } from '../rules/gear.ts';
import { craftMasterwork } from '../rules/masterworks.ts';
import type { ForgeOrder } from '../rules/shade.ts';
import { cook, setRations, startFishing } from '../rules/supplies.ts';
import { cancelForge, queueForge, reinforce, startMining, swapForge } from '../rules/trades.ts';
import { outcome, type Action } from './session.ts';

export const stopJob = (job: Parameters<typeof stopGathering>[1]): Action<null> => draft => outcome(stopGathering(draft, job));

export const mineOre = (tier: number): Action<null> => (draft, now) => outcome(startMining(draft, tier, now));

export const fishFor = (tier: number): Action<null> => (draft, now) => outcome(startFishing(draft, tier, now));

export const forgeOrder = (tier: number, pattern: string, qty: number): Action<null> => (draft, now) =>
  outcome(queueForge(draft, tier, pattern, qty, now));

/** Takes back the order that was picked: the queue may have moved on while the player was asked to confirm. */
export const cancelOrder = ({ started, type, tier }: Pick<ForgeOrder, 'started' | 'type' | 'tier'>): Action<null> => (draft, now) => {
  const index = (draft.forge ?? []).findIndex(o => o.started === started && o.type === type && o.tier === tier);
  return index < 0 ? { ok: false, error: 'That order is no longer in the queue.' } : outcome(cancelForge(draft, index, now));
};

export const swapOrders: Action<null> = (draft, now) => outcome(swapForge(draft, now));

/** Folds metal into the weapon `key`, which would become `result`. Answers whether it survived. */
export const temper = (key: string, result: string): Action<boolean> => (draft, now) => {
  const slot = draft.equip.weapon === key ? 'weapon' : draft.equip.reserve === key ? 'reserve' : null;
  const before = draft.pack[result] ?? 0;
  const error = reinforce(draft, key, now);
  if (error !== null) return { ok: false, error };
  return { ok: true, value: slot ? draft.equip[slot] === result : (draft.pack[result] ?? 0) > before };
};

export const masterwork = (key: string): Action<null> => (draft, now) => outcome(craftMasterwork(draft, key, now));

/** Sets a gem for good. Answers with the weapon's new key. */
export const setGem = (weapon: string, gem: GemId): Action<string> => (draft, now) => {
  const set = socketGem(draft, weapon, gem, now);
  return typeof set === 'string' ? { ok: false, error: set } : { ok: true, value: set.result };
};

export const bindEnchant = (weapon: string, id: EnchantId): Action<null> => (draft, now) =>
  outcome(enchant(draft, weapon, id, now));

/** Cooks every fish of `tier`. Answers with how many came out whole and how many burned. */
export const cookCatch = (tier: number): Action<{ made: number; burned: number }> => (draft, now) => {
  const count = draft.pack[`fish.${tier}`] ?? 0;
  const before = draft.pack[`food.${tier}`] ?? 0;
  const error = cook(draft, tier, now);
  if (error !== null) return { ok: false, error };
  const made = (draft.pack[`food.${tier}`] ?? 0) - before;
  return { ok: true, value: { made, burned: count - made } };
};

export const rationChoice = (tier: number | null): Action<null> => draft => outcome(setRations(draft, tier));
