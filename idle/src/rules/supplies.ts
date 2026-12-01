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

/** Chooses which food the shade eats on hunts, or none. */
export function setRations(shade: Shade, tier: number | null): string | null {
  if (tier !== null && !(shade.pack[`food.${tier}`] > 0)) return 'You have none of that cooked.';
  shade.rations = tier;
  shade.eaten = 0;
  return null;
}

/** Life per meal on the current hunt: 0 with no rations chosen or the pack run out. */
export const rationHeal = (shade: Shade) => shade.rations && shade.pack[`food.${shade.rations}`] > 0 ? FOOD_HEAL[shade.rations] : 0;
