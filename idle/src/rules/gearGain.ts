// What a piece of gear would change on the current hunt, for the Sutler, the Pack and item pages.

import { enemies, enemyById, enemyCombatant } from './enemies.ts';
import { QUICK_KILLS, RISK_BONUS, shadeHunt, type HuntInfo } from './farm.ts';
import { slotOf, value } from './gear.ts';
import { locationOf } from './locations.ts';
import { equip, fits, slotsUsed, type Shade } from './shade.ts';
import { stockFor } from './shop.ts';
import { rationHeal } from './supplies.ts';

export interface GearSwap {
  /** Whole percent change in kills an hour. */
  gain: number;
  /** A risky hunt becomes safe, or a safe one risky. */
  madeSafe: boolean;
  madeRisky: boolean;
}

/** Said once near a list or comparison where an item makes the hunt safe. */
export const LOST_BONUS_NOTE = `A safe hunt no longer pays the risky hunt’s extra ${Math.round((RISK_BONUS - 1) * 100)}% XP and obols.`;

/** The current hunt, or with none the first enemy here, and what each item would do to it. */
export function huntComparison(shade: Shade) {
  const hunted = enemyById(shade.hunt ?? '');
  const enemy = hunted ?? enemies.find(e => e.zone === locationOf(shade))!;
  const foe = enemyCombatant(enemy);
  const estimate = (s: Shade) => shadeHunt({ ...s, kills: Math.max(s.kills, QUICK_KILLS) }, enemy, foe);
  const current = estimate(shade);
  const swapTo = (next: HuntInfo): GearSwap => ({
    gain: Math.round((next.killsPerHour / current.killsPerHour - 1) * 100),
    madeSafe: current.dangerous && !next.dangerous,
    madeRisky: !current.dangerous && next.dangerous
  });
  return { enemy, current,
    /** The enemy to name in place of "this hunt" while no hunt is running. */
    unhunted: hunted ? undefined : enemy.name,
    compare(key: string, inPack: boolean, as?: 'reserve') {
      const trial = { ...shade, equip: { ...shade.equip }, pack: { ...shade.pack } };
      if (!inPack) trial.pack[key] = (trial.pack[key] ?? 0) + 1;
      const reason = equip(trial, key, as);
      if (reason) return { reason, next: null, swap: null, stowsShield: false };
      const next = estimate(trial);
      return { reason: null, next, swap: swapTo(next), stowsShield: !!shade.equip.shield && !trial.equip.shield };
    } };
}

/** Each item's effect if put on, or null when it has no slot, is worn already or cannot be worn. */
export function killsGain(shade: Shade, keys: string[]): Record<string, GearSwap | null> {
  const comparison = huntComparison(shade);
  const out: Record<string, GearSwap | null> = {};
  for (const key of keys) {
    const slot = slotOf(key);
    out[key] = !slot || shade.equip[slot] === key ? null : comparison.compare(key, (shade.pack[key] ?? 0) > 0).swap;
  }
  return out;
}

/** Everything killsGain() reads that can change under the player, to memoize it by. */
export const gainKey = (shade: Shade) => JSON.stringify([shade.equip, shade.stats, shade.level, shade.book,
  shade.hunt, locationOf(shade), shade.task?.enemy, rationHeal(shade), shade.kills >= QUICK_KILLS, slotsUsed(shade.pack)]);

/** Worth a label in a list: it makes the hunt safe, or it kills faster without making the hunt risky. */
export const worthShowing = (swap: GearSwap) => swap.madeSafe || (swap.gain > 0 && !swap.madeRisky);

/** "+7% kills/hr", led by the news when safety changes. `unhunted` names the enemy while no hunt runs. */
export function gainText({ gain, madeSafe, madeRisky }: GearSwap, unhunted?: string): string {
  const rate = gain ? `${gain > 0 ? '+' : '−'}${Math.abs(gain)}% kills/hr` : 'same kills/hr';
  if (!madeSafe && !madeRisky) return rate;
  return `Makes ${unhunted ? `the ${unhunted}` : 'this hunt'} ${madeSafe ? 'safe' : 'risky'} · ${rate}`;
}

/** Up to three upgrades for the hunt, one a slot: those that make it safe first, then by kills an hour. */
export function suggestions(shade: Shade, keys: string[], source: 'pack' | 'sutler') {
  const comparison = huntComparison(shade);
  const stock = stockFor(shade);
  const offers = keys.flatMap(key => {
    const slot = slotOf(key);
    if (!slot || shade.equip[slot] === key) return [];
    if (source === 'sutler' && ((stock[key] ?? 0) <= 0 || shade.purse < value(key) || !fits(shade.pack, key) || shade.pack[key])) return [];
    const { next, swap } = comparison.compare(key, source === 'pack');
    return swap && worthShowing(swap) ? [{ key, swap, rate: next.killsPerHour }] : [];
  }).sort((a, b) => Number(b.swap.madeSafe) - Number(a.swap.madeSafe) || b.rate - a.rate || value(a.key) - value(b.key));
  // Show alternatives across slots instead of multiple versions of the same swap.
  return { enemy: comparison.enemy.name, unhunted: comparison.unhunted, offers: offers.filter(({ key }, i) =>
    offers.findIndex(other => slotOf(other.key) === slotOf(key)) === i).slice(0, 3) };
}
