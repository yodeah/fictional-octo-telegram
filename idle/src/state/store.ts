// Saves stay on this device, in localStorage. The game ticks four times a second while open and
// catches up on return; both run the same catchUp() from rules/farm.ts.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { loadHades } from '../fight/FightView.tsx';
import { makeBots, type Bot } from '../rules/bots.ts';
import { catchUp, emptyReport, type Report } from '../rules/farm.ts';
import { momentsOf, queueMoments, type Moment } from '../rules/moments.ts';
import type { SimApi } from '../rules/pit.ts';
import { catchUpWithRaids, type RaidRecord } from '../rules/raid.ts';
import { restock } from '../rules/shop.ts';
import { nextBackup, readShade, remindDue, saveState, type SaveState } from '../rules/saveSafe.ts';
import { note, type Shade } from '../rules/shade.ts';

const KEY = 'ash-and-obol.shade.v1';
const BACKUP_KEY = 'ash-and-obol.shade.backup.v1';
const REMINDER_KEY = 'ash-and-obol.code-reminder.v1';
// A gap longer than this between ticks counts as time away and gets a summary.
const AWAY_SECONDS = 90;

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

export function load(): Shade | null {
  const raw = read(KEY);
  if (raw === null) return null;
  const shade = readShade(raw);
  if (shade) keepBackup(raw, shade);
  return shade;
}

/** Whether there is no save, a good one or one that can't be read, and the backup if so. */
export const storedSave = (): SaveState => saveState(read(KEY), read(BACKUP_KEY));

function keepBackup(raw: string, shade: Shade) {
  try {
    const backup = nextBackup(raw, shade, read(BACKUP_KEY), Date.now());
    if (backup) localStorage.setItem(BACKUP_KEY, backup);
  } catch { /* A full storage must not stop the game. */ }
}

export const codeReminderDue = (level: number) => remindDue(level, read(REMINDER_KEY), Date.now());

/** Keeps the save code note away for a while: it was dismissed, or a code was just copied. */
export function quietCodeReminder() {
  try { localStorage.setItem(REMINDER_KEY, String(Date.now())); } catch { /* The note just comes back. */ }
}

/** Set while a save code is being restored, so the running game's autosave can't overwrite it. */
let replacing = false;

/** Deleted shades. The game saves once more as it closes, which must not bring one back. */
const deleted = new WeakSet<Shade>();

export function save(shade: Shade) {
  if (replacing || deleted.has(shade)) return true;
  try { localStorage.setItem(KEY, JSON.stringify(shade)); return true; } catch { return false; }
}

/** Writes an imported shade over the save and stops every later autosave until the page reloads. */
export function replaceSave(shade: Shade) {
  try { localStorage.setItem(KEY, JSON.stringify(shade)); } catch { return false; }
  replacing = true;
  return true;
}

export function wipe(shade?: Shade) {
  if (shade) deleted.add(shade);
  localStorage.removeItem(KEY);
  localStorage.removeItem(BACKUP_KEY);
}

export interface AwayReport extends Report { raids: RaidRecord[] }

/** Folds a later absence into a report the player hasn't closed yet, so a second catch-up (a phone
 * locked again, a throttled tab) never hides what the first one found. */
export function mergeAway(a: AwayReport, b: AwayReport): AwayReport {
  const add = (x: Record<string, number>, y: Record<string, number>) => {
    const out = { ...x };
    for (const [k, n] of Object.entries(y)) out[k] = (out[k] ?? 0) + n;
    return out;
  };
  return {
    seconds: a.seconds + b.seconds, kills: a.kills + b.kills, xp: a.xp + b.xp, gold: a.gold + b.gold,
    fromLevel: a.fromLevel, toLevel: Math.max(a.toLevel, b.toLevel), points: a.points + b.points,
    drops: add(a.drops, b.drops), gathered: add(a.gathered, b.gathered), forged: add(a.forged ?? {}, b.forged ?? {}), sold: add(a.sold, b.sold),
    soldFor: a.soldFor + b.soldFor, eaten: a.eaten + b.eaten, tasks: a.tasks + b.tasks,
    stopped: b.stopped ?? a.stopped, salvaged: (a.salvaged ?? 0) + (b.salvaged ?? 0) || undefined,
    movedTo: b.movedTo ?? a.movedTo, fell: b.fell ?? a.fell,
    equipped: [...(a.equipped ?? []), ...(b.equipped ?? [])],
    raids: [...a.raids, ...b.raids]
  };
}

export interface Game {
  shade: Shade;
  now: number;
  /** False while the engine loads. Nothing catches up until then, or the time away would pass with no raids. */
  ready: boolean;
  away: AwayReport | null;
  dismissAway: () => void;
  /** Levels and finds from the open game that are still waiting to be shown, first first. */
  moments: Moment[];
  takeMoment: (moment: Moment) => void;
  /** Runs a change on the shade, saves it and redraws. Returns the action's error, if any. */
  act: (change: (shade: Shade, now: number) => string | null | void) => string | null;
}

export function useGame(shade: Shade): Game {
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const [away, setAway] = useState<AwayReport | null>(null);
  const ref = useRef(shade);
  ref.current = shade;
  // undefined while loading, null if the engine could not be loaded.
  const [sim, setSim] = useState<SimApi | null | undefined>(undefined);
  const simRef = useRef<SimApi | null>(null);
  simRef.current = sim ?? null;
  const ready = sim !== undefined;
  const botsRef = useRef<Bot[] | null>(null);
  botsRef.current ??= makeBots(shade.seed, shade.created);
  const [moments, setMoments] = useState<Moment[]>([]);
  const takeMoment = useCallback((taken: Moment) => setMoments(waiting => waiting.filter(m => m !== taken)), []);
  /** Queues what `report` brought to `after`, which stood as `before` when it began. */
  const collect = useCallback((report: Report, after: Shade, before: Pick<Shade, 'level' | 'stats'>) => {
    // The level is read off the shade itself: a raid or a run gives XP outside the report.
    const added = momentsOf({ ...report, fromLevel: before.level, toLevel: after.level }, after, before.stats);
    if (added.length) setMoments(waiting => queueMoments(waiting, added));
  }, []);

  useEffect(() => {
    let alive = true;
    // If it fails, farming still goes on, without raids.
    loadHades().then(h => { if (alive) setSim(h.Sim as unknown as SimApi); }).catch(() => { if (alive) setSim(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    // Bot raids while away (plan §5.8) need the sim and world bots.
    const catchUpNow = (now: number): AwayReport => {
      const sim = simRef.current, bots = botsRef.current;
      if (sim && bots) { const { report, raids } = catchUpWithRaids(shade, bots, now, sim); return { ...report, raids }; }
      return { ...catchUp(shade, now), raids: [] };
    };
    const tick = () => {
      const now = Date.now();
      const before = { level: shade.level, stats: { ...shade.stats } };
      const report = catchUpNow(now);
      restock(shade, now);
      if (report.stopped && !report.fell) note(shade, now, 'info', report.stopped);
      // What the away report tells is not told again as moments.
      if (report.seconds > AWAY_SECONDS || report.raids.length > 0) { setAway(open => open ? mergeAway(open, report) : report); save(shade); }
      else collect(report, shade, before);
      redraw();
    };
    tick();
    const ticker = setInterval(tick, 250);
    const saver = setInterval(() => save(shade), 5000);
    const onVisibility = () => { if (document.visibilityState === 'hidden') save(shade); else tick(); };
    const onHide = () => save(shade);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      clearInterval(ticker);
      clearInterval(saver);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      save(shade);
    };
  }, [shade, ready, collect]);

  const act = useCallback((change: (s: Shade, now: number) => string | null | void) => {
    const now = Date.now();
    const sim = simRef.current, bots = botsRef.current;
    const before = { level: ref.current.level, stats: { ...ref.current.stats } };
    const report = sim && bots ? catchUpWithRaids(ref.current, bots, now, sim).report : catchUp(ref.current, now);
    if (report.seconds <= AWAY_SECONDS) collect(report, ref.current, before);
    const next = structuredClone(ref.current);
    const error = change(next, now) ?? null;
    if (error) return error;
    if (!save(next)) return 'Could not save this action. Check your browser storage and try again.';
    // The action itself can raise the level too, as a Catacombs room or a raid does.
    if (next.level > ref.current.level) collect(emptyReport(ref.current.level), next, ref.current);
    Object.assign(ref.current, next);
    redraw();
    return error;
  }, [collect]);

  return { shade, now: Date.now(), ready, away, dismissAway: () => setAway(null), moments, takeMoment, act };
}
