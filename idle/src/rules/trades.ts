import { skillLevel } from './skillRanks.ts';
export { skillLevel, nextSkillXp } from './skillRanks.ts';
import { skillOpen } from './skillUnlocks.ts';
import { item, itemName, MAX_PLUS, reinforceCost, reinforceScrap, socketed, withPlus, workedScrapPrice } from './gear.ts';
import { errandDone, FORGE_QUEUE_QUEST, learnedPatterns } from './errands.ts';
import { Rng } from './rng.ts';
import { addForged, addItem, carryLock, fits, holds, note, removeItem, reworkForged, type Shade } from './shade.ts';

export const MINING_INTERVAL = 6000;
export const METAL_COST = 4;
export const patterns = ['sword', 'mace', 'axe', 'spear', 'bow', 'buckler', 'plate', 'reedwand', 'cinderstaff', 'rapier', 'longbow', 'heavycrossbow', 'kite', 'codex', 'khopesh', 'tidelance', 'sunscale', 'tideguard'];

/** What the anvil can make at a metal tier, with each recipe's scrap cost. Quest weapons cost double. */
export function recipes(shade: Shade, tier: number): { type: string; cost: number }[] {
  return [
    ...patterns.map(type => ({ type, cost: METAL_COST })),
    ...learnedPatterns(shade).filter(p => tier >= p.minTier).map(p => ({ type: p.type, cost: 2 * METAL_COST }))
  ];
}

/**
 * What the anvil's form opens on: the last order's metal and pattern. With none remembered, the pattern
 * of the weapon in hand (the sword if the anvil can't make it) in the best metal the shade can forge and
 * has the scrap to make one of, or failing that the best metal of its rank.
 */
export function forgeDefault(shade: Shade): { tier: number; type: string } {
  const rank = skillLevel(shade.smithingXp), last = shade.lastOrder;
  if (last && Number.isInteger(last.tier) && last.tier >= 1 && last.tier <= rank) return { tier: last.tier, type: last.type };
  const worn = shade.equip.weapon ? item(shade.equip.weapon) : null, held = worn?.kind === 'weapon' ? worn.type : null;
  const recipeAt = (tier: number) => {
    const known = recipes(shade, tier);
    return known.find(r => r.type === held) ?? known[0]!;
  };
  let tier = rank;
  while (tier > 0 && (shade.pack[`scrap.${tier}`] ?? 0) < recipeAt(tier).cost) tier--;
  tier ||= rank;
  return { tier, type: recipeAt(tier).type };
}

export function startMining(shade: Shade, tier: number, now: number) {
  if (!skillOpen(shade, 'mining')) return 'Complete Sound the landing to unlock Mining.';
  if (!Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.miningXp)) return 'That seam is beyond your Mining skill.';
  if (shade.mine) return 'Stop mining before choosing another seam.';
  shade.mine = { tier, started: now, nextAt: now + MINING_INTERVAL };
  return null;
}

/** Most pieces one order can ask for. */
export const FORGE_BATCH = 10;

/**
 * What the Sutler pays for one forged piece: 1.5 times the raw sale value of the scrap it took, the
 * reinforcing included, and never under 1 obol.
 */
export function forgedPrice(key: string): number {
  const it = item(key);
  if (!it || !('tier' in it) || socketed(key)) return 0;
  const weapon = it.kind === 'weapon' ? it : null;
  // Quest weapons (the ones that move like another) take double scrap.
  const scrap = (weapon?.def.base ? 2 : 1) * METAL_COST + reinforceScrap(weapon?.plus ?? 0);
  return Math.max(1, Math.round(workedScrapPrice(it.tier, scrap)));
}

/** Seconds one piece takes on the anvil: longer for better metal, and double for a quest weapon. */
export const forgeSeconds = (tier: number, cost = METAL_COST) => Math.round((12 + 6 * tier) * cost / METAL_COST);

/** Orders the anvil can hold at once: one, and two once the smith's Second Anvil quest is done. */
export const forgeSlots = (shade: Shade) => errandDone(shade, FORGE_QUEUE_QUEST) ? 2 : 1;

/** Seconds the whole queue still needs, counting the piece in hand from `now`. */
export function forgeLeft(shade: Shade, now: number) {
  let total = 0;
  (shade.forge ?? []).forEach((o, i) => {
    const rest = o.qty - o.made;
    const first = i === 0 ? Math.max(0, ((o.nextAt ?? now + o.ms) - now) / 1000) : o.ms / 1000;
    total += first + (rest - 1) * o.ms / 1000;
  });
  return Math.ceil(total);
}

/** The first order waits when its finished piece has nowhere to go. */
export function forgeBlocked(shade: Shade) {
  const o = shade.forge?.[0];
  return !!o && !fits(shade.pack, `${o.type}@${o.tier}`);
}

/** Puts `qty` pieces on the anvil. The scrap is paid now and comes back if the order is cancelled. */
export function queueForge(shade: Shade, tier: number, pattern: string, qty: number, now: number) {
  if (!skillOpen(shade, 'smithing')) return 'Complete The Anvil’s Due to unlock Smithing.';
  const recipe = recipes(shade, tier).find(r => r.type === pattern);
  if (!recipe || !Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.smithingXp)) return 'That recipe is beyond your Smithing skill.';
  if (!Number.isInteger(qty) || qty < 1 || qty > FORGE_BATCH) return `An order is 1 to ${FORGE_BATCH} pieces.`;
  const queue = shade.forge ?? [];
  if (queue.length >= forgeSlots(shade)) return forgeSlots(shade) > 1 ? 'Both orders are busy.' : 'The anvil is busy. Finish or cancel the order first.';
  const material = `scrap.${tier}`, pack = { ...shade.pack };
  if (!removeItem(pack, material, recipe.cost * qty)) return `Needs ${recipe.cost * qty} × ${itemName(material)}.`;
  const ms = forgeSeconds(tier, recipe.cost) * 1000;
  shade.pack = pack;
  shade.lastOrder = { type: pattern, tier };
  shade.forge = [...queue, { type: pattern, tier, qty, made: 0, started: now, cost: recipe.cost, ms, ...(queue.length ? {} : { nextAt: now + ms }) }];
  return null;
}

/** Takes an order off the anvil and returns the scrap for the pieces not yet made. The piece in hand is lost time only. */
export function cancelForge(shade: Shade, index: number, now: number) {
  const order = shade.forge?.[index];
  if (!order) return 'There is no such order.';
  const material = `scrap.${order.tier}`, refund = (order.qty - order.made) * order.cost;
  if (!fits(shade.pack, material, refund)) return 'Make room in your Pack to take the scrap back.';
  addItem(shade.pack, material, refund);
  shade.forge = shade.forge!.filter((_, i) => i !== index);
  if (index === 0 && shade.forge.length) shade.forge[0]!.nextAt = now + shade.forge[0]!.ms;
  if (!shade.forge.length) delete shade.forge;
  return null;
}

/** Trades the places of the two orders. The piece in hand starts over; finished pieces stay. */
export function swapForge(shade: Shade, now: number) {
  if (shade.forge?.length !== 2) return 'Swapping takes two orders.';
  const first = shade.forge[0]!, second = shade.forge[1]!;
  delete first.nextAt;
  second.nextAt = now + second.ms;
  shade.forge = [second, first];
  return null;
}

/**
 * Works the anvil from `from` to `to` (ms): each piece lands in the Pack when its time is up and the next
 * starts at once, first order first. A piece with no room waits, and the wait is not worked off later.
 */
export function forgeWork(shade: Shade, from: number, to: number, made: Record<string, number>) {
  const queue = shade.forge;
  while (queue?.length) {
    const o = queue[0]!, key = `${o.type}@${o.tier}`;
    o.nextAt ??= Math.max(from, o.started) + o.ms;
    if (o.nextAt > to) break;
    if (!fits(shade.pack, key)) { o.nextAt = to; break; }
    const at = o.nextAt;
    addItem(shade.pack, key);
    addForged(shade, key);
    shade.smithingXp = (shade.smithingXp ?? 0) + 20 * o.tier;
    made[key] = (made[key] ?? 0) + 1;
    o.made++;
    if (o.made >= o.qty) {
      queue.shift();
      note(shade, at, 'info', `Finished ${o.qty} × ${itemName(key)} at the anvil.`, key);
      if (queue.length) queue[0]!.nextAt = at + queue[0]!.ms;
    } else o.nextAt = at + o.ms;
  }
  if (queue && !queue.length) delete shade.forge;
}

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
  if (!equipped && !((shade.pack[key] ?? 0) > 0)) return 'That weapon is not in your Pack.';
  if ((shade.pack[plan.material] ?? 0) < plan.cost) return `Needs ${plan.cost} × ${itemName(plan.material)}.`;
  if (!equipped) {
    const pack = { ...shade.pack };
    removeItem(pack, plan.material, plan.cost);
    removeItem(pack, key);
    addItem(pack, plan.result);
    if (!holds(shade.pack, pack)) return 'Your pack is full.';
  }
  const rng = new Rng(shade.rng);
  const broke = plan.risky && rng.chance(breakChance(plan.target));
  shade.rng = rng.state;
  removeItem(shade.pack, plan.material, plan.cost);
  const forged = reworkForged(shade, key, !!equipped);
  if (!equipped) removeItem(shade.pack, key);
  const xp = 20 * plan.tier * plan.target;
  if (broke) {
    if (equipped) shade.equip[equipped] = null;
    carryLock(shade, key, null);
    shade.smithingXp = (shade.smithingXp ?? 0) + Math.round(xp / 2);
    note(shade, now, 'info', `${itemName(key)} shattered on the anvil.`);
    return null;
  }
  if (equipped) shade.equip[equipped] = plan.result;
  else addItem(shade.pack, plan.result);
  if (forged) addForged(shade, plan.result);
  carryLock(shade, key, plan.result);
  shade.smithingXp = (shade.smithingXp ?? 0) + xp;
  note(shade, now, plan.risky ? 'rare' : 'info', `Reinforced ${itemName(plan.result)}.`);
  return null;
}
