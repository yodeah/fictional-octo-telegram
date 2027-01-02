// Shows one bout in the arena renderer. The sim and renderer are the plain engine scripts
// in public/engine/, loaded by adapters/arena.ts. There is one canvas for the whole page: HadesRender.init adds
// a resize listener, so it runs once, and the canvas moves into whichever FightView is showing.
// React renders only the empty host and the HUD frame; the loop updates both by hand.

import { memo, useEffect, useRef, type DependencyList, type RefObject } from 'react';
import { loadHades, type ArenaEngine, type Duel, type Renderer, type SimFighterState } from '../adapters/arena.ts';
import { runToEnd, terminalOutcome } from '../rules/arena/index.ts';
import type { LineupSlot } from '../rules/build.ts';
import { hitStop, isPack } from './hitStop.ts';

// state/store.ts still takes the loader from here.
export { loadHades };

const STEP = 1 / 60;
// A bout that runs this long without a winner is called a draw.
const LIMIT = 150;
// After the last fall the picture keeps going this long before the result is reported, and stops
// this long after that to save the battery.
const SETTLE = 1.6, IDLE = 5;
// A staged bout: seconds to walk in and to introduce the boss, and how far the walk is.
const ENTER = .45, INTRO = 2, STRIDE = 3.5;
// Until the first blow lands, the two sides close this much faster.
const APPROACH = 1.8;
// The arena's running stride (sprites-kit.js strideLength).
const STEP_LENGTH = 2.1;

let canvas: HTMLCanvasElement | null = null;

// Only the top claim has the arena: a watched bout opened over the live hunt takes it, and
// the hunt takes it back on close.
const claims: { under: boolean }[] = [];
/** The 3D hunt has its own canvas and pauses only for a watched bout above it. */
export const watchedBoutOpen = () => claims.some(claim => !claim.under);

/** `under` puts the claim below the others, for the live hunt: it may mount anew while a bout is watched over it. */
export function claimArena(under = false) {
  const claim = { under };
  if (under) claims.unshift(claim); else claims.push(claim);
  return {
    owns: () => claims[claims.length - 1] === claim,
    release(host: HTMLElement | null) {
      claims.splice(claims.indexOf(claim), 1);
      if (canvas && canvas.parentElement === host) canvas.remove();
    }
  };
}

/** Moves the arena into `host`, with a clean renderer, if it isn't there already. */
export function showArena(host: HTMLElement, render: ArenaEngine['Render']) {
  if (canvas?.parentElement === host) return;
  if (canvas) {
    host.append(canvas);
  } else {
    canvas = document.createElement('canvas');
    canvas.className = 'arena';
    canvas.setAttribute('aria-label', 'The bout in the arena, seen from above at an angle');
    // Impacts can arrive before the first draw. Mount the canvas so init can size its layers.
    host.append(canvas);
    render.init(canvas);
  }
  render.reset();
}

export interface BoutEnd { winner: number | null; time: number; fighters: SimFighterState[] }

interface Props {
  slots: LineupSlot[];
  seed: number;
  map: string;
  /** Playback speed; changing it doesn't restart the bout. */
  speed?: number;
  /** Told once, at the step that decides the bout: for saving it, as the viewer may close before `onEnd`. */
  onDecided?: ((end: BoutEnd) => void) | undefined;
  /** Told once the fall has played out: for showing the result. */
  onEnd?: ((end: BoutEnd) => void) | undefined;
  /** Raise to jump to the result: the same steps run without being drawn. */
  skip?: number;
}

interface Bout {
  /** Builds the duel once the engine has loaded. It runs again only when `deps` change. */
  create: (sim: ArenaEngine['Sim']) => Duel;
  /** Playback speed; changing it doesn't restart the bout. */
  speed?: number | undefined;
  /** Raise to jump to the result: the same steps run without being drawn. */
  skip?: number;
  /** A catacomb room: the champion walks in out of black, and the boss is introduced. */
  staged?: boolean;
  /** Asked before every frame. Once it answers with draw options, the sim stops and the caller moves
   * whoever it likes: a catacomb room at rest, with its doors. */
  still?: (duel: Duel, seconds: number, render: Renderer) => object | null;
  /** Extra draw options while the bout runs. */
  scenery?: object;
  /** After the first frame is set up and after each one drawn, for the HUD. */
  onFrame?: (duel: Duel) => void;
  /** Told once, at the step that decides the bout. */
  onDecided?: ((end: BoutEnd) => void) | undefined;
  /** Told once the fall has played out. */
  onEnd?: ((end: BoutEnd) => void) | undefined;
}

/** The frame loop of a watched bout: it draws into `host` with hit stops and a slow last blow. */
export function useBout(host: RefObject<HTMLDivElement | null>, { create, speed = 1, skip = 0, staged = false, still, scenery, onFrame, onDecided, onEnd }: Bout, deps: DependencyList) {
  const start = useRef(create);
  start.current = create;
  const shown = useRef(onFrame);
  shown.current = onFrame;
  const deciding = useRef(onDecided);
  deciding.current = onDecided;
  const ending = useRef(onEnd);
  ending.current = onEnd;
  const resting = useRef(still);
  resting.current = still;
  const extras = useRef(scenery);
  extras.current = scenery;
  const pace = useRef(speed);
  pace.current = speed;
  const skipped = useRef(skip);
  skipped.current = skip;

  useEffect(() => {
    let alive = true, frame = 0, last = 0;
    const arena = claimArena(), node = host.current;
    let duel: Duel | null = null, hades: ArenaEngine | null = null;
    // The result as it stood at the first terminal step, the same watched, skipped or headless.
    let end: BoutEnd | null = null;
    let accumulator = 0, pause = 0, slow = 0, settle = -1, idle = -1, stopped = false, seen = skipped.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // How far through each part of the staging; a part that doesn't apply starts finished.
    let entering = staged && !reduced ? 0 : ENTER, meeting = INTRO, engaged = !staged;

    const handle = () => {
      const pack = isPack(duel!);
      for (const e of duel!.events) {
        hades!.Render.onEvent(e, duel!);
        if (e.type === 'hit' || e.type === 'block') engaged = true;
        // A beat of stillness sells a heavy contact; the killing blow plays in slow motion.
        const last = e.type === 'death' && duel!.winner !== null && settle < 0;
        pause = Math.max(pause, hitStop(e, pack, last));
        if (last) {
          const boss = !!duel!.fighters[e.who!]!.kit?.casts;
          slow = boss ? 2.2 : 1.1; settle = boss ? SETTLE * 1.8 : SETTLE;
        }
      }
      duel!.events.length = 0;
    };

    const tick = (now: number) => {
      frame = 0;
      // A frame can fall between React removing the view and this effect's cleanup.
      if (!alive || !duel || !hades || !host.current) return;
      if (!arena.owns()) { last = 0; frame = requestAnimationFrame(tick); return; }
      showArena(host.current, hades.Render);
      // The first frame after a pause or a hidden tab starts the clock again.
      const real = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      let dt = 0;
      const held = resting.current?.(duel, real, hades.Render);
      if (held) {
        hades.Render.draw(duel, real, held);
        frame = requestAnimationFrame(tick);
        return;
      }
      const skipping = skipped.current !== seen && settle < 0;
      if (skipping) entering = ENTER, meeting = INTRO;
      // The bout waits while the champion walks in and the boss is introduced.
      if (entering < ENTER || meeting < INTRO) {
        const scene: { walk?: object; intro?: number; fade?: number; bare: boolean } = { ...extras.current, bare: true };
        if (entering < ENTER) {
          entering = Math.min(ENTER, entering + real);
          const share = entering / ENTER;
          scene.walk = { dx: (share - 1) * STRIDE, stride: share * STRIDE / STEP_LENGTH % 1, speed: STRIDE / ENTER };
          scene.fade = 1 - share * 1.5;
        } else {
          meeting = Math.min(INTRO, meeting + real);
          scene.intro = meeting / INTRO;
        }
        hades.Render.draw(duel, real, scene);
        shown.current?.(duel);
        frame = requestAnimationFrame(tick);
        return;
      }
      if (skipping) {
        // Run the rest unseen; only the fall is shown.
        seen = skipped.current;
        const current = duel, render = hades.Render;
        runToEnd(hades.Sim, current, LIMIT, e => { if (e.type === 'death') render.onEvent(e, current); });
        decide();
        pause = slow = 0;
        settle = 0;
      }
      if (pause > 0) pause -= real;
      else {
        let factor = pace.current * (engaged ? 1 : APPROACH);
        if (slow > 0) { slow -= real; factor *= .3; }
        dt = real * factor;
        accumulator += dt;
        while (accumulator >= STEP) {
          // After the winner is settled the sim keeps running so the fall and stray bolts play out.
          hades.Sim.step(duel, STEP);
          accumulator -= STEP;
          decide();
          if (duel.events.length) handle();
          if (pause > 0) { accumulator = 0; break; }
        }
      }
      if (duel.winner === null && duel.time >= LIMIT && settle < 0) settle = 0;
      hades.Render.draw(duel, dt, { ...extras.current, bare: staged });
      shown.current?.(duel);
      if (settle >= 0 && idle < 0 && (settle -= real) < 0) {
        idle = IDLE;
        report();
      }
      if (idle >= 0 && (idle -= real) < 0) { stopped = true; return; }
      frame = requestAnimationFrame(tick);
    };

    const decide = () => {
      if (end || !(end = terminalOutcome(duel!, LIMIT))) return;
      deciding.current?.(end);
    };
    const report = () => ending.current?.(end!);

    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else if (!frame && !stopped && duel) { last = 0; frame = requestAnimationFrame(tick); }
    };

    loadHades().then(loaded => {
      if (!alive || !host.current) return;
      hades = loaded;
      if (arena.owns()) showArena(host.current, loaded.Render);
      duel = start.current(loaded.Sim);
      if (staged && duel.fighters.some(f => f.kit?.casts)) meeting = 0;
      shown.current?.(duel);
      if (!document.hidden) frame = requestAnimationFrame(tick);
    }).catch(error => console.error(error));
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      arena.release(node);
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

}

export const FightView = memo(function FightView({ slots, seed, map, speed = 1, onDecided, onEnd, skip = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const manaLabels = useRef<(HTMLElement | null)[]>([]);

  const showBars = (duel: Duel) => {
    duel.fighters.forEach((f, i) => {
      const bar = bars.current[i];
      if (!bar) return;
      const fill = bar.firstElementChild as HTMLElement, label = bar.lastElementChild as HTMLElement;
      const width = `${Math.max(0, f.hp / f.maxHP * 100).toFixed(1)}%`;
      if (fill.style.width !== width) fill.style.width = width;
      const text = `${Math.max(0, Math.ceil(f.hp))} / ${f.maxHP}`;
      if (label.textContent !== text) label.textContent = text;
      const mana = manaLabels.current[i];
      if (mana) {
        const amount = `Mana ${Math.floor(f.mana)} / ${f.maxMana}`;
        if (mana.textContent !== amount) mana.textContent = amount;
      }
    });
  };

  useBout(host, { create: sim => sim.createBattle(slots, seed, map), speed, skip, onFrame: showBars, onDecided, onEnd }, [slots, seed, map]);

  return (
    <div className="fight">
      <div className="arena-host" ref={host} />
      <div className="fight-hud">
        {slots.map((slot, i) => (
          <div key={i} className={`fight-side team${slot.team}`}>
            <b>{slot.name}</b>
            <div className="bar" ref={el => { bars.current[i] = el; }}><i /><span /></div>
            {slot.entry.spells && <small className="mana-readout" ref={el => { manaLabels.current[i] = el; }} />}
          </div>
        ))}
      </div>
    </div>
  );
});
