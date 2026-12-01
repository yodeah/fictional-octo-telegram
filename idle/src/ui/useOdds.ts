// Runs the Gloam's practice bouts one at a time, so the screen stays responsive meanwhile.

import { useEffect, useRef, useState } from 'react';
import { loadHades } from '../fight/FightView.tsx';
import type { BotView } from '../rules/bots.ts';
import { TRIAL_BOUTS, trialBout, trialSlots } from '../rules/odds.ts';
import type { SimApi } from '../rules/pit.ts';
import type { Shade } from '../rules/shade.ts';

/** Practice wins by bot id, filled in as they are fought. */
export function useOdds(shade: Shade, targets: BotView[]): Record<number, number> {
  // Keyed by both builds, so new gear, a level or a spent point fights the trials again.
  const cache = useRef(new Map<string, number>()).current;
  const [, redraw] = useState(0);
  const keys = targets.map(v => JSON.stringify(trialSlots(shade, v)));
  const wanted = keys.join('|');

  useEffect(() => {
    let alive = true;
    (async () => {
      const sim = (await loadHades()).Sim as unknown as SimApi;
      for (const [n, v] of targets.entries()) {
        if (cache.has(keys[n])) continue;
        let wins = 0;
        for (let i = 0; i < TRIAL_BOUTS; i++) {
          await new Promise(next => setTimeout(next, 0));
          if (!alive) return;
          if (trialBout(sim, shade, v, i)) wins++;
        }
        cache.set(keys[n], wins);
        redraw(x => x + 1);
      }
    })().catch(() => { /* No engine, no odds. */ });
    return () => { alive = false; };
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps

  return Object.fromEntries(targets.flatMap((v, n) => cache.has(keys[n]) ? [[v.bot.id, cache.get(keys[n])!]] : []));
}
