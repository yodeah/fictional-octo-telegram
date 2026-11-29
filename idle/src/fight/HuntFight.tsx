// The live hunt: a small arena bout that follows the hunt's kill timer (rules/huntBout.ts). A new
// bout starts with each kill. The time shown comes from the save, so opening it full screen or
// coming back to the tab picks up where the hunt is.

import { useEffect, useRef } from 'react';
import { enemyFighter, lineup, shadeFighter } from '../rules/build.ts';
import type { Enemy } from '../rules/enemies.ts';
import { boutTime, planBout, type HuntBout } from '../rules/huntBout.ts';
import type { SimApi } from '../rules/pit.ts';
import { hash } from '../rules/rng.ts';
import type { Shade } from '../rules/shade.ts';
import { claimArena, loadHades, showArena, type Duel } from './FightView.tsx';

const STEP = 1 / 60;
const FADE = .35; // seconds the picture takes to fade between one bout and the next

export function HuntFight({ shade, enemy, ttk, cycle }: { shade: Shade; enemy: Enemy; ttk: number; cycle: number }) {
  const host = useRef<HTMLDivElement>(null);
  const timing = useRef({ ttk, cycle });
  timing.current = { ttk, cycle };

  useEffect(() => {
    let alive = true, frame = 0, kills = -1;
    let duel: Duel | null = null, bout: HuntBout | null = null;
    const arena = claimArena();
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
          bout = planBout(Sim as unknown as SimApi, lineup(shadeFighter(shade), enemyFighter(enemy)), seed, enemy.zone);
          duel = Sim.createBattle(bout.slots, bout.seed, enemy.zone);
          Render.reset();
        }
        const target = boutTime(t, ttk, bout.kill);
        // Far behind (just opened, or the tab was hidden): run up to now without drawing it.
        while (duel.time < target - .5) {
          Sim.step(duel, STEP);
          for (const e of duel.events) if (e.type === 'death') Render.onEvent(e, duel);
          duel.events.length = 0;
        }
        let dt = 0;
        while (duel.time + STEP <= target) {
          Sim.step(duel, STEP);
          dt += STEP;
          for (const e of duel.events) Render.onEvent(e, duel);
          duel.events.length = 0;
        }
        Render.draw(duel, dt);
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
