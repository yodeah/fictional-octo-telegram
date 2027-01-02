// The showcase's page without a browser: the real engine and page scripts on a canvas that draws nothing, with the shipped
// pictures or with a cast that has every attack there will ever be.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { fakeCanvas, renderPage } from './render-harness.ts';

const folder = new URL('../public/', import.meta.url);
type Happening = Partial<Record<'clientX' | 'clientY' | 'pointerId' | 'button' | 'detail', number>>;
type Listener = (e: any) => unknown;

/** Something on the page: a button, a line of text, a list. */
class Element {
  checked = false; clientWidth = 340; clientHeight = 460; width = 0; height = 0;
  showModal() { this.hidden = false; }
  close() { this.hidden = true; }
  select() {}
  append(node: Element) { this.children.push(node); }
  getContext() { return { clearRect() {}, drawImage() {} }; }
  toDataURL() { return 'data:image/png;base64,portrait'; }
  href = ''; textContent = ''; content = ''; hidden = false; disabled = false; inert = false; value = 0; box = { left: 0, top: 0, right: 0, bottom: 0 };
  style: Record<string, string> = {}; dataset: Record<string, unknown> = {}; attributes = new Map<string, string>();
  children: Element[];
  private listeners = new Map<string, Listener>();
  constructor(children = 0) { this.children = Array.from({ length: children }, () => new Element()); }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  addEventListener(name: string, listener: Listener) { this.listeners.set(name, listener); }
  /** Something happens to it, such as a finger that moves. */
  fire(type: string, e: Happening = {}) { return this.listeners.get(type)!({ type, pointerId: 1, button: 0, detail: 1, ...e }); }
  click() { this.fire('click'); }
  getBoundingClientRect() { return this.box; }
  setPointerCapture() {}
  replaceChildren(...children: Element[]) { this.children = children; }
}

interface Blow { times: number[]; contact?: number; seconds: number; again?: number; impact?: { push: number; stagger: number; lift: number; freeze: number } }
interface Index { teams: string[]; blows: Record<string, Blow>; marks: Record<string, number[][]>; sheets: Record<string, Record<string, number[][]>> }
// What the animators owe the page (docs/showcase-plan.md): each new clip's contact and end in seconds, and how hard it lands.
const owed: Record<string, Record<string, [number, number, number]>> = {
  gladius: { rising: [.3, .75, .6], chop: [.38, .9, .9], rim: [.24, .66, .8] },
  maul: { side: [.6, 1.3, 1.5], up: [.5, 1.2, 1.3], jab: [.22, .6, .6] },
  flail: { smash: [.5, 1.1, 1.3], bash: [.24, .7, 1.1], whirl: [.4, 1.1, .7] },
  arbalest: { dagger: [.3, .75, .4], backslash: [.26, .7, .5], shove: [.2, .6, .9], kick: [.22, .66, .7], snap: [.4, 1, .7] },
  axe: { cleave: [.52, 1.15, 1.4], backhand: [.28, .75, .6], hook: [.34, .85, .5], bash: [.24, .7, 1.1], kick: [.22, .66, .7] },
  blades: { lunge: [.3, .85, .4], cross: [.22, .7, .4], hook: [.3, .8, .5], leap: [.45, 1, 1.1], sweep: [.32, .85, .6] }
};
const again: Record<string, number> = { whirl: .62, lunge: .5, cross: .38 };
const like: Record<string, string> = { axe: 'flail', blades: 'gladius' };
const known: Record<string, Index> = {};

/** A fighter's index as it will be once all his attacks are baked. */
function promised(fighter: string): Index {
  const index = JSON.parse(readFileSync(new URL(`sprites/showcase/${like[fighter] ?? fighter}/index.json`, folder), 'utf8')) as Index;
  index.teams = ['red', 'blue'];
  const donor = Object.keys(index.sheets['0-blows']!)[0]!, add = (name: string, from: string, blow: Partial<Blow>) => {
    index.marks[name] = index.marks[from]!;
    index.blows[name] = { ...index.blows[from]!, ...blow };
    for (const sheet of Object.keys(index.sheets)) if (from in index.sheets[sheet]!) {
      const kind = like[fighter] && name in owed[fighter]! && name !== 'kick' ? 'blows' : 'more';
      (index.sheets[`${sheet.split('-')[0]}-${kind}`] ??= {})[name] = index.sheets[sheet]![from]!;
    }
  };
  for (const [name, [contact, seconds, push]] of Object.entries(owed[fighter]!)) {
    const { times } = index.blows[donor]!;
    add(name, donor, { contact, seconds, times: times.map(t => t / times.at(-1)! * seconds * .97), impact: { push, stagger: push * .45, lift: 0, freeze: .06 }, ...again[name] ? { again: again[name] } : {} });
  }
  add('hurt:drag', 'hurt:turn', { seconds: .6 });
  add('hurt:knee', 'hurt:fold', { seconds: .8 });
  if (fighter !== 'maul') for (const guard of ['deflect', 'high', 'spin', 'duck']) add(`brace:${guard}`, 'brace', { seconds: .3 });
  return index;
}

// As many small pictures as the index says are in a pack.
function stuffed(fighter: string, sheet: string): Uint8Array {
  const count = Object.values((known[fighter] ??= promised(fighter)).sheets[sheet]!).flat().length, one = Buffer.from('RIFF0000WEBP'), head = new Uint32Array(count + 1).fill(one.length);
  head[0] = count;
  return new Uint8Array(Buffer.concat([Buffer.from(head.buffer), ...Array.from({ length: count }, () => one)]));
}

type Call = [name: string, ...args: any[]];
/** A graphics chip that draws nothing and writes down what it was asked. Uniforms are read from the shaders' own text, so a name the page gets wrong is missing here too. */
export function chip({ links = true } = {}) {
  const calls: Call[] = [], texts = new Map<object, string>(), parts = new Map<object, object[]>();
  const uniforms = (made: object) => (parts.get(made) ?? []).flatMap(shader => [...texts.get(shader)!.matchAll(/^\s*uniform\s+(?:highp\s+)?\w+\s+([^;]+);/gm)].flatMap(found => found[1]!.split(',').map(name => name.trim())));
  const own: Record<string, (...args: any[]) => unknown> = {
    createShader: () => ({}), createProgram: () => ({}), createTexture: () => ({}), createBuffer: () => ({}), createVertexArray: () => ({}), createFramebuffer: () => ({}),
    shaderSource: (shader, text) => { texts.set(shader, text); },
    attachShader: (made, shader) => { parts.set(made, [...parts.get(made) ?? [], shader]); },
    getProgramParameter: (made, what) => what === 'LINK_STATUS' ? links : uniforms(made).length,
    getProgramInfoLog: () => 'no such chip',
    getActiveUniform: (made, i) => ({ name: uniforms(made)[i] }),
    getUniformLocation: (_made, name) => name
  };
  const gl = new Proxy({}, {
    get: (target, key: string) => key in target ? Reflect.get(target, key) : /^[A-Z]/.test(key) ? key : (...args: any[]) => { calls.push([key, ...args]); return own[key]?.(...args); }
  });
  return { gl, calls, count: (name: string) => calls.filter(call => call[0] === name).length };
}

/** The page on the real engine and the shipped indexes. `broken` is part of a file name that can't be fetched, `full` gives
 * everyone every attack, in both colors, and `drawn: false` leaves the drawing out, for many bouts. Without a bout in the
 * address the page asks for the fighters first: it is told to take whoever's turn it is, unless the test is to `choose`. */
export function browser({ width = 1200, dots = 2, broken = '', search = '', full = false, drawn = true, blueOnly = '', choose = false, gl = null as object | null, tuned = undefined as Record<string, number> | undefined } = {}) {
  const page = renderPage(), scope = page.scope as any;
  const ids = Object.fromEntries(['map', 'again', 'slow', 'retry', 'loading', 'gate', 'bar', 'result', 'winner', 'verdict', 'score', 'fps', 'about', 'late', 'weapons', 'teams', 'page', 'picker', 'hint', 'ghost', 'back', 'surprise', 'fight', 'solid', 'tuned'].map(id => [id, new Element()]));
  ids['cards'] = new Element(8);
  for (const id of ['create', 'creator', 'figure', 'fighter-name', 'weapon-set', 'keep-fighter', 'try-move', 'creator-status', 'torso', 'arms', 'feet', 'head', 'turn-left', 'turn-right', 'cancel-fighter', 'start-over']) ids[id] = new Element();
  ids['custom'] = new Element(3);
  for (const id of ['hair-style', 'hair-color', 'skin-swatches', 'skin-name', 'color-swatches', 'color-name', 'shield-set', 'shield-choice', 'finish-set', 'finish-choice']) ids[id] = new Element();
  for (const card of ids['cards'].children) card.children = [new Element(), new Element()];
  // The picker: two teams with four places each beside each other, and the fighters below them, 100 pixels apart.
  const cards = readFileSync(new URL('showcase.html', folder), 'utf8').split('id="pool"')[1]!.split('</div>')[0]!.match(/<button/g)!.length;
  for (const [id, many, left, top] of [['red', 4, 0, 0], ['blue', 4, 600, 0], ['pool', cards, 0, 300]] as const) {
    ids[id] = new Element(many);
    ids[id].box = { left, top, right: left + many * 100 - 10, bottom: top + 160 };
    for (const [i, node] of ids[id].children.entries()) Object.assign(node, { children: [new Element(), new Element(), new Element()], box: { left: left + i * 100, top, right: left + i * 100 + 90, bottom: top + 90 } });
  }
  ids['picker']!.hidden = true;
  const canvas = fakeCanvas(page.trace, 900, 470);
  const frames: ((now: number) => void)[] = [], fetched: string[] = [], bitmaps = { made: 0, closed: 0 }, on = { broken, blind: false };
  let now = 0;
  // A canvas of the page's own. Only a browser with `gl` can draw models on it.
  const make = () => {
    const made = fakeCanvas(page.trace), flat = made.getContext;
    Object.assign(made, { toDataURL: () => 'data:image/png;base64,portrait' });
    return Object.assign(made, { getContext: (kind: string) => kind === 'webgl2' ? gl && Object.assign(gl, { canvas: made }) : flat(), addEventListener: (name: string, listener: Listener) => { lost[name] = listener; } });
  };
  const lost: Record<string, Listener> = {};
  Object.assign(scope, {
    window: scope, URL, URLSearchParams, location: { search, pathname: '/idle/showcase.html' }, history: { replaceState: (_: null, __: string, address: string) => { scope.location.search = address.replace(/^[^?]*/, ''); } }, innerWidth: width, devicePixelRatio: dots, setTimeout, performance: { now: () => now },
    document: {
      currentScript: { src: new URL('engine/any.js', folder).href }, createElement: (tag: string) => tag === 'button' ? new Element() : make(),
      getElementById: (id: string) => id === 'arena' ? canvas : id === 'ground' ? { getContext: (): null => null, cloneNode() { return this; }, replaceWith() {} } : ids[id]
    },
    fetch: (url: URL) => {
      // As from a network: never at once.
      const come = <T>(answer: T) => new Promise<T>(done => setImmediate(() => done(answer)));
      fetched.push(url.href.split(/sprites\/|public\//).at(-1)!.replace('showcase/', ''));
      const ok = (full || existsSync(url)) && !(on.broken && url.href.includes(on.broken));
      const [, fighter, file] = /showcase\/(?:(\w+)\/)?(.+)/.exec(url.href) ?? [];
      if (full && file) {
        const text = file === 'cast.json' ? JSON.stringify(Object.fromEntries(Object.keys(owed).map(name => [name, ['red', 'blue']]))) : file === 'index.json' ? JSON.stringify(known[fighter!] ??= promised(fighter!)) : '';
        return come({ ok, json: () => Promise.resolve(JSON.parse(text)), arrayBuffer: () => Promise.resolve(stuffed(fighter!, file.split('-').slice(0, 2).join('-')).buffer) });
      }
      return come({ ok, json: () => Promise.resolve({ ...JSON.parse(readFileSync(url, 'utf8')), ...blueOnly && (file === 'cast.json' ? { [blueOnly]: ['blue'] } : fighter === blueOnly ? { teams: ['blue'] } : {}) }), blob: () => Promise.resolve({ parts: [readFileSync(url)] }), arrayBuffer: () => Promise.resolve(new Uint8Array(readFileSync(url)).buffer) });
    },
    Blob: class { parts: Uint8Array[]; constructor(parts: Uint8Array[]) { this.parts = parts; } },
    // A picture's size is in its first bytes: a real one says RIFF … WEBP.
    createImageBitmap: ({ parts: [bytes] }: { parts: Uint8Array[] }) => {
      assert.equal(Buffer.from(bytes!.subarray(0, 4)).toString() + Buffer.from(bytes!.subarray(8, 12)).toString(), 'RIFFWEBP');
      if (on.blind) return Promise.reject(new Error('no memory'));
      bitmaps.made++;
      return Promise.resolve(Object.assign(fakeCanvas(page.trace), { width: 200, height: 180, close() { bitmaps.closed++; } }));
    },
    requestAnimationFrame: (callback: (now: number) => void) => { frames.push(callback); }
  });
  // What the showcase lab left behind in this tab (showcase-tune.js).
  if (tuned) scope.sessionStorage = { getItem: () => JSON.stringify(tuned) };
  const run = (name: string) => {
    const file = new URL(`engine/${name}.js`, folder);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
    if (name === 'showcase' && !ids['picker']!.hidden && !choose) ids['surprise']!.click();
  };
  for (const part of ['pace', 'ground', 'crowd', 'life', 'fire', 'blood', 'bats', 'magic', 'sparks', 'arena', 'cast']) run(`showcase-${part}`);
  for (const part of ['limbs', 'model', 'weight', 'forge', 'shield', 'garment', 'finish', 'creator', 'ward', 'shaders', 'paint', 'skeleton', 'cast']) run(`live-${part}`);
  for (const part of ['attributes', 'lineup', 'creator', 'picker', 'feet', 'shield', 'ward', 'steps', 'openings', 'spells', 'guile', 'demon', 'attacks', 'tune']) run(`showcase-${part}`);
  run('showcase-moves');
  run('showcase-bout');
  run('showcase-player');
  if (!drawn) Object.assign(scope.HadesRender, { draw() {}, onEvent() {} });
  return {
    scope, ids, canvas, fetched, bitmaps, on, run, lost, trace: page.trace,
    /** Lets the page draw frame by frame, unpacking sheets in between as a browser would. */
    async play(seconds: number, each: () => void = () => {}) {
      for (let i = 0; i < seconds * 30; i++) {
        now += 1000 / 30;
        frames.shift()!(now);
        each();
        if (i % 3 === 0) await new Promise(setImmediate);
      }
    }
  };
}

/** The page with everybody armed; the rest is still on its way. */
export async function open(options = {}) {
  const at = browser(options);
  at.run('showcase');
  const show = at.scope.HadesShowcase;
  await show.ready;
  for (let i = 0; i < 200 && show.wits && !show.wits.armed; i++) await settle();
  return { ...at, show };
}

/** Until there is nothing left to fetch. */
export async function fetchedAll(at: { show: { busy: boolean } }) {
  for (let i = 0; i < 20 || i < 5000 && at.show.busy; i++) await settle();
}

export const settle = () => new Promise(setImmediate);
export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));
