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
  note(shade, now, 'info', `Cooked ${cooked} ${fishNames[tier]!.toLowerCase()}${cooked < qty ? `, burned ${qty - cooked}` : ''}.`);
  return null;
}

/** Chooses which food the shade eats when a hunt starts, or none. */
export function setRations(shade: Shade, tier: number | null): string | null {
  if (tier !== null && !((shade.pack[`food.${tier}`] ?? 0) > 0)) return 'You have none of that cooked.';
  shade.rations = tier;
  return null;
}

/** Share of a meal's life that a hunt's single meal restores after every kill. */
export const FED_SHARE = .5;

/** The chosen ration, when the pack still holds one. */
export const pendingFood = (shade: Shade) => shade.rations && (shade.pack[`food.${shade.rations}`] ?? 0) > 0 ? shade.rations : null;

/** The food a hunt is fed on: the one eaten when it started, or the one the next hunt would eat. */
export const fedTier = (shade: Shade) => shade.fed ?? (shade.hunt ? null : pendingFood(shade));

/** Life restored after each kill by the hunt's single meal; 0 when it has none. */
export const rationHeal = (shade: Shade) => { const t = fedTier(shade); return t ? FOOD_HEAL[t]! * FED_SHARE : 0; };

/** Whether the shade has anything to say about meals: one eaten, one chosen or one cooked. */
export const hasMeals = (shade: Shade) => !!(shade.fed || shade.rations || Object.keys(shade.pack).some(k => k.startsWith('food.')));

/** How a meal works, in the words the ration picker, the tour and the Encyclopedia share. */
export const MEAL_RULE = 'One meal covers the whole hunt, even if you switch targets while fed. It is eaten when the hunt starts and restores half its healing after every kill. Stopping, travelling or falling ends it.';

/** The meal at work right now, kept apart from the one chosen for next time. */
export function currentMeal(shade: Shade): string {
  if (shade.fed) return `${fishNames[shade.fed]}, +${Math.round(FOOD_HEAL[shade.fed]! * FED_SHARE)} life a kill`;
  return shade.hunt ? 'none, this hunt is unfed' : 'none, no hunt is running';
}

/** When the chosen food will be eaten, or why it won't be. */
export function nextMealNote(shade: Shade): string {
  const keeps = shade.fed ? ' This hunt keeps its meal.' : '';
  if (!shade.rations) return `No food will be eaten when a hunt starts.${keeps}`;
  const name = fishNames[shade.rations];
  if (!pendingFood(shade)) return `Out of ${name}. Cook more or choose another food for a later meal.${keeps}`;
  if (shade.fed) return `${name} waits until this hunt ends. Switching targets will not eat it.`;
  if (shade.hunt) return `${name} will be eaten when you switch targets, or stop and start again.`;
  return `${name} will be eaten when you start a hunt.`;
}
