// A stand-in for the browser that the art comparison pages run in, on the real engine. Fetches read the
// shipped files, so a missing or misshapen sheet fails the test that asked for it.
import { existsSync, readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { fakeCanvas, renderPage } from './render-harness.ts';

export type Rect = [number, number, number, number, number, number];
interface Picture { image: { width: number; height: number }; x: number; y: number; w: number; h: number }
export interface Frames {
  prepare: (facing: number, shield?: boolean) => Promise<void>;
  prepareAll: () => Promise<unknown>;
  blow: (facing: number, name: string, seconds: number) => Picture | undefined;
  clip: (facing: number, name: string, progress: number, blue?: boolean) => Picture | undefined;
  sprite: (facing: number, shield: boolean, anim: string, shape: string | number | null, progress: number) => Picture | undefined;
}

export const folder = new URL('../public/', import.meta.url);

/** Something on the page: a control with a value, and buttons inside it. */
class Element {
  value = ''; checked = false; hidden = false; textContent = '';
  dataset: { move?: string; value?: string } = {}; children: Element[] = [];
  attributes = new Map<string, string>();
  private listeners = new Map<string, () => void>();
  constructor(value = '', checked = false) { this.value = value; this.checked = checked; }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  addEventListener(name: string, listener: () => void) { this.listeners.set(name, listener); }
  fire(name: string) { this.listeners.get(name)!(); }
}

/** A comparison page with the controls it needs, its scripts run by name. */
export function browser(missing = '') {
  const page = renderPage();
  const elements: Record<string, Element> = {
    facing: new Element('2'), zoom: new Element('2'), pace: new Element('1'), turn: new Element(), play: new Element('', true),
    older: new Element('painted'), 'older-name': new Element(), 'newer-name': new Element(), fight: new Element(), poses: new Element(), blows: new Element(), versions: new Element(), showing: new Element(), dials: new Element(),
    looks: new Element(), again: new Element(), red: new Element(), blue: new Element(), status: new Element()
  };
  elements['poses']!.children = ['guard', 'run', 'slash', 'fall'].map(move => Object.assign(new Element(), { dataset: { move } }));
  const choices = (values: string[]) => values.map(value => Object.assign(new Element(), { dataset: { value } }));
  elements['blows']!.children = choices(['slash', 'slam', 'hammer']);
  elements['looks']!.children = choices(['mixed', 'new', 'today']);
  elements['versions']!.children = choices(['both', 'today', 'new']);
  const frames: ((now: number) => void)[] = [];
  let now = 0;
  Object.assign(page.scope, {
    window: page.scope, URL, performance: { now: () => now },
    document: {
      currentScript: { src: new URL('engine/any.js', folder).href },
      createElement: () => fakeCanvas(page.trace),
      getElementById: (id: string) => id === 'arena' ? fakeCanvas(page.trace, 900, 470) : elements[id]
    },
    Image: class { src = ''; naturalWidth = 384; naturalHeight = 384; decode() { return Promise.resolve(); } },
    fetch: (url: URL) => {
      const ok = existsSync(url) && !(missing && url.href.includes(missing));
      return Promise.resolve({ ok, json: () => Promise.resolve(ok ? JSON.parse(readFileSync(url, 'utf8')) : null), blob: () => Promise.resolve(url) });
    },
    createImageBitmap: () => Promise.resolve(Object.assign(fakeCanvas(page.trace), { width: 2400, height: 2000, close() {} })),
    requestAnimationFrame: (callback: (now: number) => void) => { frames.push(callback); }
  });
  const run = (name: string) => {
    const file = new URL(`engine/${name}.js`, folder);
    runInContext(readFileSync(file, 'utf8'), page.scope as any, { filename: file.href });
  };
  run('varro-frames');
  run('sculpted-frames');
  return {
    page, elements, run,
    load: (set?: string, options?: { scale: number }): Promise<Frames> => (page.scope as any).HadesSculptedFrames.load(set, options),
    /** Lets the page draw for a while and returns the calls it made. */
    play(seconds: number) {
      page.trace.log = [];
      for (let i = 0; i < seconds * 25; i++) { now += 40; frames.shift()!(now); }
      return page.trace.log;
    },
    pick(move: string) { elements['poses']!.children.find(b => b.dataset.move === move)!.fire('click'); }
  };
}
