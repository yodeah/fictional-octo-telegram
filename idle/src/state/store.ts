// Saves stay on this device, in localStorage. The game ticks four times a second while open and
// catches up on return; application/session.ts decides what each does. This wires it to React.

import { useEffect, useReducer, useRef, useState } from 'react';
import { browserClock, browserSlots } from '../adapters/browser.ts';
import { createSaves } from '../application/saves.ts';
import { createSession, type Action, type Result, type Session } from '../application/session.ts';
import { loadHades } from '../fight/FightView.tsx';
import type { AwayReport } from '../rules/away.ts';
import type { Moment } from '../rules/moments.ts';
import type { SimApi } from '../rules/arena/index.ts';
import type { Shade } from '../rules/shade.ts';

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
  act: Session['act'];
  /** `act` with a typed result: the value once saved, or why not. */
  execute: <T>(action: Action<T>) => Result<T>;
}

export function useGame(shade: Shade): Game {
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  // undefined while loading, null if the engine could not be loaded.
  const [sim, setSim] = useState<SimApi | null | undefined>(undefined);
  const simRef = useRef(sim);
  simRef.current = sim;
  const held = useRef<Session | null>(null);
  if (held.current?.shade !== shade) {
    held.current = createSession(shade, { clock: browserClock, write: save, engine: () => simRef.current, changed: redraw });
  }
  const session = held.current;
  const { ready, away, moments, dismissAway, takeMoment, act } = session;

  useEffect(() => {
    let alive = true;
    // If it fails, farming still goes on, without raids.
    loadHades().then(h => { if (alive) setSim(h.Sim); }).catch(() => { if (alive) setSim(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const tick = () => { session.tick(browserClock()); };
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
  }, [shade, session, ready]);

  const execute: Game['execute'] = action => session.execute(browserClock(), action);

  return { shade, now: browserClock(), ready, away, dismissAway, moments, takeMoment, act, execute };
}
