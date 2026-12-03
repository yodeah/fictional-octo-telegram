// A looping clip of one technique or signature at work: a sample shade, in the player's own looks, fights
// an enemy in the arena and the effect fires. The clip is found once per key (rules/techniqueDemo.ts,
// rules/signatureDemo.ts) and replayed from just before it. It is for show and never changes the save.

import { useEffect, useRef } from 'react';
import { claimArena, loadHades, showArena, type Duel } from '../fight/FightView.tsx';
import type { Appearance } from '../rules/appearance.ts';
import type { LineupSlot } from '../rules/build.ts';
import type { MilestoneId } from '../rules/milestones.ts';
import { DEMO_MAP, demoSlots, findDemo, type DemoSim } from '../rules/techniqueDemo.ts';

const STEP = 1 / 60;
interface Clip { seed: number; at: number; start: number; end: number }
const found = new Map<string, Clip>();
// The beat around the effect plays slower so its start can be seen.
const SLOW = .4, NORMAL = .85, HOLD = .6;
// Review aid: with ?still in the URL a clip stops this long after its effect fires, so art can be
// compared across techniques and weapons at the same moment.
const STILL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('still') ? .18 : null;

export function TechniqueDemo({ id, appearance, name }: { id: MilestoneId; appearance: Appearance; name: string }) {
  return <ArenaClip clipKey={`technique:${id}`} find={sim => findDemo(sim, id)} slots={() => demoSlots(id, appearance, name)}
    appearanceKey={JSON.stringify(appearance) + name} label="A looping demonstration of the technique in the arena" />;
}

/** Plays the clip `find` locates, with the fighters `slots` stages, on the shared arena canvas. */
export function ArenaClip({ clipKey, find, slots: stage, appearanceKey, label }: {
  clipKey: string; find: (sim: DemoSim) => Clip; slots: () => LineupSlot[]; appearanceKey: string; label: string;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true, frame = 0;
    const arena = claimArena();
    loadHades().then(({ Sim, Render }) => {
      if (!alive) return;
      const sim = Sim as unknown as DemoSim;
      let demo = found.get(clipKey);
      if (!demo) { demo = find(sim); found.set(clipKey, demo); }
      const clip = demo;
      const slots = stage();
      let duel!: Duel, last = 0, hold = 0;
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
      if (STILL !== null && host.current && arena.owns()) {
        // Review stills don't wait on animation frames (a hidden window barely runs them): step straight
        // to the moment, drawing the last stretch so the camera and effects arrive as they would live.
        showArena(host.current, Render);
        while (duel.time < clip.at + STILL && duel.winner === null) {
          Sim.step(duel, STEP);
          for (const e of duel.events) Render.onEvent(e, duel);
          duel.events.length = 0;
          if (duel.time > clip.at - 1.5) Render.draw(duel, STEP);
        }
        Render.draw(duel, 0);
        host.current.dataset.frozen = 'true';
      }
      let accumulator = 0;
      const tick = (now: number) => {
        if (!alive || !host.current) return;
        frame = requestAnimationFrame(tick);
        if (!arena.owns()) { last = 0; return; }
        showArena(host.current, Render);
        const real = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0;
        last = now;
        let dt = 0;
        if (STILL !== null && duel.time >= clip.at + STILL) {
          // Frozen for review: drawn, never stepped, and marked so a capture script can wait for it.
          host.current.dataset.frozen = 'true';
        } else if (duel.time >= clip.end) {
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
    // find and stage change identity every render; clipKey and appearanceKey say when they matter.
  }, [clipKey, appearanceKey]);

  return <div className="arena-host technique-arena" ref={host} role="img" aria-label={label} />;
}
