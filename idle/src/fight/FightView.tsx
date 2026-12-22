// Shows one bout in the arena renderer. The sim and renderer are the plain engine scripts
// in public/engine/, loaded once on first use. There is one canvas for the whole page: HadesRender.init adds
// a resize listener, so it runs once, and the canvas moves into whichever FightView is showing.
// React renders only the empty host and the HUD frame; the loop updates both by hand.

import { memo, useEffect, useRef, type DependencyList, type RefObject } from 'react';
import type { EnemyLook, LineupSlot } from '../rules/build.ts';

export interface SimEvent { type: string; who?: number; by?: number; damage?: number; glance?: boolean; critical?: boolean; heavy?: boolean; perfect?: boolean }
export interface SimFighterState {
  name: string; team: number; hp: number; maxHP: number; mana: number; maxMana: number; dead: boolean; dealt: number; glances: number;
  /** `monster` marks a catacomb creature. */
  kit?: { monster?: string };
}
export interface Duel { time: number; winner: number | null; map: string; events: SimEvent[]; fighters: SimFighterState[] }
export type SpritePose = 'idle' | 'run' | 'windup' | 'active' | 'recover' | 'dead';
export interface SpriteSpec {
  team: number; kit: string; rig?: 'original' | 'new'; armor: string; weapon: string; spare: string;
  weaponTier?: number; spareTier?: number;
  weaponLook?: string; spareLook?: string; enemyLook?: EnemyLook;
  shield: string | null; cracks: number; frozen: boolean; appearance?: object;
}
interface Hades {
  Sprites: {
    get(spec: SpriteSpec, facing: number, anim: SpritePose, shape: string | null, progress: number):
      { image: CanvasImageSource; x: number; y: number; w: number; h: number };
    /** Bakes creatures ahead of a fight: call the result each frame until it answers false. */
    warm(creatures: { monster: string; elite: boolean }[]): (ms: number) => boolean;
  };
  Sim: { createBattle(lineup: LineupSlot[], seed: number, map: string, options?: { waves?: object[]; traps?: object[] }): Duel; step(duel: Duel, dt: number): void };
  Render: {
    init(canvas: HTMLCanvasElement): void;
    draw(duel: Duel, dt: number, options?: object): void;
    onEvent(e: SimEvent, duel: Duel): void;
    reset(): void;
    /** Where the doors and the stair of the room on screen are (catacombs). */
    places(doors: number): { doors: Point[]; stair: Point };
    /** A point of the floor as last drawn, in CSS pixels of the canvas. */
    screen(x: number, y: number, high?: number): Point;
    /** The corners of a walk round the room's stone and pits. */
    route(from: Point, to: Point): Point[];
  };
}
export interface Point { x: number; y: number }
export type Renderer = Hades['Render'];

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
// The arena's running stride (sprites.js strideLength).
const STEP_LENGTH = 2.1;

let hades: Promise<Hades> | null = null;

/** Loads engine/*.js in the order the Fight Sim page uses. */
export function loadHades(): Promise<Hades> {
  hades ??= ['data', 'sim', 'sprites', 'monsters', 'render'].reduce((ready, name) => ready.then(() => new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `./engine/${name}.js`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load engine/${name}.js`));
    document.head.append(script);
  })), Promise.resolve()).then(() => {
    const w = window as unknown as { HadesSim: Hades['Sim']; HadesRender: Hades['Render']; HadesSprites: Hades['Sprites'] };
    return { Sim: w.HadesSim, Render: w.HadesRender, Sprites: w.HadesSprites };
  });
  hades.catch(() => { hades = null; });
  return hades;
}

let canvas: HTMLCanvasElement | null = null;

// Only the view mounted last has the arena: a watched bout opened over the live hunt takes it, and
// the hunt takes it back on close.
const claims: object[] = [];
export function claimArena() {
  const claim = {};
  claims.push(claim);
  return {
    owns: () => claims[claims.length - 1] === claim,
    release(host: HTMLElement | null) {
      claims.splice(claims.indexOf(claim), 1);
      if (canvas && canvas.parentElement === host) canvas.remove();
    }
  };
}

/** Moves the arena into `host`, with a clean renderer, if it isn't there already. */
export function showArena(host: HTMLElement, render: Hades['Render']) {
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
  onEnd?: (end: BoutEnd) => void;
  /** Raise to jump to the result: the same steps run without being drawn. */
  skip?: number;
}

interface Bout {
  /** Builds the duel once the engine has loaded. It runs again only when `deps` change. */
  create: (sim: Hades['Sim']) => Duel;
  /** Playback speed; changing it doesn't restart the bout. */
  speed?: number;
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
  onEnd?: (end: BoutEnd) => void;
}

/** The frame loop of a watched bout: it draws into `host` with hit stops and a slow last blow. */
export function useBout(host: RefObject<HTMLDivElement | null>, { create, speed = 1, skip = 0, staged = false, still, scenery, onFrame, onEnd }: Bout, deps: DependencyList) {
  const start = useRef(create);
  start.current = create;
  const shown = useRef(onFrame);
  shown.current = onFrame;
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
    let duel: Duel | null = null, hades: Hades | null = null;
    let accumulator = 0, pause = 0, slow = 0, settle = -1, idle = -1, stopped = false, seen = skipped.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // How far through each part of the staging; a part that doesn't apply starts finished.
    let entering = staged && !reduced ? 0 : ENTER, meeting = INTRO, engaged = !staged;

    const handle = () => {
      // In a pack, stopping on every blow would stutter: the kills carry the weight instead.
      const pack = duel!.fighters.some(f => f.kit?.monster);
      for (const e of duel!.events) {
        hades!.Render.onEvent(e, duel!);
        if (e.type === 'hit' || e.type === 'block') engaged = true;
        // A beat of stillness sells a heavy contact; the killing blow plays in slow motion.
        if (e.type === 'hit') { if (!pack) pause = Math.max(pause, e.heavy ? .08 : e.critical ? .055 : .02); }
        else if (e.type === 'block' && e.perfect) pause = Math.max(pause, .07);
        else if (e.type === 'parry') pause = Math.max(pause, .05);
        else if (e.type === 'death' && duel!.winner !== null && settle < 0) {
          const boss = duel!.fighters[e.who!].kit?.monster === 'gate-hound';
          pause = .14; slow = boss ? 2.2 : 1.1; settle = boss ? SETTLE * 1.8 : SETTLE;
        }
        else if (e.type === 'death' && pack) pause = Math.max(pause, .07);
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
        while (duel.winner === null && duel.time < LIMIT) {
          hades.Sim.step(duel, STEP);
          for (const e of duel.events) if (e.type === 'death') hades.Render.onEvent(e, duel);
          duel.events.length = 0;
        }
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

    const report = () => ending.current?.({ winner: duel!.winner, time: duel!.time, fighters: duel!.fighters.map(f => ({ ...f })) });

    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else if (!frame && !stopped && duel) { last = 0; frame = requestAnimationFrame(tick); }
    };

    loadHades().then(loaded => {
      if (!alive || !host.current) return;
      hades = loaded;
      if (arena.owns()) showArena(host.current, loaded.Render);
      duel = start.current(loaded.Sim);
      if (staged && duel.fighters.some(f => f.kit?.monster === 'gate-hound')) meeting = 0;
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

export const FightView = memo(function FightView({ slots, seed, map, speed = 1, onEnd, skip = 0 }: Props) {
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

  useBout(host, { create: sim => sim.createBattle(slots, seed, map), speed, skip, onFrame: showBars, onEnd }, [slots, seed, map]);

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
