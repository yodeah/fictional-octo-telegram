// A looping clip of one technique at work: a sample shade, in the player's own looks, fights an enemy
// in the arena and the technique fires. The clip is found once per technique (rules/techniqueDemo.ts)
// and replayed from just before it. It is for show and never changes the save.

import { useEffect, useRef } from 'react';
import { claimArena, loadHades, showArena, type Duel } from '../fight/FightView.tsx';
import type { Appearance } from '../rules/appearance.ts';
import type { MilestoneId } from '../rules/milestones.ts';
import { DEMO_MAP, demoSlots, findDemo, type Demo, type DemoSim } from '../rules/techniqueDemo.ts';

const STEP = 1 / 60;
const found = new Map<MilestoneId, Demo>();
// The beat around the technique plays slower so its start can be seen.
const SLOW = .4, NORMAL = .85, HOLD = .6;

export function TechniqueDemo({ id, appearance, name }: { id: MilestoneId; appearance: Appearance; name: string }) {
  const host = useRef<HTMLDivElement>(null);
  const appearanceKey = JSON.stringify(appearance);

  useEffect(() => {
    let alive = true, frame = 0;
    const arena = claimArena();
    loadHades().then(({ Sim, Render }) => {
      if (!alive) return;
      const sim = Sim as unknown as DemoSim;
      let demo = found.get(id);
      if (!demo) { demo = findDemo(sim, id); found.set(id, demo); }
      const clip = demo;
      const slots = demoSlots(id, JSON.parse(appearanceKey) as Appearance, name);
      let duel: Duel, last = 0, hold = 0;
      const restart = () => {
        duel = Sim.createBattle(slots, clip.seed, DEMO_MAP);
        Render.reset();
        // Run up to the start of the clip without drawing it.
        while (duel.time < clip.start && duel.winner === null) {
          Sim.step(duel, STEP);
          for (const e of duel.events) if (e.type === 'death') Render.onEvent(e, duel);
          duel.events.length = 0;
        }
        hold = 0;
      };
      restart();
      let accumulator = 0;
      const tick = (now: number) => {
        if (!alive || !host.current) return;
        frame = requestAnimationFrame(tick);
        if (!arena.owns()) { last = 0; return; }
        showArena(host.current, Render);
        const real = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0;
        last = now;
        let dt = 0;
        if (duel.time >= clip.end) {
          if ((hold += real) > HOLD) { restart(); accumulator = 0; }
        } else {
          dt = real * (Math.abs(duel.time - clip.at) < .6 ? SLOW : NORMAL);
          accumulator += dt;
          while (accumulator >= STEP) {
            Sim.step(duel, STEP);
            accumulator -= STEP;
            for (const e of duel.events) Render.onEvent(e, duel);
            duel.events.length = 0;
          }
        }
        Render.draw(duel, dt);
      };
      frame = requestAnimationFrame(tick);
    }).catch(error => console.error(error));
    return () => { alive = false; cancelAnimationFrame(frame); arena.release(host.current); };
  }, [id, appearanceKey, name]);

  return <div className="arena-host technique-arena" ref={host} role="img" aria-label="A looping demonstration of the technique in the arena" />;
}
