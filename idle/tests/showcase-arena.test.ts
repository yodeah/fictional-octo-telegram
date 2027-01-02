// The showcase's arena: its files, its ground on the graphics chip and the pace that decides how much of it is drawn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { seeded } from './render-harness.ts';

const folder = new URL('../public/', import.meta.url);

interface Pace { step: number; again: () => void; tell: (gap: number, work: number) => boolean }
interface View { x: number; y: number; scale: number; width: number; height: number; dpr: number; clock: number }
interface Picture { name: string; width: number; height: number; closed: boolean; close: () => void }
type Call = [name: string, ...args: any[]];

/** A context that writes down every call. `broken` is what it can't do. */
function fakeGl(calls: Call[], broken: { shaders?: boolean; lost?: boolean } = {}) {
  let made = 0;
  return new Proxy({}, {
    get: (_, key: string) => /^[A-Z_\d]+$/.test(key) ? key : (...args: any[]) => {
      calls.push([key, ...args]);
      if (key === 'getProgramParameter') return !broken.shaders;
      if (key === 'getProgramInfoLog') return 'no such thing';
      if (key === 'isContextLost') return !!broken.lost;
      if (key === 'getUniformLocation') return args[1];
      if (key === 'getExtension') return { loseContext: () => { calls.push(['loseContext']); } };
      return key.startsWith('create') ? `${key.slice(6)} ${++made}` : undefined;
    }
  });
}

/** Two kinds of dead with their three poses. */
const dead = [0, 1].map(kind => [0, 1, 2].map(pose => [pose * 100, kind * 200, 80, 130, 40, 120]));

function page({ gl = true, broken = {}, missing = '', crowd = false }: { gl?: boolean; broken?: { shaders?: boolean; lost?: boolean }; missing?: string; crowd?: boolean } = {}) {
  const calls: Call[] = [], pictures: Picture[] = [], fetched: string[] = [], warned: unknown[] = [], heard: Record<string, (event: object) => unknown> = {};
  const canvas = {
    width: 300, height: 150, style: {} as Record<string, string>, asked: [] as unknown[],
    getContext(...asked: unknown[]) { this.asked = asked; return gl ? context : null; },
    addEventListener(name: string, listener: (event: object) => unknown) { heard[name] = listener; }
  };
  const context = fakeGl(calls, broken), painted: Call[] = [];
  // On the map there are two by two units of lava, at the bottom left.
  const getImageData = (_x: number, _y: number, wide: number, high: number) => ({ data: Uint8Array.from({ length: wide * high * 4 }, (_, i) => i % 4 === 0 && i / 4 % wide < 8 && i / 4 >= wide * (high - 8) ? 255 : 0) });
  const brush = () => new Proxy({ getImageData } as Record<string, unknown>, {
    get: (target, key: string) => target[key] ?? ((...args: any[]) => { painted.push([key, ...args]); return { addColorStop() {} }; })
  });
  const scope: any = createContext({
    Math: Object.assign(Object.create(Math), { random: seeded(6) }),
    URL, console: { warn: (error: unknown) => warned.push(error) }, HadesData: { maps: {} }, HadesDraw: { state: { particles: [] } },
    document: { currentScript: { src: new URL('engine/any.js', folder).href }, createElement: () => ({ getContext: brush }) },
    fetch: (url: URL) => {
      const name = url.href.split('arena/')[1]!;
      fetched.push(name);
      return Promise.resolve({
        ok: name !== missing, blob: () => Promise.resolve({ name }),
        json: () => Promise.resolve(name === 'skull/arena.json' ? JSON.parse(readFileSync(new URL('sprites/arena/skull/arena.json', folder), 'utf8')) : { pieces: [[10, 20, 100, 300, -4, -5, -3], [200, 0, 300, 50, 2, 3, 6]], bowls: [[-9, -4, .5], [9, 3, .8, 7]], seats: [[0, -9, 1, 0]], cracks: [], grates: [[1, 2]], ...crowd && { seats: [[-9, -9, 1.3, .5], [9, -9, 1.3, -.5]], dead } })
      });
    },
    createImageBitmap: ({ name }: { name: string }) => {
      const picture: Picture = { name, width: 512, height: 512, closed: false, close() { this.closed = true; } };
      pictures.push(picture);
      return Promise.resolve(picture);
    }
  });
  scope.window = scope;
  for (const part of ['pace', 'ground', 'crowd', 'life', 'fire', 'blood', 'bats', 'magic', 'sparks', 'arena']) {
    const file = new URL(`engine/showcase-${part}.js`, folder);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  }
  // Whatever is painted by hand is in `lines`.
  const drawn: unknown[][] = [], lines: Call[] = [], own: Record<string, unknown> = { drawn, lines, drawImage: (...args: unknown[]) => { drawn.push(args); } };
  const ctx: any = new Proxy(own, { get: (target, key: string) => key in target ? target[key] : (...args: any[]) => { lines.push([key, ...args]); } });
  return { scope, canvas, calls, pictures, fetched, warned, heard, painted, ctx, load: (options?: object) => scope.HadesShowcaseArena.load(canvas, options) };
}

const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const viewed = (change: Partial<View> = {}): View => ({ x: 400, y: 250, scale: 40, width: 800, height: 450, dpr: 2, clock: 3, ...change });
/** What was drawn of the files, without smoke. */
const painted = ({ drawn }: { drawn: any[][] }) => drawn.filter(([picture]) => picture.name);
const draws = (calls: Call[]) => calls.filter(([name]) => name === 'drawArrays').length;
const last = (calls: Call[], uniform: string) => calls.filter(([name, at]) => name.startsWith('uniform') && at === uniform).at(-1)!.slice(2);

// ---- The pace ----

/** Feeds a pace pictures for some seconds and says at which steps it was. */
function run(pace: Pace, seconds: number, gapAt: (step: number, i: number) => number, work = 3) {
  const steps = [pace.step];
  for (let time = 0, i = 0; time < seconds * 1000; i++) {
    const gap = gapAt(pace.step, i);
    time += gap;
    if (pace.tell(gap, work)) steps.push(pace.step);
  }
  return steps;
}
const rough = (fps: number) => (_: number, i: number) => 1000 / fps + (i % 2 ? 9 : -9);

test('GIVEN pictures that come fast enough WHEN the pace watches THEN nothing is left out', () => {
  assert.deepEqual(run(page().scope.HadesShowcasePace.watch(), 60, () => 1000 / 60), [0]);
});

test('GIVEN a machine that is too slow until the lava stands still WHEN the pace watches THEN it goes down step by step, tries one step up once and stays', () => {
  const pace = page().scope.HadesShowcasePace.watch();
  assert.deepEqual(run(pace, 90, (step, i) => step >= 5 ? 1000 / 60 : rough(50)(step, i)), [0, 1, 2, 3, 4, 5, 4, 5]);
});

test('GIVEN a machine that is too slow whatever is left out WHEN the pace watches THEN it ends at the last step', () => {
  assert.deepEqual(run(page().scope.HadesShowcasePace.watch(), 60, rough(50)), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(run(page().scope.HadesShowcasePace.watch(), 60, rough(30)), [0, 2, 4, 6], 'two at once when it is far too slow');
});

test('GIVEN a phone in Low Power Mode WHEN leaving everything out makes nothing faster THEN it goes back and stays, but still answers to real trouble', () => {
  const pace = page().scope.HadesShowcasePace.watch();
  assert.deepEqual(run(pace, 60, () => 1000 / 30), [0, 6, 0]);
  assert.deepEqual(run(pace, 5, rough(20)), [0, 2, 4]);
});

test('GIVEN a graphics chip that manages exactly every other picture WHEN leaving everything out helps THEN the pace looks for the first step that is enough', () => {
  const pace = page().scope.HadesShowcasePace.watch();
  assert.deepEqual(run(pace, 11, step => step >= 3 ? 1000 / 60 : 1000 / 30), [0, 6, 1, 3]);
});

test('GIVEN a machine just short of 60 WHEN leaving everything out reaches it THEN the pace does not settle for less', () => {
  const pace = page().scope.HadesShowcasePace.watch();
  assert.deepEqual(run(pace, 11, step => step >= 3 ? 1000 / 60 : 1000 / 54), [0, 6, 1, 2, 3]);
  // Even where all of that is not quite enough, some of it is better than none.
  assert.deepEqual(run(page().scope.HadesShowcasePace.watch(), 30, step => 1000 / (48 + step)), [0, 6, 1, 2, 3, 4, 5, 6]);
});

test('GIVEN even pictures that take most of the time to make WHEN the pace watches THEN that is no limit of the browser and it steps down', () => {
  assert.deepEqual(run(page().scope.HadesShowcasePace.watch(), 4, () => 1000 / 30, 28), [0, 2]);
});

test('GIVEN a pace that has stepped down WHEN what is drawn changes altogether THEN it begins at the top again, unless a step is forced', () => {
  const { watch } = page().scope.HadesShowcasePace, pace = watch(), held = watch(3);
  run(pace, 9, rough(35));
  assert.ok(pace.step > 1);
  pace.again();
  held.again();
  assert.deepEqual([pace.step, held.step], [0, 3]);
  assert.deepEqual(run(pace, 4, rough(35)), [0, 2]);
});

test('GIVEN a hidden tab or a very fast screen WHEN the pace watches THEN the gap counts for nothing and it still judges', () => {
  const { watch } = page().scope.HadesShowcasePace;
  assert.deepEqual(run(watch(), 60, (_, i) => i % 40 === 0 ? 5000 : rough(30)(_, i)), [0]);
  assert.deepEqual(run(watch(), 5, () => 2), [0]);
});

test('GIVEN an address WHEN it names a step THEN that one is held for good, and nonsense is ignored', () => {
  const { watch, asked } = page().scope.HadesShowcasePace;
  assert.deepEqual([null, '', '3', '6', '7', '-1', '2.5'].map(asked), [null, null, 3, 6, null, null, null]);
  assert.deepEqual(run(watch(3), 20, rough(20)), [3]);
});

// ---- The files ----

test('GIVEN a phone WHEN the arena loads THEN it takes the small pictures, tells how far it is and has its map', async () => {
  const at = page(), parts: number[] = [];
  const arena = await at.load({ small: true, progress: (part: number) => parts.push(part) });
  assert.deepEqual(at.fetched.sort(), ['arena.json', 'beyond.webp', 'flames-small.webp', 'floor-small.webp', 'flow.webp', 'lava.webp', 'pieces-small.webp']);
  assert.equal(parts.length, 7);
  assert.equal(parts.at(-1), 1);
  assert.deepEqual(plain(at.scope.HadesData.maps[at.scope.HadesShowcaseArena.map]), { name: 'Fire pit', a: 10.2, b: 6.9, obstacles: [] });
  assert.deepEqual(plain(arena.layout.grates), [[1, 2]]);
  const large = page();
  await large.load();
  assert.ok(large.fetched.includes('floor.webp') && large.fetched.includes('pieces.webp'));
});

test('GIVEN a file that is not there WHEN the arena loads THEN it says which', async () => {
  await assert.rejects(page({ missing: 'lava.webp' }).load(), /could not load lava\.webp/);
});

test('GIVEN the layout WHEN pieces and fires are drawn THEN each is cut from its picture, stands at its depth and only high ones hide someone', async () => {
  for (const small of [false, true]) {
    const at = page(), { stage } = await at.load({ small }), dots = small ? .6 : 1;
    assert.deepEqual(plain(stage.pieces.slice(0, 4).map(({ depth, x0, x1, tall }: any) => ({ depth, x0, x1, tall }))), [
      { depth: -3, x0: -4, x1: -3, tall: true }, { depth: 6, x0: 2, x1: 5, tall: false },
      { depth: -4 / .64 + 1.25, x0: -9, x1: -9, tall: false }, { depth: 7.25, x0: 9, x1: 9, tall: false }
    ]);
    stage.pieces[0].draw(at.ctx, viewed());
    const [atlas, ...cut] = at.ctx.drawn.pop();
    assert.equal(atlas.name, small ? 'pieces-small.webp' : 'pieces.webp');
    assert.deepEqual(cut, [10 * dots, 20 * dots, 100 * dots, 300 * dots, -4, -5, 1, 3]);
    const [one, other] = [0, .1].map(clock => { stage.pieces[2].draw(at.ctx, viewed({ clock })); return at.ctx.lines.splice(0) as Call[]; });
    assert.notDeepEqual(one, other, 'the fire moves');
    assert.ok(one!.some(([name, x, y]) => name === 'translate' && x === -9 && y === -4), 'on its foot');
  }
});

// ---- The ground ----

test('GIVEN a graphics chip WHEN the arena is drawn THEN one triangle covers the canvas, the corners belong to the camera and nothing is painted above', async () => {
  const at = page(), arena = await at.load({ small: true });
  assert.equal(arena.alive, true);
  assert.deepEqual(plain(at.canvas.asked), ['webgl', { alpha: false, antialias: false, depth: false, stencil: false }]);
  assert.ok(at.pictures.filter(picture => !/^(pieces|flames)/.test(picture.name)).every(picture => picture.closed), 'what the chip has is given back');
  assert.equal(at.calls.filter(([name]) => name === 'generateMipmap').length, 1, 'only the lava repeats');
  arena.stage.back(at.ctx, viewed());
  assert.equal(draws(at.calls), 1);
  assert.deepEqual([at.canvas.width, at.canvas.height, at.canvas.style['width'], at.canvas.style['left']], [1040, 585, '800px', '0px']);
  assert.deepEqual(last(at.calls, 'from'), [-10, -6.25]);
  assert.deepEqual(last(at.calls, 'span'), [20, 11.25]);
  assert.deepEqual(last(at.calls, 'time'), [3]);
  assert.deepEqual(painted(at.ctx), []);
  arena.stage.back(at.ctx, viewed({ dpr: 1 }));
  assert.equal(at.canvas.width, 800, 'never finer than the screen');
});

test('GIVEN lava at half the rate WHEN the camera moves THEN every other picture is the last one moved along, and it stays under the fighters', async () => {
  const at = page(), arena = await at.load();
  arena.ease(4);
  assert.equal(arena.stage.sharpness, 1);
  const from = viewed(), to = viewed({ x: 404, y: 247, scale: 40.4 });
  arena.stage.back(at.ctx, from);
  assert.deepEqual([at.canvas.style['left'], at.canvas.style['width'], draws(at.calls)], ['-16px', '832px', 1]);
  arena.stage.back(at.ctx, to);
  assert.equal(draws(at.calls), 1);
  const [x, y, grown] = [...at.canvas.style['transform']!.matchAll(/-?[\d.]+(?=px|\))/g)].map(Number) as [number, number, number];
  // A spot on the floor, in the canvas that was drawn and then moved with it.
  const spot = [3, -2], drawn = [from.x + spot[0]! * from.scale + 16, from.y + spot[1]! * from.scale + 16];
  assert.ok(Math.abs(drawn[0]! * grown + x - 16 - (to.x + spot[0]! * to.scale)) < .02);
  assert.ok(Math.abs(drawn[1]! * grown + y - 16 - (to.y + spot[1]! * to.scale)) < .02);
  arena.stage.back(at.ctx, to);
  assert.deepEqual([draws(at.calls), at.canvas.style['transform']], [2, '']);
  for (const jump of [{ x: 440 }, { x: 360 }, { y: 300 }, { y: 200 }]) {
    const before = draws(at.calls);
    arena.stage.back(at.ctx, viewed(jump));
    arena.stage.back(at.ctx, viewed());
    assert.equal(draws(at.calls), before + 2, 'an edge would show, so it is drawn');
  }
  arena.ease(0);
  arena.stage.back(at.ctx, viewed());
  assert.equal(at.canvas.style['left'], '0px');
});

test('GIVEN the last steps WHEN the ground is drawn THEN the lava stands still, and then everything is coarser', async () => {
  const at = page(), arena = await at.load();
  const used = () => at.calls.filter(([name]) => name === 'useProgram').at(-1)![1];
  arena.stage.back(at.ctx, viewed());
  const moving = used();
  arena.ease(5);
  arena.stage.back(at.ctx, viewed());
  assert.notEqual(used(), moving);
  assert.equal(at.canvas.width, 832 * 1.5);
  arena.ease(6);
  assert.equal(arena.stage.sharpness, .7);
  arena.stage.back(at.ctx, viewed({ dpr: 1.4 }));
  arena.stage.back(at.ctx, viewed({ dpr: 1.4, x: 900 }));
  assert.equal(at.canvas.width, Math.round(832 * 1.05));
});

test('GIVEN no graphics chip, or one that cannot do it WHEN the arena is drawn THEN the still picture lies under the fighters', async () => {
  for (const options of [{ gl: false }, { broken: { shaders: true } }, { broken: { lost: true } }]) {
    const at = page(options), arena = await at.load();
    assert.equal(arena.alive, false);
    arena.stage.back(at.ctx, viewed());
    assert.deepEqual(painted(at.ctx).map(([picture, ...where]) => [picture.name, ...where]), [['beyond.webp', -15, -20, 30, 40], ['floor.webp', -15, -10, 30, 20]]);
    assert.equal(at.warned.length, 'shaders' in (options.broken ?? {}) ? 1 : 0);
    assert.equal(draws(at.calls), 0);
  }
});

test('GIVEN a phone that takes the graphics chip away WHEN it is given back THEN the still picture bridges the gap and is put away again', async () => {
  const at = page(), arena = await at.load();
  let prevented = false;
  at.heard['webglcontextlost']!({ preventDefault: () => { prevented = true; } });
  arena.stage.back(at.ctx, viewed());
  assert.ok(prevented);
  assert.equal(painted(at.ctx).length, 0, 'the picture is not unpacked yet');
  await new Promise(setImmediate);
  arena.stage.back(at.ctx, viewed());
  assert.equal(painted(at.ctx).length, 2);
  const [bridge] = painted(at.ctx)[0] as [Picture];
  await at.heard['webglcontextrestored']!({});
  arena.stage.back(at.ctx, viewed());
  assert.equal(arena.alive, true);
  assert.equal(painted(at.ctx).length, 2);
  assert.ok(bridge.closed);
  assert.equal(draws(at.calls), 1);
});

// ---- What lives in it ----

const sent = (calls: Call[]) => calls.filter(([name]) => name === 'bufferSubData').length;

test('GIVEN someone in the stands WHEN the arena is drawn THEN all of them take one call, and nothing is sent while they sit still', async () => {
  const at = page({ crowd: true }), arena = await at.load({ small: true });
  assert.ok(at.fetched.includes('dead-small.webp'));
  assert.deepEqual(at.calls.filter(([name]) => name === 'texImage2D').map(([, , , format]) => format), ['RGB', 'RGB', 'RGB', 'RGB', 'RGBA']);
  arena.stage.back(at.ctx, viewed());
  assert.deepEqual(at.calls.filter(([name]) => name === 'drawArrays').map(call => call.slice(1)), [['TRIANGLES', 0, 3], ['TRIANGLES', 0, 12]]);
  assert.deepEqual(last(at.calls, 'sheet'), [.6 / 512, .6 / 512]);
  assert.deepEqual(last(at.calls, 'from'), [-10, -6.25]);
  assert.equal(sent(at.calls), 1);
  arena.stage.back(at.ctx, viewed());
  assert.equal(sent(at.calls), 1);
  arena.hear({ type: 'death', who: 0 }, { fighters: [{ x: 0, y: 0 }], winner: null });
  const later = (from: number) => { for (let i = 1; i <= 90; i++) arena.stage.back(at.ctx, viewed({ clock: from + i / 60 })); };
  later(3);
  assert.ok(sent(at.calls) > 20, 'now they leap');
  arena.ease(3);
  const before = sent(at.calls), drawn = draws(at.calls);
  later(5);
  assert.deepEqual([sent(at.calls), draws(at.calls)], [before, drawn + 180], 'at the third step they stay, but keep still');
  arena.ease(5);
  arena.stage.back(at.ctx, viewed({ clock: 9 }));
  assert.deepEqual(last(at.calls, 'heat'), [0]);
});

test('GIVEN no graphics chip WHEN the arena is drawn THEN the dead stand on the still picture until the third step leaves them out', async () => {
  const at = page({ crowd: true, gl: false }), arena = await at.load();
  Object.assign(at.ctx, { scale() {} });
  const names = () => { at.ctx.drawn.length = 0; arena.stage.back(at.ctx, viewed()); return painted(at.ctx).map(([{ name }]) => name); };
  assert.deepEqual(names(), ['beyond.webp', 'floor.webp', 'dead.webp', 'dead.webp']);
  arena.ease(3);
  assert.deepEqual(names(), ['beyond.webp', 'floor.webp']);
});

test('GIVEN a death and a slam WHEN the ground is drawn THEN the lava is hotter and its clock ahead, and the grate flares where it is', async () => {
  const at = page(), arena = await at.load(), duel = { fighters: [{ x: 0, y: 0 }], winner: null };
  arena.stage.back(at.ctx, viewed());
  assert.deepEqual([last(at.calls, 'heat'), last(at.calls, 'time')], [[0], [3]]);
  arena.hear({ type: 'death', who: 0 }, duel);
  arena.hear({ type: 'swing', who: 0, shape: 'slam', angle: 0, reach: 1 }, duel);
  for (let i = 1; i <= 30; i++) arena.stage.back(at.ctx, viewed({ clock: 3 + i / 60 }));
  assert.deepEqual(last(at.calls, 'heat'), [1]);
  assert.ok(last(at.calls, 'time')[0] > 4);
  const [flares] = last(at.calls, 'flares');
  assert.ok(flares[0] === 1 && Math.abs(flares[1] - 1.28) < 1e-6 && flares[2] > .9);
});

test('GIVEN a map with lava far below WHEN the camera shows it THEN embers, smoke and flames come from there, and none are left after the second step', async () => {
  const at = page(), arena = await at.load(), view = viewed({ x: 900, y: -500 });
  for (let i = 1; i <= 60; i++) arena.stage.back(at.ctx, { ...view, clock: 3 + i / 60 });
  at.ctx.drawn.length = 0;
  const all = () => { at.ctx.lines.length = 0; arena.stage.back(at.ctx, view); arena.stage.front(at.ctx, view); return at.ctx.drawn.splice(0) as any[][]; };
  const seen = all(), burning = (at.ctx.lines as Call[]).filter(([name]) => name === 'translate');
  assert.ok(burning.length > 3 && burning.every(([, x, y]) => Math.abs(x + 14) < .7 && y > 18.5 && y < 20.2), 'flames where nothing but lava is around');
  const places = seen.filter(([picture]) => picture.name !== 'flames.webp').map(args => args.slice(-4)).map(([x, y, wide, high]) => [x + wide / 2, y + high / 2]);
  assert.ok(places.length > 40);
  assert.ok(places.every(([x, y]) => Math.abs(x + 14.5) < 2 && y > 14 && y < 20.5), 'around its square');
  arena.ease(2);
  assert.deepEqual(all(), []);
});

test('GIVEN a computer or a phone WHEN the ground is made ready THEN only on the computer does the air tremble', async () => {
  const sources = async (small: boolean) => {
    const at = page();
    await at.load({ small });
    return at.calls.filter(([name]) => name === 'shaderSource').map(([, , source]) => String(source)).join().includes('air = hot');
  };
  assert.deepEqual([await sources(false), await sources(true)], [true, false]);
});

test('GIVEN Skull Gate on a phone WHEN the ground opens THEN the small floor and moving falls use the shared lava texture', async () => {
  const at = page({ crowd: true });
  const arena = await at.load({ name: 'skull', small: true });
  assert.ok(at.fetched.includes('skull/floor-small.webp'));
  assert.ok(at.fetched.includes('skull/flow.webp'));
  assert.ok(at.fetched.includes('lava.webp'));
  assert.ok(at.calls.some(([name, , source]) => name === 'shaderSource' && String(source).includes('float cascade')));
  arena.stage.back(at.ctx, viewed());
  assert.equal(draws(at.calls), 2);
});

test('GIVEN a name nobody knows WHEN an arena is loaded THEN it is the lava arena, as without a name', async () => {
  const files = async (options: object) => { const at = page(); await at.load(options); return at.fetched.sort(); };
  const lava = await files({});
  assert.deepEqual(await files({ name: 'toString' }), lava);
  assert.deepEqual(await files({ name: 'lava' }), lava);
  assert.notDeepEqual(await files({ name: 'skull' }), lava);
});

test('GIVEN an arena seen from as close as a hunt WHEN it loads THEN the camera and the inscription under the fighters change for the hunt alone', async () => {
  const seen = async (options: object) => {
    const at = page(), { stage: { far, headroom, closer } } = await at.load(options);
    const dimmed = at.calls.filter(([name, , source]) => name === 'shaderSource' && String(source).includes('color *= 1. - 0.58')).length;
    return { far, headroom, closer, dimmed };
  };
  assert.deepEqual(await seen({}), { far: 1.1, headroom: 0, closer: 1, dimmed: 0 });
  assert.deepEqual(await seen({ hunt: true }), { far: 1.1, headroom: 0, closer: 1.45, dimmed: 0 });
  assert.deepEqual(await seen({ name: 'skull' }), { far: 1.52, headroom: 3.4, closer: 1, dimmed: 0 });
  assert.deepEqual(await seen({ name: 'skull', hunt: true }), { far: 1.1, headroom: .7, closer: 1.28, dimmed: 2 }, 'moving and standing still');
});

test('GIVEN the low rail and the fires at Skull Gate WHEN somebody stands behind them THEN they fade in a hunt, and stay as they are in the showcase', async () => {
  const fading = async (options: object) => {
    const { stage } = await page().load(options), pieces = stage.pieces as { tall: boolean; x0: number; x1: number }[];
    return { fires: pieces.filter(one => one.tall && one.x0 === one.x1).length, walls: pieces.filter(one => one.tall && one.x0 < one.x1).length };
  };
  const wide = await fading({ name: 'skull' }), hunt = await fading({ name: 'skull', hunt: true });
  assert.equal(wide.fires, 0);
  assert.ok(hunt.fires > 0);
  assert.ok(hunt.walls > wide.walls);
  assert.deepEqual(await fading({ hunt: true }), await fading({}), 'the lava arena has no low rail');
});

test('GIVEN an arena nobody needs any more WHEN it is left THEN its pictures and its graphics context are given back, and it does not ask for them again', async () => {
  for (const gl of [true, false]) {
    const at = page({ gl }), arena = await at.load({ name: 'skull' });
    arena.stage.back(at.ctx, viewed());
    arena.leave();
    assert.ok(at.pictures.every(picture => picture.closed), 'every picture is closed');
    assert.deepEqual([arena.alive, at.canvas.width, at.canvas.height], [false, 0, 0]);
    if (!gl) continue;
    assert.ok(at.calls.some(([name, what]) => name === 'getExtension' && what === 'WEBGL_lose_context'));
    assert.equal(at.calls.at(-1)![0], 'loseContext');
    const unpacked = at.pictures.length;
    at.heard['webglcontextlost']!({ preventDefault: () => assert.fail('it must not come back') });
    await new Promise(setImmediate);
    assert.equal(at.pictures.length, unpacked);
  }
});

test('GIVEN the three Skull Gate spillways WHEN the clock moves and pauses THEN spray arcs from each foot and freezes on pause', async () => {
  for (const small of [true, false]) {
    const at = page(), { stage, layout, ease } = await at.load({ name: 'skull', small });
    const plunges: [number, number, number][] = layout.plunges;
    assert.equal(plunges.length, 3);
    const spray = (clock: number, y = 380) => {
      at.ctx.lines.length = 0;
      stage.back(at.ctx, viewed({ clock, y }));
      return (at.ctx.lines as Call[]).filter(([name]) => name === 'ellipse');
    };
    const seen = spray(2);
    assert.deepEqual(spray(2), seen);
    assert.notDeepEqual(spray(2.2), seen);
    for (const [cx, cy, width] of plunges) {
      const beads = seen.filter(([, x, y]) => Math.abs(x - cx) < width * .72 + .5 && y <= cy && y >= cy - .7);
      assert.equal(beads.length, Math.ceil(width * (small ? 7 : 14)));
    }
    assert.deepEqual(spray(3, 0), [], 'no spray above the frame');
    ease(1);
    assert.ok(spray(4).length < seen.length);
    ease(2);
    assert.deepEqual(spray(5), []);
  }
});

test('GIVEN Skull Gate WHEN the eye fires burn THEN each has two smaller tongues around a core anchored in the socket', async () => {
  const at = page(), { stage, layout } = await at.load({ name: 'skull' });
  const eyes = layout.bowls.filter(([, y]: [number, number]) => y < -8.7);
  assert.equal(eyes.length, 2);
  for (const eye of eyes) {
    const [x, y] = eye;
    const fire = stage.pieces[layout.pieces.length + layout.bowls.indexOf(eye)];
    at.ctx.lines.length = 0;
    fire.draw(at.ctx, viewed());
    const tips = (at.ctx.lines as Call[]).filter(([name]) => name === 'translate');
    assert.equal(tips.length, 3);
    assert.ok(tips[0]![1] < x && tips[1]![1] > x);
    assert.deepEqual(tips[2], ['translate', x, y]);
  }
});

test('GIVEN the Skull Gate platform WHEN foreground pieces are sorted THEN each covers only its own section of the rail', async () => {
  const { layout, stage } = await page().load({ name: 'skull' });
  const panels: [number, number, number, number, number, number, number][] = layout.pieces;
  assert.ok(panels.length > 12);
  for (const [i, [x, y, , depth]] of layout.bowls.entries()) {
    if (depth < 0) continue;
    const base = panels.find(([, , w, h, left, top]) => x >= left && x <= left + w / 100 && y >= top && y <= top + h / 100);
    assert.ok(base && stage.pieces[panels.length + i].depth > base[6], 'each fire is in front of its bowl');
  }
  for (const [left, top, width, height, , , depth] of panels) {
    assert.ok(depth >= 0);
    assert.ok(width < 300 && height < 220, 'one short rail, brazier or post per cut-out');
    assert.ok(left + width <= layout.atlas[0] && top + height <= layout.atlas[1]);
  }
});
