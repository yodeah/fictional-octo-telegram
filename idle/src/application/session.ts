import type { AwayReport } from '../rules/away.ts';
import type { Shade } from '../rules/shade.ts';

/** A gap strictly longer than this gets an away report. */
export const AWAY_SECONDS = 90;

/** The browser samples the clock once and passes that time through the operation. */
export type Clock = () => number;
export type WriteSave = (shade: Readonly<Shade>) => boolean;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
export type Action<T> = (draft: Shade, now: number) => Result<T>;

/** The existing React callback remains available while callers switch to typed results. */
export type LegacyAction = (draft: Shade, now: number) => string | null | void;

/** A session owns one live shade. A failed action keeps elapsed time and discards the draft. */
export interface Session {
  readonly shade: Readonly<Shade>;
  tick: (now: number) => AwayReport;
  execute: <T>(now: number, action: Action<T>) => Result<T>;
}
