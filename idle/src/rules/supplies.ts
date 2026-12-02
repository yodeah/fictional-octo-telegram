import { skillOpen } from './skillUnlocks.ts';
// Fishing, Cooking and rations. The gathering clock is in rules/gathering.ts.

import { fishNames, MAX_TIER } from './gear.ts';
import { Rng } from './rng.ts';
import { addItem, fits, note, removeItem, type Shade } from './shade.ts';
import { skillLevel } from './trades.ts';

export const FISHING_INTERVAL = 8000;

/** Life one cooked fish of each tier restores. */
export const FOOD_HEAL = [0, 25, 40, 60, 85, 115, 150, 190, 230];

export function startFishing(shade: Shade, tier: number, now: number): string | null {
  if (!skillOpen(shade, 'fishing')) return 'Complete A Line in the Black to unlock Fishing.';
  if (!Number.isInteger(tier) || tier < 1 || tier > skillLevel(shade.fishingXp)) return 'Those waters are beyond your Fishing skill.';
  if (shade.creel) return 'Stop fishing before choosing another catch.';
  shade.creel = { tier, started: now, nextAt: now + FISHING_INTERVAL };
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

/** Chooses which food the shade eats when a hunt starts, or none. */
export function setRations(shade: Shade, tier: number | null): string | null {
  if (tier !== null && !(shade.pack[`food.${tier}`] > 0)) return 'You have none of that cooked.';
  shade.rations = tier;
  return null;
}

/** Share of a meal's life that a hunt's single meal restores after every kill. */
export const FED_SHARE = .5;

/** The chosen ration, when the pack still holds one. */
export const pendingFood = (shade: Shade) => shade.rations && shade.pack[`food.${shade.rations}`] > 0 ? shade.rations : null;

/** The food a hunt is fed on: the one eaten when it started, or the one the next hunt would eat. */
export const fedTier = (shade: Shade) => shade.fed ?? (shade.hunt ? null : pendingFood(shade));

/** Life restored after each kill by the hunt's single meal; 0 when it has none. */
export const rationHeal = (shade: Shade) => { const t = fedTier(shade); return t ? FOOD_HEAL[t] * FED_SHARE : 0; };
