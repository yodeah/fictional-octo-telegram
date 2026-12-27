// Runs the renderer in a page of its own on a canvas that draws nothing and writes down every call,
// so two versions of the renderer can be compared call by call. Time, seeds and Math.random are fixed.
import { createHash, type Hash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

/** The renderer's files, in load order (see adapters/arena.ts). */
export const RENDER = ['kit', 'blows', 'floor', 'scenery', 'stands', 'ambient', 'themes', 'obstacles', 'fighters',
  'ground', 'effects', 'trails', 'hud', 'doors', 'camera'].map(part => `render-${part}`).concat('render');
const ENGINE = ['data', 'sim-core', 'sim-fighter', 'sim-damage', 'sim-hazards', 'sim-actions', 'sim-decisions', 'sim'];

/** A small seeded generator (mulberry32). */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every canvas operation of a page, hashed in order. */
export class Trace {
  private hash: Hash = createHash('sha256');
  private pending: string[] = [];
  private ids = 0;
  ops = 0;
  /** When set, every entry is also kept, for tests that look for one. */
  log: string[] | null = null;
  id() { return ++this.ids; }
  add(entry: string) {
    this.ops++;
    this.log?.push(entry);
    this.pending.push(entry);
    if (this.pending.length > 4000) this.flush();
  }
  private flush() {
    this.hash.update(this.pending.join('\n'));
    this.pending = [];
  }
  digest() {
    this.flush();
    return this.hash.copy().digest('hex').slice(0, 16);
  }
}

type Thing = Record<string | symbol, unknown>;
const tag = (value: unknown): string => {
  if (value && typeof value === 'object') {
    if (Array.isArray(value)) return '[' + value.map(tag).join() + ']';
    const data: unknown = Reflect.get(value, 'data');
    if (ArrayBuffer.isView(data)) return createHash('sha256').update(data as Uint8ClampedArray).digest('hex').slice(0, 8);
    const id = Reflect.get(value, 'traceId');
    return id === undefined ? '{}' : String(id);
  }
  return String(value);
};

export interface FakeCanvas { traceId: string; width: number; height: number; clientWidth: number; clientHeight: number; getContext(): unknown }

export function fakeCanvas(trace: Trace, clientWidth = 0, clientHeight = 0): FakeCanvas {
  const name = `c${trace.id()}`;
  let width = 300, height = 150, context: unknown = null;
  const canvas: FakeCanvas = {
    traceId: name, clientWidth, clientHeight,
    get width() { return width; },
    set width(v: number) { width = v; trace.add(`${name}.width=${v}`); },
    get height() { return height; },
    set height(v: number) { height = v; trace.add(`${name}.height=${v}`); },
    getContext: () => context ??= fakeContext(trace, name)
  };
  return canvas;
}

function fakeContext(trace: Trace, name: string) {
  const state: Thing = { globalAlpha: 1, lineWidth: 1, font: '10px sans-serif', matrix: { a: 1, e: 0, f: 0 } };
  const stack: Thing[] = [];
  const gradient = () => {
    const id = `g${trace.id()}`;
    return { traceId: id, addColorStop: (at: number, color: string) => trace.add(`${id}.stop(${at},${color})`) };
  };
  return new Proxy(state, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key !== 'string') return undefined;
      return (...args: unknown[]) => {
        trace.add(`${name}.${key}(${args.map(tag).join()})`);
        if (key === 'save') stack.push({ ...target });
        if (key === 'restore') Object.assign(target, stack.pop());
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return gradient();
        if (key === 'setTransform') { const [a, , , , e, f] = args; target['matrix'] = { a, e, f }; }
        if (key === 'getTransform') return target['matrix'];
        if (key === 'createImageData') return { data: new Uint8ClampedArray(Number(args[0]) * Number(args[1]) * 4) };
        if (key === 'getImageData') return { data: new Uint8ClampedArray(Number(args[2]) * Number(args[3]) * 4) };
        // Text is half as wide as its size, a character.
        if (key === 'measureText') return { width: String(args[0]).length * .5 * Number(/(\d+(\.\d+)?)px/.exec(String(target['font']))?.[1] ?? 10) };
        return undefined;
      };
    },
    set(target, key, value: unknown) {
      target[key] = value;
      trace.add(`${name}.${String(key)}=${tag(value)}`);
      return true;
    }
  });
}

/** Stand-in sprites: one image per distinct request, sized from the request. */
function fakeSprites(trace: Trace) {
  const made = new Map<string, object>();
  const looks = [{ glow: '255,90,80', trim: '#ff8a70' }, { glow: '80,180,255', trim: '#8ad0ff' }];
  return {
    looks, DIRECTIONS: 16, strideLength: 1.4,
    cuts: { sword: true, axe: true, gladius: true },
    // As in the painter: shots and spells have none.
    releaseTime: (_weapon: string, shape: string, windup: number) => ['bolt', 'nova', 'self'].includes(shape) ? 0 : Math.min(windup * .35, .06),
    setResolution: (res: number) => trace.add(`sprites.res(${res})`),
    cutPath: (spec: object, angle: number, shape: string) => {
      trace.add(`sprites.cutPath(${JSON.stringify(spec)},${angle},${shape})`);
      return shape === 'arc' || shape === 'hook' || shape === 'slam'
        ? { hit: .55, contact: [1, 0, 1.5], points: Array.from({ length: 17 }, (_, i) => [[i * .03 - .4, -.5 + i * .05, 1], [i * .1 - 1, -1 + i * .1, 1.2]]) } : null;
    },
    get: (...request: unknown[]) => {
      const key = JSON.stringify(request);
      trace.add(`sprites.get(${key})`);
      let sprite = made.get(key);
      if (!sprite) {
        const image = { traceId: `s${trace.id()}`, width: 160 + key.length % 40, height: 200 };
        sprite = { image, x: -1.6, y: -2.6, w: 3.2, h: 3.4, ...(key.length % 3 ? { head: [(key.length % 7 - 3) * .1, -2.1] } : {}) };
        made.set(key, sprite);
      }
      return sprite;
    }
  };
}

export interface Fighter extends Record<string, any> { index: number; x: number; y: number; kit: Record<string, any> }
export interface Duel extends Record<string, any> { map: string; time: number; winner: number | null; fighters: Fighter[]; events: Record<string, any>[]; arena: any }
export interface Page {
  trace: Trace;
  data: any;
  sim: { createBattle(slots: unknown, seed: number, map?: string, options?: unknown): Duel; step(duel: Duel, dt: number): void };
  render: any;
  canvas: FakeCanvas;
  /** The global object the scripts wrote to. */
  scope: any;
  resize(width: number, height: number): void;
  /** Fires the page's resize event. */
  fire(): void;
}

export interface PageOptions { width?: number; height?: number; ratio?: number; reducedMotion?: boolean; scripts?: string[]; random?: number }

export function renderPage({ width = 1180, height = 620, ratio = 2, reducedMotion = false, scripts = RENDER, random = 1 }: PageOptions = {}): Page {
  const trace = new Trace();
  const listeners: (() => void)[] = [];
  const scope = createContext({
    devicePixelRatio: ratio,
    matchMedia: () => ({ matches: reducedMotion }),
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    document: { createElement: () => fakeCanvas(trace) },
    HadesSprites: fakeSprites(trace)
  });
  runInContext('Math', scope).random = seeded(random);
  for (const name of [...ENGINE, ...scripts]) {
    // Named by its file, so coverage sees which lines ran.
    const file = new URL(name.startsWith('/') ? name : `../public/engine/${name}.js`, import.meta.url);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  }
  const canvas = fakeCanvas(trace, width, height);
  const render = (scope as any).HadesRender;
  render.init(canvas);
  return {
    trace, canvas, render, scope, data: (scope as any).HadesData, sim: (scope as any).HadesSim,
    resize(w, h) { canvas.clientWidth = w; canvas.clientHeight = h; },
    fire() { for (const listener of listeners) listener(); }
  };
}

/** Steps a real bout and draws it, handing each event to the renderer as the app does. */
export function play(page: Page, duel: Duel, frames: number, options: object | ((frame: number) => object) = {}) {
  const dt = 1 / 30;
  for (let i = 0; i < frames; i++) {
    if (i) { page.sim.step(duel, 1 / 60); page.sim.step(duel, 1 / 60); }
    for (const e of duel.events) page.render.onEvent(e, duel);
    duel.events.length = 0;
    page.render.draw(duel, dt, typeof options === 'function' ? options(i) : options);
  }
}
