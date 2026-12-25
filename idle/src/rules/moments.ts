// What a catch-up in the open game is worth stopping for: a level, the first weapon, a rare find.
// Reads only. ui/Moments.tsx shows them one at a time.

import { byBestFind } from './away.ts';
import type { Stats } from './combat.ts';
import { POINTS_PER_LEVEL } from './curve.ts';
import type { Report } from './farm.ts';
import { item, statNames, styleStat, tiers, type StatKey } from './gear.ts';
import { dashCharges, milestone, unlockedMilestones } from './milestones.ts';
import type { Shade } from './shade.ts';
import { rarityOf } from './uniques.ts';

export type Moment =
  | {
    kind: 'level'; from: number; to: number; points: number;
    /** Points the preset spent on the way. Empty when the player spends them. */
    spent: Partial<Record<StatKey, number>>;
    /** Techniques, Dash and weapon metals those points opened. */
    opened: string[];
  }
  | { kind: 'weapon'; key: string }
  /** `more` counts the other finds folded into this one. */
  | { kind: 'find'; key: string; more: number };

/** Finds that may wait their turn one by one. */
export const FINDS_SHOWN = 3;

/** What the stats have opened that `before` had not. */
function opened(before: Stats, after: Stats): string[] {
  const had = new Set(unlockedMilestones(before));
  const out = unlockedMilestones(after).filter(id => !had.has(id)).map(id => `New technique: ${milestone(id).name}`);
  if (dashCharges(after) > dashCharges(before)) out.push('Dash unlocked');
  for (const stat of Object.values(styleStat)) {
    const metal = [...tiers].reverse().find(t => t && after[stat] >= t.threshold);
    if (metal && before[stat] < metal.threshold) out.push(`${metal.name} weapons: ${metal.threshold} ${statNames[stat]}`);
  }
  return out;
}

/**
 * The moments in one catch-up. `shade` is as the catch-up left it, and `before` its trained stats
 * going in, so the points a preset spent can be named.
 */
export function momentsOf(report: Report, shade: Shade, before: Stats = shade.stats): Moment[] {
  const out: Moment[] = [];
  if (report.toLevel > report.fromLevel) {
    const spent: Partial<Record<StatKey, number>> = {};
    for (const stat of Object.keys(statNames) as StatKey[]) {
      const n = shade.stats[stat] - before[stat];
      if (n > 0) spent[stat] = n;
    }
    out.push({
      kind: 'level', from: report.fromLevel, to: report.toLevel, spent,
      points: (report.toLevel - report.fromLevel) * POINTS_PER_LEVEL, opened: opened(before, shade.stats)
    });
  }
  const finds = Object.keys(report.drops);
  // The first kill is in this report. A rare first weapon gets a card instead.
  if (report.kills > 0 && shade.kills === report.kills) {
    const weapon = finds.find(key => item(key)?.kind === 'weapon' && !rarityOf(key));
    if (weapon) out.push({ kind: 'weapon', key: weapon });
  }
  for (const key of finds.filter(key => rarityOf(key)).sort(byBestFind)) out.push({ kind: 'find', key, more: 0 });
  return out;
}

/**
 * Adds moments to those waiting: levels become one banner and go first, finds go last. With more than
 * FINDS_SHOWN finds waiting, the best one stands for them all.
 */
export function queueMoments(waiting: Moment[], added: Moment[]): Moment[] {
  const all = [...waiting, ...added];
  const out: Moment[] = [];
  const levels = all.filter(m => m.kind === 'level');
  if (levels.length) out.push(levels.reduce((a, b) => {
    const spent = { ...a.spent };
    for (const [stat, n] of Object.entries(b.spent) as [StatKey, number][]) spent[stat] = (spent[stat] ?? 0) + n;
    return {
      kind: 'level', from: Math.min(a.from, b.from), to: Math.max(a.to, b.to), points: a.points + b.points,
      spent, opened: [...a.opened, ...b.opened]
    };
  }));
  out.push(...all.filter(m => m.kind === 'weapon'));
  const finds = all.filter(m => m.kind === 'find');
  const total = finds.reduce((sum, m) => sum + 1 + m.more, 0);
  if (total > FINDS_SHOWN) {
    const best = finds.map(m => m.key).sort(byBestFind)[0];
    out.push({ kind: 'find', key: best!, more: total - 1 });
  } else out.push(...finds);
  return out;
}

/** The banner's line about the points a level brought. */
export function pointsLine(m: Extract<Moment, { kind: 'level' }>): string {
  const spent = Object.entries(m.spent) as [StatKey, number][];
  if (spent.length) return spent.map(([stat, n]) => `+${n} ${statNames[stat]}`).join(', ');
  return `+${m.points} stat point${m.points > 1 ? 's' : ''}`;
}
