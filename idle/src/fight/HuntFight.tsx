// The live hunt: a small arena bout that follows the hunt's kill timer (rules/huntBout.ts). A new
// bout starts with each kill. The time shown comes from the save, so opening it full screen or
// coming back to the tab picks up where the hunt is. Heavy blows stop the picture as in a watched
// bout, and it catches up (hitStop.ts).

import { useEffect, useRef } from 'react';
import { enemyFighter, lineup, shadeFighter } from '../rules/build.ts';
import type { Enemy } from '../rules/enemies.ts';
import { planBout, type HuntBout } from '../rules/huntBout.ts';
import { hash } from '../rules/rng.ts';
import type { Shade } from '../rules/shade.ts';
import { loadHades, type Duel } from '../adapters/arena.ts';
import { claimArena, showArena } from './FightView.tsx';
import { flatPicture, huntClock, playHunt } from './hitStop.ts';

const FADE = .35; // seconds the picture takes to fade between one bout and the next

/** How far into its cycle the hunt is. The save ticks four times a second; the time since the last tick keeps the motion even. */
export const cycleTime = (shade: Shade, cycle: number) => Math.min(cycle, shade.carry + Math.min(1, Math.max(0, (Date.now() - shade.lastSeen) / 1000)));
/** How much of the picture there is to see: it goes dark between two bouts. */
export const faded = (t: number, cycle: number) => Math.max(0, Math.min(1, t / FADE, (cycle - t) / FADE));
/** The seed of the bout shown for a kill. */
export const huntSeed = (shade: Shade, enemy: Enemy, kills: number) => hash(`${shade.seed}:hunt:${enemy.id}:${kills}`) >>> 0;

export function HuntFight({ shade, enemy, ttk, cycle }: { shade: Shade; enemy: Enemy; ttk: number; cycle: number }) {
  const host = useRef<HTMLDivElement>(null);
  const timing = useRef({ ttk, cycle });
  timing.current = { ttk, cycle };

  useEffect(() => {
    let alive = true, frame = 0, kills = -1;
    let duel: Duel | null = null, bout: HuntBout | null = null, clock = huntClock();
    const arena = claimArena(true);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    loadHades().then(({ Sim, Render }) => {
      const draw = () => {
        if (!alive || !host.current) return;
        frame = requestAnimationFrame(draw);
        // A watched bout on top has the arena; this one catches up when it gets it back.
        if (!arena.owns()) return;
        showArena(host.current, Render);
        const { ttk, cycle } = timing.current;
        const t = cycleTime(shade, cycle);
        if (!duel || !bout || shade.kills !== kills) {
          kills = shade.kills;
          bout = planBout(Sim, lineup(shadeFighter(shade), enemyFighter(enemy)), huntSeed(shade, enemy, kills), enemy.zone);
          duel = Sim.createBattle(bout.slots, bout.seed, enemy.zone);
          clock = huntClock();
          Render.reset();
        }
        const current = duel;
        const dt = playHunt(flatPicture(Sim, current, e => Render.onEvent(e, current)), bout.kill, clock, t, ttk, !reduced);
        Render.draw(current, dt);
        host.current.style.opacity = reduced ? '1' : String(faded(t, cycle));
      };
      if (alive) draw();
    }).catch(error => console.error(error));
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      arena.release(host.current);
    };
  }, [shade, enemy]);

  return <div className="arena-host hunt-arena" ref={host} />;
}
