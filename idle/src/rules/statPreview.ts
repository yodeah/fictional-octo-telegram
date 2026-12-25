// What one more stat point does, shown on Shade before it is spent. Reads the save only.

import { enemies, enemyById, enemyCombatant, type Enemy } from './enemies.ts';
import { ENCHANT_MAGIC, enchantingOpen } from './enchant.ts';
import { QUICK_KILLS, shadeHunt } from './farm.ts';
import { item, MAX_TIER, requirement, styleStat, tiers, type StatKey } from './gear.ts';
import { locationOf } from './locations.ts';
import { grimoires } from './magic.ts';
import { branches, dashCharges, DASH_STAT, dashStats, milestone, missingRanks } from './milestones.ts';
import { MAX_STAT } from './curve.ts';
import type { Shade } from './shade.ts';
import { slayerAllows } from './slayer.ts';

/** The hunt a point is measured on: the current one, else the strongest safe enemy in this location. */
export function previewHunt(shade: Shade): { enemy: Enemy; current: boolean } {
  const current = shade.hunt ? enemyById(shade.hunt) : undefined;
  if (current) return { enemy: current, current: true };
  const settled = settle(shade);
  const here = enemies.filter(e => e.zone === locationOf(shade) && slayerAllows(shade, e)).sort((a, b) => a.level - b.level);
  const safe = here.filter(e => !shadeHunt(settled, e).dangerous);
  return { enemy: safe.at(-1) ?? here[0]!, current: false };
}

// Past the first quick kills, which would hide what a stat changes.
const settle = (shade: Shade) => ({ ...shade, kills: Math.max(shade.kills, QUICK_KILLS) });

export interface StatPreview {
  /** Change in XP an hour, in percent. */
  xp: number;
  /** Change in the life a kill takes, in percent. */
  hurt: number;
  /** The point turns a risky hunt into a safe one, which also ends its XP bonus. */
  madeSafe: boolean;
  /** The chance to fall each kill, before and after the point, while the hunt stays risky. */
  fall?: { now: number; next: number };
}

export function statPreview(shade: Shade, stat: StatKey, enemy: Enemy = previewHunt(shade).enemy): StatPreview {
  const settled = settle(shade), foe = enemyCombatant(enemy);
  const now = shadeHunt(settled, enemy, foe);
  const next = shadeHunt({ ...settled, stats: { ...shade.stats, [stat]: shade.stats[stat] + 1 } }, enemy, foe);
  return {
    xp: (next.xpPerHour / now.xpPerHour - 1) * 100,
    hurt: now.hurtShare > 0 ? (next.hurtShare / now.hurtShare - 1) * 100 : 0,
    madeSafe: now.dangerous && !next.dangerous,
    ...(now.risky && next.risky ? { fall: { now: now.fall, next: next.fall } } : null)
  };
}

/** One decimal under 10%, and nothing for a change that would read as 0.0%. */
function percent(value: number): string | null {
  const size = Math.abs(value);
  if (size < .05) return null;
  return `${size < 9.95 ? size.toFixed(1) : Math.round(size)}%`;
}

/** Both chances to one decimal, since a point often moves them by less than a whole percent. */
function fallChange({ now, next }: NonNullable<StatPreview['fall']>): string | null {
  const from = (now * 100).toFixed(1), to = (next * 100).toFixed(1);
  return from === to ? null : `Fall chance ${from}% → ${to}%`;
}

export function previewText({ xp, hurt, madeSafe, fall }: StatPreview): string {
  const xpText = percent(xp), hurtText = percent(hurt);
  const life = hurtText && `${hurtText} ${hurt < 0 ? 'less' : 'more'} life lost a kill`;
  const lead = madeSafe ? 'Makes this hunt safe' : xpText && `${xp > 0 ? '+' : '−'}${xpText} XP/h`;
  return [fall && fallChange(fall), lead, life].filter(Boolean).join(' · ') || 'Nothing on this hunt';
}

export interface Unlock {
  name: string;
  /** Points of this stat still missing. */
  points: number;
  /** Listed on the Techniques page. */
  technique?: true | undefined;
}

/** The nearest thing more of this stat opens: a metal, Dash, a spellbook, enchanting or a technique. */
export function nextUnlock(shade: Shade, stat: StatKey): Unlock | null {
  const have = shade.stats[stat];
  const found: Unlock[] = [];
  const add = (name: string, need: number, technique?: true) => {
    if (need > have && need <= MAX_STAT) found.push({ name, points: need - have, technique });
  };

  if (dashCharges(shade.stats) === 0 && dashStats.some(key => key === stat)) add('Dash', DASH_STAT, true);

  // Bare-handed, go by whichever damage stat has been trained furthest, as "What next" does.
  const held = shade.equip.weapon ? item(shade.equip.weapon) : null;
  const weapon = held?.kind === 'weapon' ? held : null;
  const damage: StatKey = weapon ? styleStat[weapon.def.style]
    : (['s', 'r', 'm'] as const).reduce<StatKey>((a, b) => shade.stats[b] > shade.stats[a] ? b : a, 's');
  if (stat === damage || stat === 'd') {
    for (let t = 2; t <= MAX_TIER; t++) {
      const need = stat === 'd' ? tiers[t]!.threshold : requirement(`${weapon?.type ?? 'sword'}@${t}`)!.minimum;
      if (need > have) { add(`${tiers[t]!.name} ${stat === 'd' ? 'armor' : 'weapons'}`, need); break; }
    }
  }

  if (stat === 'm') {
    for (const book of Object.values(grimoires)) add(book.name, book.magic);
    if (!enchantingOpen(shade)) add('Enchanting quest', ENCHANT_MAGIC);
  }

  const node = branches[stat].ids.map(milestone).find(node => missingRanks(shade.stats, node.rank).length);
  if (node) add(node.name, node.rank[stat]!, true);

  return found.sort((a, b) => a.points - b.points)[0] ?? null;
}
