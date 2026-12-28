// Masterworks: named uniques made at the Workshop anvil from a mix of hunt, mine and river goods.
// Each takes one action, not a forge order, and can be made again for another copy.

import { skillOf } from './errands.ts';
import { itemName } from './gear.ts';
import { skillOpen, type SkillId } from './skillUnlocks.ts';
import { addItem, holds, note, removeItem, type Shade } from './shade.ts';

export interface Masterwork { key: string; needs: Partial<Record<SkillId, number>>; materials: Record<string, number>; obols: number; xp: number }

export const masterworks: Masterwork[] = [
  { key: 'relic.eelskin', needs: { fishing: 3, smithing: 3 }, materials: { 'fish.3': 15, 'scrap.3': 10 }, obols: 600, xp: 300 },
  { key: 'foundry@4', needs: { smithing: 4 }, materials: { 'scrap.4': 20, 'food.3': 4 }, obols: 1200, xp: 500 },
  { key: 'bellows@5', needs: { smithing: 6 }, materials: { 'scrap.5': 30, essence: 6 }, obols: 4000, xp: 1200 },
  { key: 'lanternblade@8', needs: { smithing: 8, slayer: 12 }, materials: { 'scrap.8': 40, essence: 20, 'gem.r': 1 }, obols: 25000, xp: 4000 }
];

/** Why the masterwork can't be made now, or null when it can. */
export function masterworkBlocked(shade: Shade, work: Masterwork): string | null {
  if (!skillOpen(shade, 'smithing')) return 'Complete The Anvil’s Due to unlock Smithing.';
  for (const [skill, rank] of Object.entries(work.needs) as [SkillId, number][]) {
    if (!skillOpen(shade, skill) || skillOf(shade, skill) < rank) return `Needs ${skill[0]!.toUpperCase() + skill.slice(1)} ${rank}.`;
  }
  for (const [key, qty] of Object.entries(work.materials)) if ((shade.pack[key] ?? 0) < qty) return `Needs ${qty} × ${itemName(key)}.`;
  if (shade.purse < work.obols) return `Needs ${work.obols} obols.`;
  return null;
}

export function craftMasterwork(shade: Shade, key: string, now: number): string | null {
  const work = masterworks.find(w => w.key === key);
  if (!work) return 'The smith does not know that pattern.';
  const blocked = masterworkBlocked(shade, work);
  if (blocked) return blocked;
  const pack = { ...shade.pack };
  for (const [material, qty] of Object.entries(work.materials)) removeItem(pack, material, qty);
  addItem(pack, key);
  if (!holds(shade.pack, pack)) return 'Make room in your Pack for the masterwork.';
  shade.pack = pack;
  shade.purse -= work.obols;
  shade.smithingXp = (shade.smithingXp ?? 0) + work.xp;
  note(shade, now, 'rare', `Made a masterwork: ${itemName(key)}.`, key);
  return null;
}
