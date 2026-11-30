import { skillOpen } from './skillUnlocks.ts';
// Fishing, Cooking and rations. A creel fills the way the mining cart does; cooked fish is eaten on
// hunts (rules/farm.ts). The Mining and Smithing counterparts are in rules/trades.ts.

import { fishNames, MAX_TIER } from './gear.ts';
import { Rng } from './rng.ts';
import { addItem, fits, note, removeItem, type Shade } from './shade.ts';
import { skillLevel, SWING_GAP } from './trades.ts';

export const FISHING_INTERVAL = 8000;
export const CREEL_SIZE = 100;

/** Life one cooked fish of each tier restores. */
export const FOOD_HEAL = [0, 25, 40, 60, 85, 115, 150, 190, 230];

export function startFishing(shade: Shade, tier: number, now: number): string | null {
  if (!skillOpen(shade, 'fishing')) return 'Complete A Line in the Black to unlock Fishing.';
  if (!Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.fishingXp)) return 'Those waters are beyond your Fishing skill.';
  if (shade.creel) return 'Haul in your creel first.';
  shade.creel = { tier, started: now };
  return null;
}

export function creelYield(shade: Shade, now: number): number {
  return shade.creel ? Math.min(CREEL_SIZE, Math.max(0, Math.floor((now - shade.creel.started) / FISHING_INTERVAL)) + (shade.creel.struck ?? 0)) : 0;
}

/** A cast by hand: a clean one (in the bright band) lands 2 fish, a poor one 1. */
export function castLine(shade: Shade, clean: boolean, now: number): string | null {
  const creel = shade.creel;
  if (!creel) return 'Choose waters first.';
  if (creelYield(shade, now) >= CREEL_SIZE) return 'The creel is full. Haul it in.';
  if (creel.swung !== undefined && now - creel.swung < SWING_GAP) return 'Let the line settle.';
  creel.struck = (creel.struck ?? 0) + Math.min(clean ? 2 : 1, CREEL_SIZE - creelYield(shade, now));
  creel.swung = now;
  return null;
}

export function haulCreel(shade: Shade, now: number): string | null {
  const qty = creelYield(shade, now);
  if (!shade.creel || !qty) return 'Your creel is still empty.';
  const { tier } = shade.creel;
  const key = `fish.${tier}`;
  if (!fits(shade.pack, key, qty)) return 'Make room in your pack before hauling in.';
  addItem(shade.pack, key, qty);
  shade.fishingXp = (shade.fishingXp ?? 0) + 5 * tier * qty;
  shade.creel = null;
  return null;
}

/** Chance each fish burns: a third at the tier's own rank, none three ranks above it. */
export const burnChance = (cooking: number, tier: number) => Math.max(0, .33 - .11 * (cooking - tier));

/** Cooks every raw fish of a tier. Burnt fish are lost. */
export function cook(shade: Shade, tier: number, now: number): string | null {
  if (!skillOpen(shade, 'cooking')) return 'Complete The Ashen Hearth to unlock Cooking.';
  const rank = skillLevel(shade.cookingXp);
  if (!Number.isInteger(tier) || tier < 1 || tier > MAX_TIER || tier > rank) return `Cooking ${fishNames[tier]?.toLowerCase() ?? 'that'} needs Cooking ${tier}.`;
  const raw = `fish.${tier}`, done = `food.${tier}`;
  const qty = shade.pack[raw] ?? 0;
  if (!qty) return 'You have no raw fish of that kind.';
  const pack = { ...shade.pack };
  removeItem(pack, raw, qty);
  if (!fits(pack, done, qty)) return 'Make room in your pack before cooking.';
  const rng = new Rng(shade.rng);
  let cooked = 0;
  for (let i = 0; i < qty; i++) if (!rng.chance(burnChance(rank, tier))) cooked++;
  shade.rng = rng.state;
  if (cooked) addItem(pack, done, cooked);
  shade.pack = pack;
  shade.cookingXp = (shade.cookingXp ?? 0) + 6 * tier * cooked;
  note(shade, now, 'info', `Cooked ${cooked} ${fishNames[tier].toLowerCase()}${cooked < qty ? `, burned ${qty - cooked}` : ''}.`);
  return null;
}

/** Chooses which food the shade eats on hunts, or none. */
export function setRations(shade: Shade, tier: number | null): string | null {
  if (tier !== null && !(shade.pack[`food.${tier}`] > 0)) return 'You have none of that cooked.';
  shade.rations = tier;
  shade.eaten = 0;
  return null;
}

/** Life per meal on the current hunt: 0 with no rations chosen or the pack run out. */
export const rationHeal = (shade: Shade) => shade.rations && shade.pack[`food.${shade.rations}`] > 0 ? FOOD_HEAL[shade.rations] : 0;
