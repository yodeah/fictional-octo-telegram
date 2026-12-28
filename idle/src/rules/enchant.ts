// Enchanting: Magic bound into a weapon, opened late by the Lantern Rite quest. An enchantment is a
// suffix on the weapon's key (rules/gear.ts) and a weapon holds one at a time.

import { enchants, item, itemName, withEnchant, type EnchantId } from './gear.ts';
import { addForged, addItem, carryLock, holds, note, removeItem, reworkForged, type Shade } from './shade.ts';

export const ENCHANT_QUEST = 'rite';
export const ENCHANT_MAGIC = 30;
export const ENCHANT_MIN_TIER = 3;

export const enchantingOpen = (shade: Shade) => !!shade.quests?.includes(ENCHANT_QUEST);

export interface EnchantPlan { essence: number; scrap: number; material: string; obols: number; result: string }

/** What enchanting a weapon would take, or why it can't be done. */
export function enchantPlan(shade: Shade, key: string, id: EnchantId): EnchantPlan | string {
  if (!enchantingOpen(shade)) return 'Complete the Lantern Rite to learn enchanting.';
  if (shade.stats.m < ENCHANT_MAGIC) return `Needs Magic ${ENCHANT_MAGIC}.`;
  const it = item(key);
  if (!it || it.kind !== 'weapon') return 'Only weapons can be enchanted.';
  if (it.def.champion) return 'Champion steel will not take an enchantment.';
  if (it.tier < ENCHANT_MIN_TIER) return 'Metal below Grave-steel cannot hold an enchantment.';
  if (it.enchant === id) return `It already carries ${enchants[id].name}.`;
  return { essence: it.tier + 2, scrap: 3, material: `scrap.${it.tier}`, obols: 100 * it.tier ** 2, result: withEnchant(key, id) };
}

export function enchant(shade: Shade, key: string, id: EnchantId, now: number): string | null {
  const plan = enchantPlan(shade, key, id);
  if (typeof plan === 'string') return plan;
  const slot = shade.equip.weapon === key ? 'weapon' : shade.equip.reserve === key ? 'reserve' : null;
  if (!slot && !((shade.pack[key] ?? 0) > 0)) return 'That weapon is not in your Pack.';
  if ((shade.pack.essence ?? 0) < plan.essence) return `Needs ${plan.essence} soul essence.`;
  if ((shade.pack[plan.material] ?? 0) < plan.scrap) return `Needs ${plan.scrap} × ${itemName(plan.material)}.`;
  if (shade.purse < plan.obols) return `Needs ${plan.obols} obols.`;
  const pack = { ...shade.pack };
  removeItem(pack, 'essence', plan.essence);
  removeItem(pack, plan.material, plan.scrap);
  if (!slot) {
    removeItem(pack, key);
    addItem(pack, plan.result);
    if (!holds(shade.pack, pack)) return 'Your pack is full.';
  }
  const forged = reworkForged(shade, key, !!slot);
  if (slot) shade.equip[slot] = plan.result;
  shade.pack = pack;
  if (forged) addForged(shade, plan.result);
  carryLock(shade, key, plan.result);
  shade.purse -= plan.obols;
  note(shade, now, 'rare', `Enchanted ${itemName(plan.result)}.`);
  return null;
}
