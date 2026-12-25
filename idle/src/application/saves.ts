// The one save and the slots beside it, over whatever storage and clock the caller wires in.

import { nextBackup, readShade, remindDue, saveState, type SaveState } from '../rules/saveSafe.ts';
import type { Shade } from '../rules/shade.ts';
import type { Clock, WriteSave } from './session.ts';

const KEY = 'ash-and-obol.shade.v1';
const BACKUP_KEY = 'ash-and-obol.shade.backup.v1';
const REMINDER_KEY = 'ash-and-obol.code-reminder.v1';

/** Named text slots. Any call may throw when the storage behind them can't be reached or is full. */
export interface Slots {
  /** Null when the slot is empty. */
  read: (key: string) => string | null;
  write: (key: string, value: string) => void;
  remove: (key: string) => void;
}

export interface Saves {
  /** The stored shade, or null if there is none that reads. A good one also refreshes the backup. */
  load: () => Shade | null;
  /** Whether there is no save, a good one or one that can't be read, and the backup if so. */
  storedSave: () => SaveState;
  /** False only if the write failed. A replaced or deleted shade is skipped and counts as done. */
  save: WriteSave;
  /** Writes an imported shade over the save and stops every later autosave until the page reloads. */
  replaceSave: WriteSave;
  /** Removes the save and its backup. Throws if the storage refuses. */
  wipe: (shade?: Shade) => void;
  codeReminderDue: (level: number) => boolean;
  /** Keeps the save code note away for a while: it was dismissed, or a code was just copied. */
  quietCodeReminder: () => void;
}

/** One per page load: it remembers what this page has replaced or deleted. */
export function createSaves(slots: Slots, clock: Clock): Saves {
  const read = (key: string) => { try { return slots.read(key); } catch { return null; } };

  const keepBackup = (raw: string, shade: Shade) => {
    try {
      const backup = nextBackup(raw, shade, read(BACKUP_KEY), clock());
      if (backup) slots.write(BACKUP_KEY, backup);
    } catch { /* A full storage must not stop the game. */ }
  };

  const write: WriteSave = shade => {
    try { slots.write(KEY, JSON.stringify(shade)); return true; } catch { return false; }
  };

  /** Set while a save code is being restored, so the running game's autosave can't overwrite it. */
  let replacing = false;
  /** Deleted shades. The game saves once more as it closes, which must not bring one back. */
  const deleted = new WeakSet<Shade>();

  return {
    load: () => {
      const raw = read(KEY);
      if (raw === null) return null;
      const shade = readShade(raw);
      if (shade) keepBackup(raw, shade);
      return shade;
    },
    storedSave: () => saveState(read(KEY), read(BACKUP_KEY)),
    save: shade => replacing || deleted.has(shade) || write(shade),
    replaceSave: shade => {
      if (!write(shade)) return false;
      replacing = true;
      return true;
    },
    wipe: shade => {
      if (shade) deleted.add(shade);
      slots.remove(KEY);
      slots.remove(BACKUP_KEY);
    },
    codeReminderDue: level => remindDue(level, read(REMINDER_KEY), clock()),
    quietCodeReminder: () => {
      try { slots.write(REMINDER_KEY, String(clock())); } catch { /* The note just comes back. */ }
    }
  };
}
