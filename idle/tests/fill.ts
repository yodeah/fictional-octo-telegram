import { forgeWork, queueForge } from '../src/rules/trades.ts';
import type { Shade } from '../src/rules/shade.ts';
/** `slots` different pieces of gear, one to a slot. None is a sword, mace or anything the first enemy drops. */
export const fill = (slots: number): Record<string, number> => Object.fromEntries(
  ['spear', 'rapier', 'trident', 'bow'].flatMap(type => [1, 2, 3, 4, 5, 6, 7, 8].map(tier => `${type}@${tier}`))
    .slice(0, slots).map(key => [key, 1]));

/** Puts one piece on the anvil and runs the clock until it lands. Returns why not, or null. */
export function forgeNow(shade: Shade, tier: number, pattern: string): string | null {
  const error = queueForge(shade, tier, pattern, 1, 0);
  if (!error) forgeWork(shade, 0, 3600_000, {});
  return error;
}
