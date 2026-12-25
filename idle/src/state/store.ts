// Saves stay on this device, in localStorage. The game ticks four times a second while open and
// catches up on return; both run the same catchUp() from rules/farm.ts.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { browserClock, browserSlots } from '../adapters/browser.ts';
import { createSaves } from '../application/saves.ts';
import { AWAY_SECONDS, type LegacyAction } from '../application/session.ts';
import { loadHades } from '../fight/FightView.tsx';
import { mergeAway, type AwayReport } from '../rules/away.ts';
import { makeBots, type Bot } from '../rules/bots.ts';
import { catchUp, emptyReport, type Report } from '../rules/farm.ts';
import { momentsOf, queueMoments, type Moment } from '../rules/moments.ts';
import type { SimApi } from '../rules/pit.ts';
import { catchUpWithRaids } from '../rules/raid.ts';
import { restock } from '../rules/shop.ts';
import { copyShade, note, type Shade } from '../rules/shade.ts';

export const { load, storedSave, save, replaceSave, wipe, codeReminderDue, quietCodeReminder } =
  createSaves(browserSlots, browserClock);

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
  act: (change: LegacyAction) => string | null;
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
    loadHades().then(h => { if (alive) setSim(h.Sim); }).catch(() => { if (alive) setSim(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    // Bot raids while away (plan §5.8) need the sim and world bots.
    const catchUpNow = (now: number): AwayReport => {
      const sim = simRef.current, bots = botsRef.current;
      const purseBefore = shade.purse;
      if (sim && bots) { const { report, raids } = catchUpWithRaids(shade, bots, now, sim); return { ...report, raids, purseBefore }; }
      return { ...catchUp(shade, now), raids: [], purseBefore };
    };
    const tick = () => {
      const now = browserClock();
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

  const act = useCallback((change: LegacyAction) => {
    const now = browserClock();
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
    copyShade(ref.current, next);
    redraw();
    return error;
  }, [collect]);

  return { shade, now: browserClock(), ready, away, dismissAway: () => setAway(null), moments, takeMoment, act };
}
