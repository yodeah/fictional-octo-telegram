// Hit stops: a beat of stillness sells a heavy contact. Watched bouts and the live hunt share these
// rules. The hunt's time belongs to the save, so there the picture holds, then runs a little fast
// until it has caught up, and it is home again before the kill.

import { boutTime } from '../rules/huntBout.ts';
import type { Duel, SimEvent } from '../adapters/arena.ts';

const STEP = 1 / 60;
/** How much faster the hunt's picture runs while it catches up. */
export const BOOST = 1.3;
/** The most seconds the hunt's picture may trail the save, so stops never pile up. */
export const MOST_BEHIND = .15;
// A gap this long between frames means far behind: just opened, a hidden tab, a bout on top.
const FAR = .25;

/** A catacomb pack: stopping on every blow would stutter, so the kills carry the weight. */
export const isPack = (duel: Duel) => duel.fighters.some(f => f.kit?.monster);

/** Seconds of stillness after an event. `last` marks the death that settles the bout. */
export function hitStop(e: SimEvent, pack: boolean, last: boolean): number {
  if (e.type === 'hit') return pack ? 0 : e.heavy ? .08 : e.critical ? .055 : .02;
  if (e.type === 'block') return e.perfect ? .07 : 0;
  if (e.type === 'parry') return .05;
  if (e.type === 'death') return last ? .14 : pack ? .07 : 0;
  return 0;
}

/** The hunt's picture against the save: `now` and `at` are seconds into the cycle, in the save and
 * on screen, and `stop` is what is left of a hit stop. */
export interface HuntClock { now: number; at: number; stop: number }
export const huntClock = (): HuntClock => ({ now: -Infinity, at: 0, stop: 0 });

/** Moves the picture on to the save's moment `t`. True if it was far behind and jumped there. */
function moveClock(clock: HuntClock, t: number, ttk: number): boolean {
  let passed = t - clock.now;
  clock.now = t;
  if (passed > FAR || passed < -FAR) {
    clock.at = t;
    clock.stop = 0;
    return true;
  }
  passed = Math.max(0, passed);
  // Nothing holds the picture past the kill, even if the time to kill just got shorter.
  if (t >= ttk && clock.at < ttk) clock.stop = 0;
  const running = Math.max(0, passed - clock.stop);
  clock.stop = clock.stop - passed > 1e-6 ? clock.stop - passed : 0;
  // Before the kill the picture never trails by more than the speed-up can still make good.
  const least = t < ttk ? t - (ttk - t) * (BOOST - 1) : ttk;
  clock.at = Math.min(t, Math.max(clock.at + running * BOOST, least));
  return false;
}

/** Holds the picture, unless that would leave it too far behind or make the kill late. */
function holdClock(clock: HuntClock, stop: number, ttk: number, killed: boolean) {
  const behind = clock.now - clock.at + stop;
  if (behind > MOST_BEHIND) return;
  if (!killed && clock.now + stop + behind / (BOOST - 1) > ttk) return;
  clock.stop = stop;
}

/** A hunt's bout as the clock sees it, in 2D or 3D. */
export interface HuntPicture {
  readonly time: number;
  readonly winner: number | null;
  /** One step on, and for how long the picture stands still for it. `seen` is false while it runs unseen. */
  step: (seen: boolean) => number;
}

/** The 2D arena's bout as such a picture. `show` hears what happens; of what runs unseen only the falls. */
export const flatPicture = (sim: { step(duel: Duel, dt: number): void }, duel: Duel, show: (e: SimEvent) => void): HuntPicture => ({
  get time() { return duel.time; },
  get winner() { return duel.winner; },
  step(seen) {
    let stop = 0;
    sim.step(duel, STEP);
    for (const e of duel.events) {
      if (seen || e.type === 'death') show(e);
      if (seen) stop = Math.max(stop, hitStop(e, isPack(duel), e.type === 'death' && duel.winner !== null));
    }
    duel.events.length = 0;
    return stop;
  }
});

/**
 * Runs the hunt's bout up to the moment to show, `t` seconds into a cycle whose kill lands at `ttk`.
 * `kill` is when the bout's enemy falls, and `rates` how far the bout may be slowed or hurried. Returns the bout seconds to animate in this frame.
 */
export function playHunt(picture: HuntPicture, kill: number, clock: HuntClock, t: number, ttk: number, stops: boolean, rates?: [number, number]): number {
  const far = moveClock(clock, t, ttk);
  const target = boutTime(clock.at, ttk, kill, rates);
  // Far behind: run up to now without drawing it.
  while (picture.time < target - .5) picture.step(false);
  let dt = 0;
  // A stop leaves the picture on the step that struck.
  while (!clock.stop && picture.time + STEP <= target) {
    const stop = picture.step(true);
    dt += STEP;
    if (stop && stops && !far) holdClock(clock, stop, ttk, picture.winner !== null);
  }
  return dt;
}
