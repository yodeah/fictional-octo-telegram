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
import { huntClock, playHunt } from './hitStop.ts';

const FADE = .35; // seconds the picture takes to fade between one bout and the next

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
        // The save ticks four times a second; the time since the last tick keeps the motion even.
        const t = Math.min(cycle, shade.carry + Math.min(1, Math.max(0, (Date.now() - shade.lastSeen) / 1000)));
        if (!duel || !bout || shade.kills !== kills) {
          kills = shade.kills;
          const seed = hash(`${shade.seed}:hunt:${enemy.id}:${kills}`) >>> 0;
          bout = planBout(Sim, lineup(shadeFighter(shade), enemyFighter(enemy)), seed, enemy.zone);
          duel = Sim.createBattle(bout.slots, bout.seed, enemy.zone);
          clock = huntClock();
          Render.reset();
        }
        const current = duel;
        const dt = playHunt(Sim, current, bout.kill, clock, t, ttk, !reduced, e => Render.onEvent(e, current));
        Render.draw(current, dt);
        host.current.style.opacity = reduced ? '1' : String(Math.max(0, Math.min(1, t / FADE, (cycle - t) / FADE)));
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
