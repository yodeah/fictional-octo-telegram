import { skillOpen } from './skillUnlocks.ts';
import { item, itemName, MAX_PLUS, MAX_TIER, withPlus } from './gear.ts';
import { learnedPatterns } from './errands.ts';
import { Rng } from './rng.ts';
import { addItem, fits, note, removeItem, type Shade } from './shade.ts';

export const MINING_INTERVAL = 6000;
export const CART_SIZE = 40;
export const METAL_COST = 4;
export const patterns = ['sword', 'mace', 'axe', 'spear', 'bow', 'buckler', 'plate', 'reedwand', 'cinderstaff', 'rapier', 'longbow', 'heavycrossbow', 'kite', 'codex'];

/** What the anvil can make at a metal tier, with each recipe's scrap cost. Quest weapons cost double. */
export function recipes(shade: Shade, tier: number): { type: string; cost: number }[] {
  return [
    ...patterns.map(type => ({ type, cost: METAL_COST })),
    ...learnedPatterns(shade).filter(p => tier >= p.minTier).map(p => ({ type: p.type, cost: 2 * METAL_COST }))
  ];
}

export const skillLevel = (xp = 0) => Math.min(MAX_TIER, 1 + Math.floor(Math.sqrt(xp / 40)));
export const nextSkillXp = (level: number) => 40 * level ** 2;

export function startMining(shade: Shade, tier: number, now: number) {
  if (!skillOpen(shade, 'mining')) return 'Complete Sound the landing to unlock Mining.';
  if (!Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.miningXp)) return 'That seam is beyond your Mining skill.';
  if (shade.mine) return 'Collect your cart first.';
  shade.mine = { tier, started: now };
  return null;
}

export function cartYield(shade: Shade, now: number) {
  return shade.mine ? Math.min(CART_SIZE, Math.max(0, Math.floor((now - shade.mine.started) / MINING_INTERVAL)) + (shade.mine.struck ?? 0)) : 0;
}

/** Shortest time between two pick swings. */
export const SWING_GAP = 700;

/** A pick swing at the seam: a clean strike (in the bright band) loads 2 scrap, a glancing one 1. */
export function swingPick(shade: Shade, clean: boolean, now: number) {
  const mine = shade.mine;
  if (!mine) return 'Choose a seam first.';
  if (cartYield(shade, now) >= CART_SIZE) return 'The cart is full. Collect it.';
  if (mine.swung !== undefined && now - mine.swung < SWING_GAP) return 'Steady. Lift the pick again.';
  mine.struck = (mine.struck ?? 0) + Math.min(clean ? 2 : 1, CART_SIZE - cartYield(shade, now));
  mine.swung = now;
  return null;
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

export function smith(shade: Shade, tier: number, pattern: string) {
  if (!skillOpen(shade, 'smithing')) return 'Complete The Anvil’s Due to unlock Smithing.';
  const recipe = recipes(shade, tier).find(r => r.type === pattern);
  if (!recipe || !Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.smithingXp)) return 'That recipe is beyond your Smithing skill.';
  const material = `scrap.${tier}`, gear = `${pattern}@${tier}`;
  const pack = { ...shade.pack };
  if (!removeItem(pack, material, recipe.cost)) return `Needs ${recipe.cost} × ${itemName(material)}.`;
  if (!fits(pack, gear)) return 'Make room in your pack before smithing.';
  addItem(pack, gear);
  shade.pack = pack;
  shade.smithingXp = (shade.smithingXp ?? 0) + 20 * tier;
  return null;
}

/** Scrap of the weapon's own metal needed to reach a reinforcement level. */
export const reinforceCost = (target: number) => 2 * target;

/** Chance the blade shatters when reinforced one level past your Smithing rank. */
export const breakChance = (target: number) => .1 + .02 * target;

/** What reinforcing a weapon would take, or why it can't be done. */
export function reinforcePlan(shade: Shade, key: string) {
  if (!skillOpen(shade, 'smithing')) return 'Complete The Anvil’s Due to unlock Smithing.';
  const it = item(key);
  if (!it || it.kind !== 'weapon') return 'Only weapons can be reinforced.';
  const target = it.plus + 1, rank = skillLevel(shade.smithingXp);
  if (target > MAX_PLUS) return `${itemName(key)} is already at its limit.`;
  if (target > rank + 1) return `Reaching +${target} needs Smithing ${target - 1}.`;
  return { target, cost: reinforceCost(target), material: `scrap.${it.tier}`, risky: target > rank, result: withPlus(key, target), tier: it.tier };
}

/** Reinforces a weapon from the Pack, the weapon hand or the secondary. Past your rank the blade can break and is lost. */
export function reinforce(shade: Shade, key: string, now: number) {
  const plan = reinforcePlan(shade, key);
  if (typeof plan === 'string') return plan;
  const equipped = shade.equip.weapon === key ? 'weapon' : shade.equip.reserve === key ? 'reserve' : null;
  if (!equipped && !(shade.pack[key] > 0)) return 'That weapon is not in your Pack.';
  if ((shade.pack[plan.material] ?? 0) < plan.cost) return `Needs ${plan.cost} × ${itemName(plan.material)}.`;
  const rng = new Rng(shade.rng);
  const broke = plan.risky && rng.chance(breakChance(plan.target));
  shade.rng = rng.state;
  removeItem(shade.pack, plan.material, plan.cost);
  if (!equipped) removeItem(shade.pack, key);
  const xp = 20 * plan.tier * plan.target;
  if (broke) {
    if (equipped) shade.equip[equipped] = null;
    shade.smithingXp = (shade.smithingXp ?? 0) + Math.round(xp / 2);
    note(shade, now, 'info', `${itemName(key)} shattered on the anvil.`);
    return null;
  }
  if (equipped) shade.equip[equipped] = plan.result;
  else addItem(shade.pack, plan.result);
  shade.smithingXp = (shade.smithingXp ?? 0) + xp;
  note(shade, now, plan.risky ? 'rare' : 'info', `Reinforced ${itemName(plan.result)}.`);
  return null;
}
