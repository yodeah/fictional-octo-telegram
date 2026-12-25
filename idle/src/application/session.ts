// The open game's decisions, with no React or browser: when time catches up, what gets told as an away
// report or as moments, and when a change to the shade is committed. state/store.ts wires it to both.

import { mergeAway, type AwayReport } from '../rules/away.ts';
import { makeBots } from '../rules/bots.ts';
import { catchUp, emptyReport, type Report } from '../rules/farm.ts';
import { momentsOf, queueMoments, type Moment } from '../rules/moments.ts';
import type { SimApi } from '../rules/arena/index.ts';
import { catchUpWithRaids, type RaidRecord } from '../rules/raid.ts';
import { restock } from '../rules/shop.ts';
import { copyShade, note, type Shade } from '../rules/shade.ts';

/** A gap strictly longer than this gets an away report. */
export const AWAY_SECONDS = 90;

const SAVE_FAILED = 'Could not save this action. Check your browser storage and try again.';

/** The browser samples the clock once and passes that time through the operation. */
export type Clock = () => number;
export type WriteSave = (shade: Readonly<Shade>) => boolean;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
export type Action<T> = (draft: Shade, now: number) => Result<T>;

export const done: Result<null> = { ok: true, value: null };
/** A rule's answer, null or why it refused, as a result. */
export const outcome = (error: string | null): Result<null> => error === null ? done : { ok: false, error };

/** The existing React callback remains available while callers switch to typed results. */
export type LegacyAction = (draft: Shade, now: number) => string | null | void;

export interface SessionPorts {
  clock: Clock;
  write: WriteSave;
  /** The arena sim: undefined while it loads, null if it could not be loaded. */
  engine: () => SimApi | null | undefined;
  /** Something a screen shows has changed. */
  changed: () => void;
}

/** A session owns one live shade. A failed action keeps elapsed time and discards the draft. */
export interface Session {
  readonly shade: Readonly<Shade>;
  /** False while the engine loads. */
  readonly ready: boolean;
  /** What the absences not yet dismissed brought. */
  readonly away: AwayReport | null;
  /** Levels and finds still waiting to be shown, first first. */
  readonly moments: Moment[];
  /**
   * The open game's own catch-up: it also restocks, notes why a hunt stopped and reports absences.
   * Nothing happens before the session is ready, or the time away would pass with no raids.
   */
  tick: (now: number) => AwayReport;
  /** Catches up, runs `action` on a copy and commits it only once the copy is saved. */
  execute: <T>(now: number, action: Action<T>) => Result<T>;
  /** `execute` at the clock's time, for callers that answer with an error string. */
  act: (change: LegacyAction) => string | null;
  dismissAway: () => void;
  takeMoment: (moment: Moment) => void;
}

export function createSession(shade: Shade, { clock, write, engine, changed }: SessionPorts): Session {
  const bots = makeBots(shade.seed, shade.created);
  let away: AwayReport | null = null;
  let moments: Moment[] = [];

  /** Queues what `report` brought to `after`, which stood as `before` when it began. */
  const collect = (report: Report, after: Shade, before: Pick<Shade, 'level' | 'stats'>) => {
    // The level is read off the shade itself: a raid or a run gives XP outside the report.
    const added = momentsOf({ ...report, fromLevel: before.level, toLevel: after.level }, after, before.stats);
    if (!added.length) return;
    moments = queueMoments(moments, added);
    changed();
  };
  const standing = () => ({ level: shade.level, stats: { ...shade.stats } });

  /** Brings the shade to `now`. Bot raids while away (plan §5.8) need the sim. */
  const advance = (now: number): { report: Report; raids: RaidRecord[] } => {
    const sim = engine();
    return sim ? catchUpWithRaids(shade, bots, now, sim) : { report: catchUp(shade, now), raids: [] };
  };

  const execute = <T>(now: number, action: Action<T>): Result<T> => {
    const before = standing();
    const { report } = advance(now);
    if (report.seconds <= AWAY_SECONDS) collect(report, shade, before);
    const next = structuredClone(shade);
    const result = action(next, now);
    if (!result.ok) return result;
    if (!write(next)) return { ok: false, error: SAVE_FAILED };
    // The action itself can raise the level too, as a Catacombs room or a raid does.
    if (next.level > shade.level) collect(emptyReport(shade.level), next, shade);
    copyShade(shade, next);
    changed();
    return result;
  };

  return {
    shade,
    get ready() { return engine() !== undefined; },
    get away() { return away; },
    get moments() { return moments; },
    tick: now => {
      const purseBefore = shade.purse;
      if (engine() === undefined) return { ...emptyReport(shade.level), raids: [], purseBefore };
      const before = standing();
      const caught = advance(now);
      const report: AwayReport = { ...caught.report, raids: caught.raids, purseBefore };
      restock(shade, now);
      if (report.stopped && !report.fell) note(shade, now, 'info', report.stopped);
      // What the away report tells is not told again as moments.
      if (report.seconds > AWAY_SECONDS || report.raids.length > 0) {
        away = away ? mergeAway(away, report) : report;
        write(shade);
      } else collect(report, shade, before);
      changed();
      return report;
    },
    execute,
    act: change => {
      // An empty string is not a refusal: the change is saved and the string handed back.
      let answer: string | null = null;
      const result = execute(clock(), (draft, now) => {
        answer = change(draft, now) ?? null;
        return answer ? { ok: false, error: answer } : { ok: true, value: null };
      });
      return result.ok ? answer : result.error;
    },
    dismissAway: () => {
      if (!away) return;
      away = null;
      changed();
    },
    takeMoment: taken => {
      moments = moments.filter(m => m !== taken);
      changed();
    }
  };
}
