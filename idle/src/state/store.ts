// Saves stay on this device, in localStorage. The game ticks four times a second while open and
// catches up on return; both run the same catchUp() from rules/farm.ts.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { loadHades } from '../fight/FightView.tsx';
import { makeBots, type Bot } from '../rules/bots.ts';
import { catchUp, stopHunt, type Report } from '../rules/farm.ts';
import { restoreLocation } from '../rules/locations.ts';
import type { SimApi } from '../rules/pit.ts';
import { catchUpWithRaids, type RaidRecord } from '../rules/raid.ts';
import { seenNow } from '../rules/seen.ts';
import { restock } from '../rules/shop.ts';
import { note, restoreTraining, stowUnqualified, type Shade } from '../rules/shade.ts';

const KEY = 'ash-and-obol.shade.v1';
// A gap longer than this between ticks counts as time away and gets a summary.
const AWAY_SECONDS = 90;

export function load(): Shade | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const shade = JSON.parse(raw) as Shade;
    if (!shade || shade.v !== 1 || typeof shade.level !== 'number') return null;
    restoreLocation(shade);
    if (restoreTraining(shade) && shade.hunt) {
      stopHunt(shade);
      note(shade, shade.lastSeen, 'info', 'Your hunt ended safely while your training was adjusted. Open Shade for a free rebuild.');
    }
    stowUnqualified(shade);
    shade.seen ??= seenNow(shade);
    return shade;
  } catch {
    return null;
  }
}

/** Set while a save code is being restored, so the running game's autosave can't overwrite it. */
let replacing = false;

export function save(shade: Shade) {
  if (replacing) return true;
  try { localStorage.setItem(KEY, JSON.stringify(shade)); return true; } catch { return false; }
}

/** Writes an imported shade over the save and stops every later autosave until the page reloads. */
export function replaceSave(shade: Shade) {
  try { localStorage.setItem(KEY, JSON.stringify(shade)); } catch { return false; }
  replacing = true;
  return true;
}

export function wipe() {
  localStorage.removeItem(KEY);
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
      const report = catchUpNow(now);
      restock(shade, now);
      if (report.stopped && !report.fell) note(shade, now, 'info', report.stopped);
      if (report.seconds > AWAY_SECONDS || report.raids.length > 0) { setAway(open => open ? mergeAway(open, report) : report); save(shade); }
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
  }, [shade, ready]);

  const act = useCallback((change: (s: Shade, now: number) => string | null | void) => {
    const now = Date.now();
    const sim = simRef.current, bots = botsRef.current;
    if (sim && bots) catchUpWithRaids(ref.current, bots, now, sim);
    else catchUp(ref.current, now);
    const next = structuredClone(ref.current);
    const error = change(next, now) ?? null;
    if (error) return error;
    if (!save(next)) return 'Could not save this action. Check your browser storage and try again.';
    Object.assign(ref.current, next);
    redraw();
    return error;
  }, []);

  return { shade, now: Date.now(), ready, away, dismissAway: () => setAway(null), act };
}
