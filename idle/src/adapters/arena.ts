// The browser loader for the arena: the plain scripts in public/engine/, their typed exports and
// the one shared load of them. Importing this file touches no DOM, so Node can use it.

import type { EnemyLook, LineupSlot } from '../rules/build.ts';

export interface SimEvent { type: string; who?: number; by?: number; damage?: number; glance?: boolean; critical?: boolean; heavy?: boolean; perfect?: boolean }
export interface SimFighterState {
  name: string; team: number; hp: number; maxHP: number; mana: number; maxMana: number; dead: boolean; dealt: number; glances: number;
  /** `monster` marks a catacomb creature. */
  kit?: { monster?: string; casts?: unknown[] };
}
export interface Duel { time: number; winner: number | null; map: string; events: SimEvent[]; fighters: SimFighterState[] }
export type SpritePose = 'idle' | 'run' | 'windup' | 'active' | 'recover' | 'dead';
export interface SpriteSpec {
  team: number; kit: string; rig?: 'original' | 'new'; armor: string; weapon: string; spare: string;
  weaponTier?: number; spareTier?: number;
  weaponLook?: string; spareLook?: string; enemyLook?: EnemyLook;
  shield: string | null; cracks: number; frozen: boolean; appearance?: object;
}
/** What the engine scripts put on the page, as far as the app uses it. */
export interface ArenaEngine {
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
export type Renderer = ArenaEngine['Render'];

export type ArenaLoader = () => Promise<ArenaEngine>;

/** The page the scripts run in. */
export interface ScriptHost {
  /** Runs one script; rejects if it can't be loaded. */
  load(src: string): Promise<void>;
  /** The global object the scripts wrote to, read after the last one has run. */
  scope(): object;
}

// The order the Fight Sim page uses.
const SCRIPTS = ['data', 'sim', 'sprites', 'monsters', 'render'];

/** The functions the app calls on each script's global. */
const REQUIRED = {
  HadesSim: ['createBattle', 'step'] satisfies (keyof ArenaEngine['Sim'])[],
  HadesRender: ['init', 'draw', 'onEvent', 'reset', 'places', 'screen', 'route'] satisfies (keyof Renderer)[],
  HadesSprites: ['get', 'warm'] satisfies (keyof ArenaEngine['Sprites'])[]
};

/** Plain scripts have no types, so what they exported is checked here, once. */
function readArena(scope: object): ArenaEngine {
  for (const [name, functions] of Object.entries(REQUIRED)) {
    const api = Object(Reflect.get(scope, name)) as object;
    for (const key of functions) {
      if (typeof Reflect.get(api, key) !== 'function') throw new Error(`The arena scripts did not provide ${name}.${key}`);
    }
  }
  return { Sim: Reflect.get(scope, 'HadesSim'), Render: Reflect.get(scope, 'HadesRender'), Sprites: Reflect.get(scope, 'HadesSprites') };
}

/** Callers share one load. A failed one is forgotten, so the next call starts again. */
export function createArenaLoader(host: ScriptHost): ArenaLoader {
  let loading: Promise<ArenaEngine> | null = null;
  return () => {
    if (loading) return loading;
    loading = SCRIPTS.reduce((ready, name) => ready.then(() => host.load(`./engine/${name}.js`)), Promise.resolve())
      .then(() => readArena(host.scope()));
    loading.catch(() => { loading = null; });
    return loading;
  };
}

const pageScripts: ScriptHost = {
  load: src => new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src.slice(2)}`));
    document.head.append(script);
  }),
  scope: () => window
};

/** Loads engine/*.js once for the whole app. */
export const loadHades: ArenaLoader = createArenaLoader(pageScripts);
