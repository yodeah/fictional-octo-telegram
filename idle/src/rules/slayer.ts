import { skillOpen } from './skillUnlocks.ts';
// The Slayer skill: the Gaoler assigns an enemy and a number, only kills on that task earn Slayer
// XP, and finished tasks pay points and soul essence. Slayer rank opens some enemies and the
// Gaoler's own wares. rules/farm.ts counts the kills.

import { enemies, type Enemy } from './enemies.ts';
import { locationOf } from './locations.ts';
import { Rng } from './rng.ts';
import { addItem, fits, note, type Shade } from './shade.ts';

export const MAX_SLAYER = 20;
export const SKIP_COST = 4;

export interface SlayerTask { enemy: string; left: number; total: number }

export const slayerLevel = (xp = 0) => Math.min(MAX_SLAYER, 1 + Math.floor(Math.sqrt(xp / 50)));
export const nextSlayerXp = (level: number) => 50 * level ** 2;

export const slayerXpPerKill = (enemy: Enemy) => 6 + Math.round(enemy.level / 2);

/** Whether the shade's Slayer rank is high enough to hunt this enemy at all. */
export const slayerAllows = (shade: Shade, enemy: Enemy) => !enemy.slayer || (skillOpen(shade, 'slayer') && slayerLevel(shade.slayerXp) >= enemy.slayer);

export const onTask = (shade: Shade, enemy: Enemy) => shade.task?.enemy === enemy.id;

/**
 * Draws a task from the five strongest enemies in reach. `safe` says whether the shade can farm one
 * (the caller has the combat odds).
 */
export function assignTask(shade: Shade, safe: (enemy: Enemy) => boolean, now: number): string | null {
  if (!skillOpen(shade, 'slayer')) return 'Complete The Gaoler’s Summons to unlock Slayer.';
  if (shade.task) return 'Finish your task first.';
  const location = locationOf(shade);
  const pool = enemies.filter(e => e.zone === location && e.level <= shade.level + 5 && slayerAllows(shade, e) && safe(e))
    .sort((a, b) => b.level - a.level).slice(0, 5);
  if (!pool.length && location !== 'temple') return 'No task is within reach here. Return to an earlier location to take a task.';
  // New shades can always take a task at the landing.
  const rng = new Rng(shade.rng);
  const enemy = pool.length ? rng.pick(pool) : enemies[0];
  const total = 12 + Math.floor(rng.float() * 19);
  shade.rng = rng.state;
  shade.task = { enemy: enemy.id, left: total, total };
  note(shade, now, 'info', `The Gaoler names your quarry: ${total} × ${enemy.name}.`);
  return null;
}

export const taskPoints = (enemy: Enemy, streak: number) => (5 + Math.floor(enemy.level / 10)) * (streak % 5 === 0 ? 3 : 1);
export const taskEssence = (enemy: Enemy) => 2 + Math.floor(enemy.level / 25);

/** Counts a kill against the task. Returns the soul essence earned when it completes the task. */
export function countKill(shade: Shade, enemy: Enemy, at: number): number {
  const task = shade.task;
  if (!task || task.enemy !== enemy.id) return 0;
  shade.slayerXp = (shade.slayerXp ?? 0) + slayerXpPerKill(enemy);
  if (--task.left > 0) return 0;
  shade.streak = (shade.streak ?? 0) + 1;
  const points = taskPoints(enemy, shade.streak);
  shade.slayerPoints = (shade.slayerPoints ?? 0) + points;
  shade.task = null;
  note(shade, at, 'rare', `Slayer task complete: ${task.total} × ${enemy.name}. +${points} Slayer points.`);
  return taskEssence(enemy);
}

/** Pays points for another task and keeps the streak. */
export function skipTask(shade: Shade): string | null {
  if (!shade.task) return 'You have no task.';
  if ((shade.slayerPoints ?? 0) < SKIP_COST) return `Skipping costs ${SKIP_COST} Slayer points.`;
  shade.slayerPoints! -= SKIP_COST;
  shade.task = null;
  return null;
}

/** Gives the task up for free and loses the streak. */
export function abandonTask(shade: Shade): string | null {
  if (!shade.task) return 'You have no task.';
  shade.task = null;
  shade.streak = 0;
  return null;
}

export interface SlayerWare { key: string; qty: number; level: number; points: number; blurb: string }

export const slayerWares: SlayerWare[] = [
  { key: 'essence', qty: 3, level: 1, points: 10, blurb: 'Three motes for quests and enchanting.' },
  { key: 'charm.hood', qty: 1, level: 5, points: 30, blurb: '+12% damage against your task enemy on hunts.' },
  { key: 'lash@3', qty: 1, level: 8, points: 45, blurb: 'A barbed lash that hits harder than a flail.' },
  { key: 'mourning@5', qty: 1, level: 12, points: 80, blurb: 'A black bow strung for wardens of the garden.' },
  { key: 'hawk@5', qty: 1, level: 10, points: 60, blurb: 'A huntsman’s visor: +6% ranged damage and 5% evasion.' },
  { key: 'relic.chain', qty: 1, level: 14, points: 120, blurb: 'A relic of the Gaoler: +4 Strength and +3 Defence.' }
];

export function buyWare(shade: Shade, key: string): string | null {
  if (!skillOpen(shade, 'slayer')) return 'Complete The Gaoler’s Summons to unlock Slayer.';
  const ware = slayerWares.find(w => w.key === key);
  if (!ware) return 'The Gaoler does not sell that.';
  if (slayerLevel(shade.slayerXp) < ware.level) return `Needs Slayer ${ware.level}.`;
  if ((shade.slayerPoints ?? 0) < ware.points) return `Needs ${ware.points} Slayer points.`;
  if (!fits(shade.pack, ware.key, ware.qty)) return 'Your pack is full.';
  shade.slayerPoints! -= ware.points;
  addItem(shade.pack, ware.key, ware.qty);
  return null;
}
