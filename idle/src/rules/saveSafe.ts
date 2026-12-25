// Keeping the one save safe: reading its text, telling a missing save from a damaged one, the daily
// backup copy and the reminder to copy a save code. Everything takes strings, so no browser is needed.

import { stopHunt } from './farm.ts';
import { restoreLocation } from './locations.ts';
import { seenNow } from './seen.ts';
import { note, restoreTraining, stowUnqualified, type Shade } from './shade.ts';

const DAY = 24 * 3600 * 1000;
export const REMIND_LEVEL = 10;
export const REMIND_EVERY = 14 * DAY;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isShade(value: unknown): value is Shade {
  return record(value) && value.v === 1 && typeof value.name === 'string'
    && Number.isFinite(value.level) && Number.isFinite(value.purse)
    && record(value.stats) && record(value.pack) && record(value.equip);
}

/** Restore a fresh candidate before exposing it to a caller that can replace the save. */
export function decodeShade(raw: string): Shade | 'malformed' | 'incomplete' {
  let shade: unknown;
  try { shade = JSON.parse(raw); } catch { return 'malformed'; }
  try {
    if (!isShade(shade)) return 'incomplete';
    restoreLocation(shade);
    if (restoreTraining(shade) && shade.hunt) {
      stopHunt(shade);
      note(shade, shade.lastSeen, 'info', 'Your hunt ended safely while your training was adjusted. Open Shade for a free rebuild.');
    }
    stowUnqualified(shade);
    shade.seen ??= seenNow(shade);
    return shade;
  } catch {
    return 'incomplete';
  }
}

/** The shade in a stored save, brought up to date, or null if the text can't be read. */
export function readShade(raw: string): Shade | null {
  const result = decodeShade(raw);
  return typeof result === 'string' ? null : result;
}

export interface Backup { at: number; shade: Shade }

/** The backup copy, `{ at, save }`, if it reads properly. */
export function readBackup(raw: string | null): Backup | null {
  if (raw === null) return null;
  try {
    const { at, save } = JSON.parse(raw) as { at: number; save: unknown };
    const shade = typeof at === 'number' ? readShade(JSON.stringify(save)) : null;
    return shade ? { at, shade } : null;
  } catch {
    return null;
  }
}

export type SaveState =
  | { state: 'none' }
  | { state: 'ok'; shade: Shade }
  | { state: 'damaged'; raw: string; backup: Backup | null };

export function saveState(raw: string | null, backupRaw: string | null): SaveState {
  if (raw === null) return { state: 'none' };
  const shade = readShade(raw);
  return shade ? { state: 'ok', shade } : { state: 'damaged', raw, backup: readBackup(backupRaw) };
}

/** The new backup to write for a save that has just loaded, or null if the one held will do. A copy
 * a day old, unreadable or of another gladiator is replaced. */
export function nextBackup(raw: string, shade: Shade, held: string | null, now: number): string | null {
  const old = readBackup(held);
  if (old && old.shade.created === shade.created && now - old.at < DAY && now >= old.at) return null;
  return `{"at":${now},"save":${raw}}`;
}

/** Whether Hunt asks for a save code. `quietSince` is when the note was last dismissed or a code copied. */
export function remindDue(level: number, quietSince: string | null, now: number): boolean {
  return level >= REMIND_LEVEL && !(now - Number(quietSince ?? -Infinity) < REMIND_EVERY);
}
