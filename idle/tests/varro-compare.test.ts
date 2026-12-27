// The Varro comparison page and the baked sculpture it shows, run on the real engine with a stand-in for
// the browser. Fetches read the shipped files, so a missing or misshapen sheet fails here.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { fakeCanvas, renderPage } from './render-harness.ts';

type Rect = [number, number, number, number, number, number];
type Clips = Record<string, Rect[]>;
interface Picture { image: { width: number; height: number }; x: number; y: number; w: number; h: number }
interface Frames {
  prepare: (facing: number, shield?: boolean) => Promise<void>;
  prepareAll: () => Promise<unknown>;
  sprite: (facing: number, shield: boolean, anim: string, shape: string | number | null, progress: number) => Picture | undefined;
}
interface Poses { directions: number; clips: { name: string; loop: boolean; poses: { joints: Record<string, number[]> }[] }[] }

const publicFolder = new URL('../public/', import.meta.url);
const folder = new URL('sprites/sculpted-varro/', publicFolder);
const { samples } = createRequire(import.meta.url)('../../tools/gladiator/poses.cjs') as { samples: () => Poses };
const TURN = Math.PI / 8;

/** Something on the page: a control with a value, and buttons inside it. */
class Element {
  value = ''; checked = false; hidden = false; textContent = '';
  dataset: { move?: string } = {}; children: Element[] = [];
  attributes = new Map<string, string>();
  private listeners = new Map<string, () => void>();
  constructor(value = '', checked = false) { this.value = value; this.checked = checked; }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  addEventListener(name: string, listener: () => void) { this.listeners.set(name, listener); }
  fire(name: string) { this.listeners.get(name)!(); }
}

function browser(missing = '') {
  const page = renderPage();
  const elements: Record<string, Element> = {
    facing: new Element('2'), zoom: new Element('2'), pace: new Element('1'), turn: new Element(), play: new Element('', true),
    older: new Element('painted'), 'older-name': new Element(), 'newer-name': new Element(), fight: new Element(), poses: new Element(), dials: new Element(), status: new Element()
  };
  elements['poses']!.children = ['guard', 'run', 'slash', 'fall'].map(move => Object.assign(new Element(), { dataset: { move } }));
  const frames: ((now: number) => void)[] = [];
  let now = 0;
  Object.assign(page.scope, {
    window: page.scope, URL, performance: { now: () => now },
    document: {
      currentScript: { src: new URL('engine/any.js', publicFolder).href },
      createElement: () => fakeCanvas(page.trace),
      getElementById: (id: string) => id === 'arena' ? fakeCanvas(page.trace, 900, 470) : elements[id]
    },
    Image: class { src = ''; naturalWidth = 384; naturalHeight = 384; decode() { return Promise.resolve(); } },
    fetch: (url: URL) => {
      const ok = existsSync(url) && !(missing && url.href.includes(missing));
      return Promise.resolve({ ok, json: () => Promise.resolve(ok ? JSON.parse(readFileSync(url, 'utf8')) : null), blob: () => Promise.resolve(url) });
    },
    createImageBitmap: () => Promise.resolve(fakeCanvas(page.trace)),
    requestAnimationFrame: (callback: (now: number) => void) => { frames.push(callback); }
  });
  const run = (name: string) => {
    const file = new URL(`engine/${name}.js`, publicFolder);
    runInContext(readFileSync(file, 'utf8'), page.scope as any, { filename: file.href });
  };
  run('varro-frames');
  run('sculpted-frames');
  return {
    page, elements, run,
    load: (): Promise<Frames> => (page.scope as any).HadesSculptedFrames.load(),
    /** Lets the page draw for a while and returns the calls it made. */
    play(seconds: number) {
      page.trace.log = [];
      for (let i = 0; i < seconds * 25; i++) { now += 40; frames.shift()!(now); }
      return page.trace.log;
    },
    pick(move: string) { elements['poses']!.children.find(b => b.dataset.move === move)!.fire('click'); }
  };
}

const sheet = (name: string): Clips => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

test('GIVEN the rig WHEN its poses are exported for Blender THEN every clip has whole skeletons and the fall ends flat', () => {
  const { directions, clips } = samples();
  assert.equal(directions, 16);
  for (const { name, poses } of clips) for (const { joints } of poses) {
    for (const joint of ['hipL', 'kneeR', 'footL', 'waist', 'chest', 'neck', 'head', 'shoulderR', 'elbowL', 'handR', 'aim', 'side']) {
      assert.ok(joints[joint]!.length === 3 && joints[joint]!.every(Number.isFinite), `${name} ${joint}`);
    }
  }
  assert.ok(['idle', 'run', 'windup:arc', 'active:thrust', 'recover:bash', 'active:kick'].every(name => clips.some(c => c.name === name)));
  assert.deepEqual(clips.at(-1)!.poses.map(pose => (pose as { fall?: number }).fall).slice(-1), [1]);
});

test('GIVEN the baked sheets WHEN they are held against the rig THEN every facing has every pose', () => {
  const { directions, clips } = samples();
  const counts = Object.fromEntries(clips.map(c => [c.name, c.poses.length]));
  for (let facing = 0; facing < directions; facing++) for (const gear of facing % 2 ? ['scutum'] : ['scutum', 'bare']) {
    const baked = sheet(`${facing}-${gear}.json`);
    assert.deepEqual(Object.fromEntries(Object.entries(baked).map(([name, frames]) => [name, frames.length])), Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a < b ? -1 : 1)));
    assert.ok(existsSync(new URL(`${facing}-${gear}.webp`, folder)));
  }
});

test('GIVEN the sculpted frames WHEN a moment is asked for THEN its picture stands on the feet and is cut once', async () => {
  const frames = await browser().load();
  assert.equal(frames.sprite(0, true, 'idle', null, 0), undefined, 'nothing before its sheet is there');
  await frames.prepare(0);
  await frames.prepare(TURN, false);
  const clips = sheet('0-scutum.json');
  const at = (rect: Rect) => ({ x: -rect[4] / 100, y: -rect[5] / 100, w: rect[2] / 100, h: rect[3] / 100 });
  const shown = (anim: string, shape: string | number | null, t: number) => {
    const { image, ...place } = frames.sprite(0, true, anim, shape, t)!;
    assert.deepEqual([image.width, image.height], [place.w, place.h].map(v => Math.round(v * 100)));
    return { ...place };
  };
  assert.deepEqual(shown('idle', null, 1.3), at(clips['idle']![1]!), 'a loop comes round');
  assert.deepEqual(shown('run', 0, .1), at(clips['run']![1]!));
  assert.deepEqual(shown('run', 8, .1), at(clips['run']![10]!), 'backing up plays the run backward');
  assert.deepEqual(shown('active', 'thrust', 1), at(clips['active:thrust']![3]!));
  assert.deepEqual(shown('active', 'hook', 0), at(clips['active:arc']![0]!), 'a blow with no pictures is a slash');
  assert.deepEqual(shown('dead', 'felled', 2), at(clips['dead']!.at(-1)!), 'the fall ends lying');
  assert.equal(frames.sprite(0, true, 'idle', null, 0), frames.sprite(2 * Math.PI, true, 'idle', null, 0));
  const bare = frames.sprite(TURN * 2, false, 'idle', null, 0)!;
  assert.deepEqual([bare.w, bare.h], sheet('2-bare.json')['idle']![0]!.slice(2, 4).map(v => v / 100), 'without a shield he turns in eighths');
});

test('GIVEN the comparison WHEN it opens THEN both play the chosen move, turn and stand under their names', async () => {
  const at = browser();
  const { elements, page } = at;
  at.run('varro-compare');
  assert.equal(elements['status']!.textContent, 'Loading Sculpted Varro…');
  assert.equal(at.play(1).filter(call => call.startsWith('sprites.get(')).length, 25, 'only the old one is painted while the sheets load');
  await (page.scope as any).HadesVarroCompare.ready;
  assert.match(elements['status']!.textContent, /same joints/);
  assert.equal(elements['older-name']!.textContent, 'Original Varro');
  const painted = (calls: string[]) => calls.filter(call => call.startsWith('sprites.get('));
  const poses = at.play(1);
  assert.equal(painted(poses).length, 25, 'one of the two is painted by code');
  at.pick('slash');
  assert.equal(elements['poses']!.children[2]!.attributes.get('aria-pressed'), 'true');
  assert.equal(elements['poses']!.children[0]!.attributes.get('aria-pressed'), 'false');
  const slash = painted(at.play(1.3)).join();
  for (const anim of ['windup', 'active', 'recover']) assert.ok(slash.includes(`"${anim}","arc"`), anim);

  for (const set of ['opus-varro', 'blender-varro']) {
    elements['older']!.value = set;
    elements['older']!.fire('change');
    for (const move of ['guard', 'run', 'slash']) {
      at.pick(move);
      assert.equal(painted(at.play(1)).length, 0, `${set} ${move} is baked`);
    }
  }
  assert.equal(elements['older-name']!.textContent, 'Blender Varro');
  at.pick('fall');
  assert.ok(painted(at.play(1.6)).every(call => call.includes('"dead"')), 'the old bakes have no fall');

  elements['turn']!.checked = true;
  elements['play']!.checked = false;
  at.play(1);
  assert.notEqual(elements['facing']!.value, '2');
});

test('GIVEN the comparison WHEN they fight THEN a bout is won and the next one begins, and the poses come back', async () => {
  const at = browser();
  const { elements, page } = at;
  at.run('varro-compare');
  await (page.scope as any).HadesVarroCompare.ready;
  const battles: { winner: number | null; fighters: { name: string; team: number }[] }[] = [];
  const sim = (page.scope as any).HadesSim, create = sim.createBattle;
  // Watch the bouts the page makes.
  sim.createBattle = (...args: unknown[]) => { const duel = create(...args); battles.push(duel); return duel; };
  elements['fight']!.fire('click');
  assert.equal(elements['fight']!.textContent, 'Back to the poses');
  assert.deepEqual(['older-name', 'newer-name'].map(id => elements[id]!.textContent), ['Original Varro · blue', 'Sculpted Varro · red']);
  assert.ok(elements['poses']!.hidden && elements['dials']!.hidden);
  assert.equal(battles[0]!.fighters.map(f => f.team).join(), '1,0');
  for (let i = 0; i < 150 && battles.length < 2; i++) at.play(2);
  assert.notEqual(battles[0]!.winner, null);
  assert.equal(battles.length, 2, 'the next bout follows the fall');
  elements['older']!.value = 'opus-varro';
  elements['older']!.fire('change');
  assert.equal(battles[2]!.fighters[0]!.name, 'Opus Varro');
  elements['fight']!.fire('click');
  assert.equal(elements['poses']!.hidden, false);
});

test('GIVEN a missing sheet WHEN the comparison loads THEN it says so', async () => {
  const at = browser('sculpted-varro/manifest.json');
  at.run('varro-compare');
  await (at.page.scope as any).HadesVarroCompare.ready;
  assert.match(at.elements['status']!.textContent, /could not load/);
  const old = browser('opus-varro/manifest.json');
  await assert.rejects((old.page.scope as any).HadesVarroFrames.load(undefined, undefined, 'opus-varro'), /opus-varro manifest/);
});

test('GIVEN the comparison page WHEN its scripts are read THEN they are Sprite Preview’s, with the two of its own', () => {
  const scripts = (name: string) => [...readFileSync(fileURLToPath(new URL(name, publicFolder)), 'utf8').matchAll(/engine\/([\w-]+)\.js"/g)].map(m => m[1]!);
  assert.deepEqual(scripts('varro-compare.html'), [...scripts('sprite-preview.html').filter(n => n !== 'sprite-preview'), 'sculpted-frames', 'varro-compare']);
});
