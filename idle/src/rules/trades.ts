import { MAX_TIER, itemName } from './gear.ts';
import { addItem, fits, removeItem, type Shade } from './shade.ts';

export const MINING_INTERVAL = 6000;
export const CART_SIZE = 40;
export const METAL_COST = 4;
export const patterns = ['sword', 'mace', 'buckler', 'plate', 'reedwand', 'cinderstaff'] as const;
type Pattern = typeof patterns[number];

export const skillLevel = (xp = 0) => Math.min(MAX_TIER, 1 + Math.floor(Math.sqrt(xp / 40)));
export const nextSkillXp = (level: number) => 40 * level ** 2;

export function startMining(shade: Shade, tier: number, now: number) {
  if (!Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.miningXp)) return 'That seam is beyond your Mining skill.';
  if (shade.mine) return 'Collect your cart first.';
  shade.mine = { tier, started: now };
  return null;
}

export function cartYield(shade: Shade, now: number) {
  return shade.mine ? Math.min(CART_SIZE, Math.max(0, Math.floor((now - shade.mine.started) / MINING_INTERVAL))) : 0;
}

export function collectCart(shade: Shade, now: number) {
  const qty = cartYield(shade, now);
  if (!shade.mine || !qty) return 'Your cart is still empty.';
  const { tier } = shade.mine;
  const key = `scrap.${tier}`;
  if (!fits(shade.pack, key, qty)) return 'Make room in your pack before collecting.';
  addItem(shade.pack, key, qty);
  shade.miningXp = (shade.miningXp ?? 0) + 5 * tier * qty;
  shade.mine = null;
  return null;
}

export function smith(shade: Shade, tier: number, pattern: Pattern) {
  if (!patterns.includes(pattern) || !Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.smithingXp)) return 'That recipe is beyond your Smithing skill.';
  const material = `scrap.${tier}`, gear = `${pattern}@${tier}`;
  const pack = { ...shade.pack };
  if (!removeItem(pack, material, METAL_COST)) return `Needs ${METAL_COST} × ${itemName(material)}.`;
  if (!fits(pack, gear)) return 'Make room in your pack before smithing.';
  addItem(pack, gear);
  shade.pack = pack;
  shade.smithingXp = (shade.smithingXp ?? 0) + 20 * tier;
  return null;
}
