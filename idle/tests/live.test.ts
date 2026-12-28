// The 3D trial (real-3d.html): the shipped models, how they move, and the page that shows them, on a graphics chip that
// draws nothing and writes down what it was asked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { browser, fetchedAll, plain, settle } from './showcase-harness.ts';

type Call = [name: string, ...args: any[]];

/** Uniforms are read from the shaders' own text, so a name the page gets wrong is missing here too. */
function chip({ links = true } = {}) {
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

/** The page's scripts, in its own order. */
function trial(options: Parameters<typeof browser>[0] = {}) {
  const at = browser(options);
  for (const name of ['model', 'shaders', 'paint', 'cast', 'page']) at.run(`live-${name}`);
  return at;
}
async function begin(options: Parameters<typeof browser>[0] = {}) {
  const at = trial(options);
  at.run('showcase');
  const show = at.scope.HadesShowcase;
  await show.ready;
  await fetchedAll({ show });
  return { ...at, show, text: (id: string) => at.ids[id]!.textContent };
}
const until = async (done: () => boolean) => { for (let i = 0; i < 4000 && !done(); i++) await settle(); assert.ok(done()); };

for (const fighter of ['gladius', 'blades']) test(`GIVEN the shipped model of ${fighter} WHEN it is read THEN it has every move of the pictures and stands where they do`, async () => {
  const { scope } = trial(), model = await scope.HadesLiveModel.load(fighter);
  assert.equal(await scope.HadesLiveModel.load(fighter), model);
  const index = JSON.parse(readFileSync(new URL(`../public/sprites/showcase/${fighter}/index.json`, import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(model.clips).sort(), Object.keys(index.marks).sort());
  assert.ok(model.bytes < 2.5e6, `${model.bytes} bytes`);
  assert.ok(model.faces.every((at: number) => at < model.vertices));
  for (let v = 0; v < model.vertices; v++) {
    const bones = model.mesh.subarray(v * 28 + 20, v * 28 + 24), weights = model.mesh.subarray(v * 28 + 24, v * 28 + 28);
    assert.equal(weights.reduce((sum: number, w: number) => sum + w, 0), 255);
    assert.ok(Math.max(...bones) < model.bones);
  }
  const matrices = new Float32Array(model.size), off: string[] = [];
  for (const [name, clip] of Object.entries<any>(model.clips)) for (let i = 0; i < clip.count; i++) {
    model.pose(name, clip.loop ? i / clip.count : clip.times[i], matrices);
    assert.ok(matrices.every(Number.isFinite), `${name} ${i}`);
    // There the picture has the blade's smear in it.
    if (clip.wakes[i].includes(true)) continue;
    const place = ['stand', 'blows', 'more', 'struck'].map(kind => index.sheets[`0-${kind}`]?.[name]?.[i]).find(Boolean), [left, top, right, bottom] = model.box(matrices, 0);
    // Spheres round the bones reach a little farther than what is drawn, and never less far.
    const [w, h, x, y] = place.map((n: number) => n / 100), over = [-x - left, -y - top, right - (w - x), bottom - (h - y)];
    if (over.some(v => v < -.16 || v > 1.3)) off.push(`${name} ${i}: ${over.map(v => v.toFixed(2))}`);
  }
  assert.deepEqual(off, []);
});

test('GIVEN a moment between two poses WHEN it is looked up THEN loops go round and everything else stays at its end', () => {
  const { between } = trial().scope.HadesLiveModel, blow = { count: 3, loop: false, times: [0, .1, .3] }, loop = { count: 4, loop: true };
  const at = (clip: object, time: number) => plain(between(clip, time)).map((v: number) => Math.round(v * 100) / 100);
  assert.deepEqual(at(blow, .2), [1, 2, .5]);
  assert.deepEqual(at(blow, 9), [2, 2, 0]);
  assert.deepEqual(at(blow, -1), [0, 1, 0]);
  assert.deepEqual(at(loop, .875), [3, 0, .5]);
  assert.deepEqual(at(loop, -.25), [3, 0, 0]);
});

test('GIVEN a slash WHEN the blade is fast THEN it leaves a smear that begins at its point, and none in guard', async () => {
  const { scope } = trial(), model = await scope.HadesLiveModel.load('gladius'), { times, wakes } = model.clips.slash;
  const time = times[wakes.findIndex(([sword]: boolean[]) => sword)], path = model.smear('slash', time, 0, .045, 5);
  assert.equal(path.length, 5);
  const size = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
  for (const [grip, point] of path) assert.ok(Math.abs(size(grip, point) - 1.31) < .08);
  assert.ok(size(path[0][1], path[4][1]) > .3);
  assert.equal(model.smear('idle', 0, 0, .045, 5), undefined);
  // His left hand holds a shield.
  assert.equal(model.smear('slash', time, 1, .045, 5), undefined);
  const mark = plain(model.markAt('slash', times[3])).map((v: number) => v.toFixed(2));
  assert.deepEqual(mark, model.clips.slash.marks[3].map((v: number) => v.toFixed(2)));
});

test('GIVEN a model that cannot be fetched WHEN it is asked for again THEN it is fetched again', async () => {
  const { scope, on } = trial({ broken: 'blades.bin' });
  await assert.rejects(scope.HadesLiveModel.load('blades'), /could not be loaded/);
  on.broken = '';
  assert.equal((await scope.HadesLiveModel.load('blades')).poses, 272);
});

test('GIVEN a fighter in guard WHEN he is struck and turns THEN he passes over into it instead of jumping', async () => {
  const { scope } = trial(), model = await scope.HadesLiveModel.load('gladius'), seen: { matrices: number[]; angle: number; paths: number }[] = [];
  let now = 0, blind = false;
  scope.performance.now = () => now;
  const paint = { canvas: { height: 900 }, draw: (_: object, matrices: Float32Array, { angle, paths }: any) => {
    seen.push({ matrices: [...matrices], angle, paths: paths.length });
    return blind ? undefined : { x: -1, y: -2, w: 3, h: 4, wide: 300, high: 400 };
  } };
  const man = scope.HadesLiveCast.sculpt(model, paint, { blue: false, density: () => 100, shadows: () => true });
  const picture = man.picture(0, 'idle', 0, 0);
  assert.equal(man.picture(0, 'idle', 0, 0), picture);
  assert.equal(seen.length, 1, 'body and shadow are one drawing');
  // His canvas is a little larger than he is, and just as fine.
  assert.deepEqual([picture.image.width, picture.image.height, picture.w.toFixed(2), picture.h.toFixed(2)], [320, 448, '3.20', '4.48']);
  const far = (a: number[], b: ArrayLike<number>) => Math.max(...a.map((v, i) => Math.abs(v - b[i]!))), goal = model.pose('hurt:turn', .1, new Float32Array(model.size));
  now = 16;
  man.picture(4, 'hurt:turn', 0, .1);
  now = 32;
  man.picture(4, 'hurt:turn', 0, .1);
  now = 100;
  man.picture(4, 'hurt:turn', 0, .1);
  const [guard, first, second, third] = seen;
  assert.ok(far(first!.matrices, guard!.matrices) < .001 && far(second!.matrices, goal) > .01 && far(third!.matrices, goal) < .001);
  assert.ok(first!.angle > 0 && second!.angle > first!.angle && third!.angle < Math.PI / 2);
  const still = picture.still();
  assert.ok(still.image !== picture.image && still.image.width === 320 && still.w === picture.w);
  // A chip that has lost everything leaves the last picture.
  blind = true;
  now = 2000;
  assert.equal(man.picture(4, 'idle', 0, .2), picture);
  assert.equal(picture.w, still.w);
});

test('GIVEN a browser with WebGL 2 WHEN the trial opens THEN they fight as models and no baked picture is fetched', async () => {
  const { gl, calls, count } = chip(), at = await begin({ gl });
  assert.equal(at.scope.location.search, '?bout=sword-blades');
  assert.match(at.text('told'), /^3D models · 4\.\d MB · 6\dk \+ 6\dk triangles · any side$/);
  assert.deepEqual(at.fetched.filter(name => name.endsWith('.pack')), []);
  const names = new Set<string>();
  await at.play(20, () => { for (const i of [0, 1]) names.add(at.show.showing(i)); });
  assert.ok(names.size > 8, [...names].join());
  assert.ok(count('drawElements') > 1000);
  assert.ok(calls.some(([name, mode, first, points]) => name === 'drawArrays' && mode === 'TRIANGLES' && !first && points > 3), 'a smear behind a blade');
  // Every number it was sent has a place in a shader.
  assert.deepEqual(calls.filter(([name, place]) => name.startsWith('uniform') && place === undefined), []);
  for (const clips of at.show.cast) assert.ok(clips.turns && clips.has('idle') && !clips.has('fly') && clips.loaded('idle') && clips.here(0, 'idle'));
  // On a slow phone nobody throws a shadow on himself.
  const slow = chip(), phone = await begin({ gl: slow.gl, search: '?step=3' }), drawn = ({ count }: typeof slow) => count('drawElements') / count('texSubImage2D');
  await phone.play(1);
  // The page tries its last step for a moment whenever pictures come at an even 30 a second, as they do here.
  assert.ok(drawn({ gl, calls, count }) > 1.9);
  assert.equal(drawn(slow), 1);
});

test('GIVEN the models WHEN the baked pictures are asked for and sent away again THEN the same bout goes on with each', async () => {
  const at = await begin({ gl: chip().gl }), { hall } = at.scope.HadesLivePage, { duel } = at.show;
  at.on.broken = '.pack';
  at.ids['kind']!.click();
  await until(() => !at.ids['kind']!.disabled);
  assert.match(at.text('told'), /could not be loaded/);
  assert.equal(hall.painted, false);
  at.on.broken = '';
  at.ids['kind']!.click();
  await until(() => !at.ids['kind']!.disabled);
  assert.deepEqual([hall.painted, at.text('kind')], [true, 'Show 3D models']);
  assert.match(at.text('told'), /^Baked pictures · \d+\.\d MB · 8 sides$/);
  await at.play(6);
  const [clips] = at.show.cast;
  assert.ok(!clips.turns && !clips.markAt && clips.loaded('chop') && at.bitmaps.made > 20);
  await clips.ready(0, 'idle');
  assert.ok(clips.here(0, 'idle'));
  // A new bout keeps to the pictures.
  at.ids['again']!.click();
  await until(() => at.show.duel !== duel);
  await fetchedAll(at);
  await at.play(1);
  assert.equal(hall.painted, true);
  at.ids['kind']!.click();
  await until(() => !hall.painted);
  await at.play(1);
  assert.equal(at.text('kind'), 'Show baked pictures');
  at.show.cast[0].leave();
  assert.equal(hall.models.length, 1);
});

test('GIVEN pictures on show WHEN another line-up is fetched THEN it comes as pictures too', async () => {
  const { scope } = trial({ gl: chip().gl }), hall = scope.HadesLiveCast.hall({ small: true }), cast = [{ fighter: 'gladius', team: 'red' }];
  const [first] = await hall.load(cast);
  const { image } = first.picture(0, 'idle', 0, 0);
  assert.ok(image.width > 64, 'drawn without anybody saying how fine');
  await hall.show(true);
  await hall.arm(cast);
  await hall.sharpen(cast[0]);
  const [second] = await hall.load(cast);
  assert.ok(!first.turns && !second.turns && second.frameOf('idle', 0) === 0);
  // Somebody without a model is always a picture.
  await hall.load([{ fighter: 'maul', team: 'red' }]);
  const before = hall.held;
  hall.keep([{ fighter: 'maul', team: 'red' }]);
  assert.ok(hall.painted && hall.held > 0 && hall.held < before, 'whoever has left is forgotten');
});

test('GIVEN a browser without WebGL 2 WHEN the trial opens THEN it shows the pictures and says so', async () => {
  const at = await begin();
  assert.match(at.text('told'), /cannot draw the models/);
  assert.equal(at.ids['kind']!.disabled, true);
  await at.play(1);
  await at.ids['closer']!.fire('click');
  assert.match(at.text('turn'), /cannot draw/);
});

test('GIVEN a chip that refuses the shaders or loses its memory WHEN it is asked to draw THEN it says so or stops', async () => {
  assert.throws(() => trial({ gl: chip({ links: false }).gl }).scope.HadesLivePaint.open(), /no such chip/);
  const { gl, count } = chip(), at = trial({ gl }), paint = at.scope.HadesLivePaint.open(), model = await at.scope.HadesLiveModel.load('gladius');
  const matrices = model.pose('idle', 0, new Float32Array(model.size)), how = { angle: 0, density: 100, shadows: false };
  const small = paint.draw(model, matrices, how);
  assert.equal(count('drawElements'), 1);
  assert.ok(small.wide > 150 && paint.canvas.width >= small.wide && paint.canvas.height >= small.high);
  // However near one looks, a picture stays within what every chip can hold.
  const large = paint.draw(model, matrices, { ...how, density: 5000 });
  assert.ok(Math.max(large.wide, large.high) <= 2049);
  at.lost['webglcontextlost']!();
  assert.equal(paint.lost, true);
  assert.equal(paint.draw(model, matrices, how), undefined);
});

test('GIVEN the closer look WHEN a fighter is dragged, chosen or slowed THEN he turns, changes and moves', async () => {
  const at = await begin({ gl: chip().gl }), { ids } = at, near = ids['near'] as any, page = at.scope.HadesLivePage;
  Object.assign(near, { clientWidth: 300, clientHeight: 400, width: 0, height: 0, setPointerCapture() {}, getContext: () => at.canvas.getContext() });
  await ids['closer']!.fire('click');
  assert.deepEqual([ids['viewer']!.hidden, near.width, ids['move']!.children.length], [false, 0, 23]);
  await at.play(.2);
  assert.deepEqual([near.width, near.height], [600, 800]);
  const from = page.turned;
  near.fire('pointermove', { clientX: 50 });
  near.fire('pointerdown', { clientX: 50, pointerId: 1 });
  near.fire('pointermove', { clientX: 150 });
  near.fire('pointerup');
  near.fire('pointermove', { clientX: 300 });
  assert.ok(Math.abs(page.turned - (from - 1.2)) < 1e-9);
  let stopped = 0;
  for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'Tab']) near.fire('keydown', { key, preventDefault() { stopped++; } });
  assert.equal(stopped, 3);
  assert.ok(Math.abs(page.turned - (from - 1)) < 1e-9);
  ids['calm']!.click();
  assert.equal(ids['calm']!.attributes.get('aria-pressed'), 'true');
  ids['calm']!.click();
  assert.equal(ids['calm']!.attributes.get('aria-pressed'), 'false');
  for (const move of ['run', 'chop', 'nothing']) {
    Object.assign(ids['move']!, { value: move });
    ids['move']!.fire('change');
    await at.play(.1);
  }
  Object.assign(ids['who']!, { value: 'blades' });
  await ids['who']!.fire('change');
  assert.ok(ids['move']!.children.some(option => option.textContent === 'Spin parry') && ids['move']!.children.some(option => option.textContent === 'Leap'));
  await at.play(.1);
  await ids['closer']!.fire('click');
  assert.equal(ids['viewer']!.hidden, true);
  await at.play(.1);
  await ids['closer']!.fire('click');
  assert.equal(ids['viewer']!.hidden, false);
});

test('GIVEN a live picture WHEN it casts a shadow and leaves an afterimage THEN both are of that very moment', async () => {
  const at = await begin({ gl: chip().gl }), { HadesDraw: { state } } = at.scope;
  let shot: any;
  await at.play(25, () => { shot ??= state.ghosts.flatMap((ghost: any) => ghost.shots)[0]; });
  assert.ok(shot, 'somebody dashed');
  assert.ok(!shot.sprite.live && shot.sprite.image !== at.show.cast[0].picture(0, 'idle', 0, 0).image);
  // The shadow's small canvas is wiped and painted again, not made anew.
  const made = () => new Set(at.trace.log!.map(line => line.split(/[.=]/)[0])).size;
  at.trace.log = [];
  await at.play(1);
  const few = made();
  await at.play(1);
  assert.ok(made() - few < 6, `${made() - few} new canvases in a second`);
});
