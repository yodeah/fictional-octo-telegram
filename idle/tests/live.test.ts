// The showcase's fighters in 3D: the shipped models, how they move, and the page that switches between them and the pictures,
// on a graphics chip that draws nothing and writes down what it was asked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, fetchedAll, plain, settle } from './showcase-harness.ts';

type Call = [name: string, ...args: any[]];
const moves = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => { name: string; ahead: boolean; times?: number[]; contact?: number; seconds: number }[] };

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

async function begin({ search = '?bout=sword-blades&view=3d', ...options }: Parameters<typeof browser>[0] = {}) {
  const at = browser({ search, ...options });
  at.run('showcase');
  const show = at.scope.HadesShowcase, solid = at.ids['solid']!;
  await show.ready;
  await fetchedAll({ show });
  return { ...at, show, solid, pressed: () => solid.attributes.get('aria-pressed'), async press() { solid.click(); await until(() => !solid.disabled); await fetchedAll({ show }); } };
}
const until = async (done: () => boolean) => { for (let i = 0; i < 4000 && !done(); i++) await settle(); assert.ok(done()); };

for (const fighter of ['gladius', 'maul', 'flail', 'arbalest', 'axe', 'blades']) test(`GIVEN the shipped model of ${fighter} WHEN it is read THEN it has every move of the pictures and stands where they do`, async () => {
  const { scope } = browser(), model = await scope.HadesLiveModel.load(fighter);
  assert.equal(await scope.HadesLiveModel.load(fighter), model);
  const index = JSON.parse(readFileSync(new URL(`../public/sprites/showcase/${fighter}/index.json`, import.meta.url), 'utf8'));
  // The models go ahead of the pictures: they have moves of their own, and some in another shape.
  const own = moves.of(fighter), ahead = (name: string) => own.find(clip => clip.name === name)!.ahead;
  assert.deepEqual(Object.keys(model.clips).sort(), own.map(clip => clip.name).sort());
  assert.ok(Object.keys(index.marks).every(name => name in model.clips));
  for (const { name, times, contact, seconds } of own) if (times) assert.deepEqual(plain([model.clips[name].times, model.clips[name].contact ?? null, model.clips[name].seconds]), [times, contact ?? null, seconds], `${name} as it is keyed`);
  for (const [name, blow] of Object.entries<any>(index.blows)) if (!ahead(name)) for (const key of ['times', 'contact', 'seconds', 'again', 'impact']) assert.deepEqual(plain(model.clips[name][key] ?? null), blow[key] ?? null, `${name} ${key}`);
  assert.ok(model.bytes < 3e6, `${model.bytes} bytes`);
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
    if (clip.wakes[i].includes(true) || ahead(name)) continue;
    const place = ['stand', 'blows', 'more', 'struck'].map(kind => index.sheets[`0-${kind}`]?.[name]?.[i]).find(Boolean), [left, top, right, bottom] = model.box(matrices, 0);
    // Spheres round the bones reach a little farther than what is drawn, and never less far.
    const [w, h, x, y] = place.map((n: number) => n / 100), over = [-x - left, -y - top, right - (w - x), bottom - (h - y)];
    if (over.some(v => v < -.16 || v > 1.3)) off.push(`${name} ${i}: ${over.map(v => v.toFixed(2))}`);
  }
  assert.deepEqual(off, []);
});

test('GIVEN a moment between two poses WHEN it is looked up THEN loops go round and everything else stays at its end', () => {
  const { between } = browser().scope.HadesLiveModel, blow = { count: 3, loop: false, times: [0, .1, .3] }, loop = { count: 4, loop: true };
  const at = (clip: object, time: number) => plain(between(clip, time)).map((v: number) => Math.round(v * 100) / 100);
  assert.deepEqual(at(blow, .2), [1, 2, .5]);
  assert.deepEqual(at(blow, 9), [2, 2, 0]);
  assert.deepEqual(at(blow, -1), [0, 1, 0]);
  assert.deepEqual(at(loop, .875), [3, 0, .5]);
  assert.deepEqual(at(loop, -.25), [3, 0, 0]);
});

test('GIVEN a slash WHEN the blade is fast THEN it leaves a smear that begins at its point, and none in guard', async () => {
  const { scope } = browser(), model = await scope.HadesLiveModel.load('gladius'), { times, wakes } = model.clips.slash;
  const time = times[wakes.findIndex(([sword]: boolean[]) => sword)], path = model.smear('slash', time, 0, .045, 5);
  assert.equal(path.length, 5);
  const size = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
  for (const [grip, point] of path) assert.ok(Math.abs(size(grip, point) - 1.31) < .08);
  assert.ok(size(path[0][1], path[4][1]) > .3);
  // It begins at the blade itself and goes round without a corner, also where two poses meet.
  const round = model.smear('slash', time, 0, .045, 12).map(([, point]: number[][]) => point), blade = model.pose('slash', time, new Float32Array(model.size)), hand = model.hands[0] * 12;
  for (const [axis, row] of [0, 4, 8].entries()) assert.ok(Math.abs(round[0][axis] - (blade[hand + row + 2]! * model.edges[0][1][2] + blade[hand + row]! * model.edges[0][1][0] + blade[hand + row + 1]! * model.edges[0][1][1] + blade[hand + row + 3]!)) < 1e-4);
  for (const fighter of ['gladius', 'axe', 'blades', 'flail']) {
    const one = await scope.HadesLiveModel.load(fighter);
    for (const [name, clip] of Object.entries<any>(one.clips)) for (const [i, swung] of (clip.times ? clip.wakes : []).entries()) for (const side of [0, 1]) {
      if (!swung[side] || !one.edges[side]) continue;
      const way: number[][] = one.smear(name, clip.times[i], side, .045, 12).map(([, point]: number[][]) => point), legs = way.slice(1).map((to, n) => to.map((v, axis) => v - way[n]![axis]!));
      for (const [n, leg] of legs.slice(1).entries()) {
        const last = legs[n]!, long = Math.hypot(...leg) * Math.hypot(...last);
        assert.ok(long < 4e-4 || leg.reduce((sum, v, axis) => sum + v * last[axis]!, 0) / long > .6, `${fighter} ${name} ${i}: a corner`);
      }
    }
  }
  assert.equal(model.smear('idle', 0, 0, .045, 5), undefined);
  // His left hand holds a shield.
  assert.equal(model.smear('slash', time, 1, .045, 5), undefined);
  const mark = plain(model.markAt('slash', times[3])).map((v: number) => v.toFixed(2));
  assert.deepEqual(mark, model.clips.slash.marks[3].map((v: number) => v.toFixed(2)));
});

test('GIVEN a model that cannot be fetched WHEN it is asked for again THEN it is fetched again', async () => {
  const { scope, on } = browser({ broken: 'blades.bin' });
  await assert.rejects(scope.HadesLiveModel.load('blades'), /could not be loaded/);
  on.broken = '';
  assert.equal((await scope.HadesLiveModel.load('blades')).poses, 320);
});

test('GIVEN a fighter in guard WHEN he is struck and turns THEN he passes over into it instead of jumping', async () => {
  const { scope } = browser(), model = await scope.HadesLiveModel.load('gladius'), seen: { matrices: number[]; angle: number; lamp: number[] | undefined }[] = [];
  let now = 0, blind = false;
  scope.performance.now = () => now;
  const paint = { canvas: { height: 900 }, draw: (_: object, matrices: Float32Array, { angle, lamp }: any) => {
    seen.push({ matrices: [...matrices], angle, lamp });
    return blind ? undefined : { x: -1, y: -2, w: 3, h: 4, wide: 300, high: 400 };
  } };
  const man = scope.HadesLiveCast.sculpt(model, paint, { blue: false, density: () => 100, shadows: () => true, finer: () => 1.5 });
  const picture = man.picture(0, 'idle', 0, 0);
  assert.equal(man.picture(0, 'idle', 0, 0), picture);
  assert.equal(seen.length, 1, 'body and shadow are one drawing');
  // His canvas is a little larger than he is, and just as fine.
  assert.deepEqual([picture.image.width, picture.image.height, picture.w.toFixed(2), picture.h.toFixed(2)], [384, 512, '3.84', '5.12']);
  const far = (a: number[], b: ArrayLike<number>) => Math.max(...a.map((v, i) => Math.abs(v - b[i]!))), goal = model.pose('hurt:turn', .1, new Float32Array(model.size));
  now = 16;
  man.picture(4, 'hurt:turn', 0, .1);
  now = 32;
  man.picture(4, 'hurt:turn', 0, .1);
  now = 100;
  man.light([1, 0, 1, .5]);
  man.picture(4, 'hurt:turn', 0, .1);
  const [guard, first, second, third] = seen;
  assert.ok(far(first!.matrices, guard!.matrices) < .001 && far(second!.matrices, goal) > .01 && far(third!.matrices, goal) < .001);
  assert.ok(first!.angle > 0 && second!.angle > first!.angle && third!.angle < Math.PI / 2);
  assert.deepEqual([first!.lamp, third!.lamp], [undefined, [1, 0, 1, .5]], 'a flash lights him');
  const still = picture.still();
  assert.ok(still.image !== picture.image && still.image.width === 384 && still.w === picture.w);
  // A chip that has lost everything leaves the last picture.
  blind = true;
  now = 2000;
  assert.equal(man.picture(4, 'idle', 0, .2), picture);
  assert.equal(picture.w, still.w);
});

test('GIVEN an address that asks for 3D WHEN the showcase opens THEN they fight as models and no baked picture is fetched', async () => {
  const { gl, calls, count } = chip(), at = await begin({ gl });
  assert.deepEqual([at.show.hall.solid, at.pressed(), at.solid.textContent], [true, 'true', '3D fighters']);
  assert.deepEqual(at.fetched.filter(name => name.endsWith('.pack')), []);
  const names = new Set<string>();
  await at.play(20, () => { for (const i of [0, 1]) names.add(at.show.showing(i)); });
  assert.ok(names.size > 8, [...names].join());
  assert.ok(count('drawElements') > 1000);
  assert.ok(calls.some(([name, mode, first, points]) => name === 'drawArrays' && mode === 'TRIANGLES' && !first && points > 3), 'a smear behind a blade');
  assert.ok(calls.some(([name, place, , , , strength]) => name === 'uniform4f' && place === 'lamp' && strength > .1), 'a clash that lights them');
  // Every number it was sent has a place in a shader.
  assert.deepEqual(calls.filter(([name, place]) => name.startsWith('uniform') && place === undefined), []);
  for (const clips of at.show.cast) {
    assert.ok(clips.turns && clips.has('idle') && !clips.has('fly') && clips.loaded('idle') && clips.here(0, 'idle') && clips.frameOf('idle', 0) === 0);
    clips.expect(0, 'idle');
  }
});

test('GIVEN slower and slower steps WHEN models are drawn THEN they are coarser first and then throw no shadow on themselves', async () => {
  const drawnAt = async (step: number, width = 1200) => {
    const own = chip(), at = await begin({ gl: own.gl, search: `?bout=sword-blades&view=3d&step=${step}`, width }), from = own.count('drawElements'), before = own.count('texSubImage2D');
    await at.play(1);
    const frames = own.calls.filter(([name, place]) => name === 'uniform4f' && place === 'frame').length;
    assert.ok(frames > 0);
    return { drawn: own.count('drawElements') - from, before, wide: Math.max(...at.show.cast.map((clips: any) => clips.picture(0, 'idle', 0, 0).image.width)) };
  };
  const [full, second, third, last, phone] = [await drawnAt(0), await drawnAt(2), await drawnAt(3), await drawnAt(5), await drawnAt(0, 390)];
  assert.equal(full.drawn, second.drawn);
  assert.equal(third.drawn * 2, full.drawn);
  assert.ok(full.wide > second.wide && second.wide === third.wide && third.wide > last.wide, [full, second, third, last].map(({ wide }) => wide).join());
  assert.ok(phone.wide < full.wide);
});

test('GIVEN a bout with pictures WHEN 3D is switched on and off THEN the same bout goes on, the address keeps it and what fails can be tried again', async () => {
  const at = await begin({ gl: chip().gl, search: '?bout=axe-blades' }), { hall, duel } = at.show;
  assert.deepEqual([hall.solid, at.pressed(), at.show.cast[0].turns], [false, 'false', undefined]);
  assert.ok(!at.fetched.some(name => name.startsWith('models/')), 'nobody pays for models he does not look at');
  at.on.broken = 'blades.bin';
  await at.press();
  assert.deepEqual([hall.solid, at.solid.textContent, at.pressed()], [false, 'Retry 3D', 'false']);
  at.on.broken = '';
  at.solid.click();
  assert.deepEqual([at.solid.textContent, at.solid.disabled], ['Loading 3D…', true]);
  await until(() => !at.solid.disabled);
  assert.deepEqual([hall.solid, at.solid.textContent, at.pressed(), at.scope.location.search], [true, '3D fighters', 'true', '?bout=axe-blades&view=3d']);
  await at.play(3);
  assert.ok(at.show.duel === duel && at.show.cast.every((clips: any) => clips.turns && clips.markAt('idle', 0)));
  await at.press();
  assert.deepEqual([hall.solid, at.pressed(), at.scope.location.search], [false, 'false', '?bout=axe-blades']);
  await at.play(1);
  assert.equal(at.show.duel, duel);
  assert.ok(at.bitmaps.made > 20);
});

test('GIVEN a bout in 3D WHEN the pictures are asked for THEN they are fetched only then, and the next bouts keep to them', async () => {
  const at = await begin({ gl: chip().gl }), { hall, duel } = at.show;
  at.on.broken = '.pack';
  await at.press();
  assert.deepEqual([hall.solid, at.solid.textContent], [true, 'Retry 2D']);
  at.on.broken = '';
  await at.press();
  assert.equal(hall.solid, false);
  const [clips] = at.show.cast;
  await clips.ready(0, 'idle');
  assert.ok(!clips.turns && !clips.markAt && clips.loaded('chop') && clips.here(0, 'idle'));
  at.ids['again']!.click();
  await until(() => at.show.duel !== duel);
  await at.play(1);
  assert.equal(hall.solid, false);
});

test('GIVEN an address with nothing but 3D WHEN it is switched off THEN no question mark is left behind', async () => {
  const at = await begin({ gl: chip().gl, search: '?view=3d' });
  assert.equal(at.show.hall.solid, true);
  await at.press();
  assert.equal(at.scope.location.search, '');
});

test('GIVEN fighters on their way WHEN the switch is thrown THEN whoever comes in late is what the others are', async () => {
  const { scope } = browser({ gl: chip().gl }), hall = scope.HadesLiveCast.hall({ small: true }), cast = [{ fighter: 'gladius', team: 'red' }];
  const [first] = await hall.load(cast);
  const flat = first.picture(0, 'idle', 0, 0);
  assert.equal(flat, undefined, 'nothing is unpacked yet');
  const [, [late]] = await Promise.all([hall.show(true), hall.load([{ fighter: 'maul', team: 'blue' }])]);
  assert.ok(hall.solid && first.turns && late.turns);
  assert.ok(late.picture(0, 'idle', 0, 0).image.width > 64, 'drawn without anybody saying how fine');
  // What pictures need is not fetched for models.
  const { held } = hall;
  await hall.arm(cast);
  await hall.rest(cast);
  await hall.sharpen(cast[0]);
  assert.equal(hall.held, held);
  const [solid] = await hall.load([{ fighter: 'flail', team: 'red' }]);
  assert.deepEqual([solid.sharp, solid.used], [false, 0]);
  solid.leave();
  solid.leave();
  await hall.show(false);
  assert.ok(!first.turns && !late.turns && first.frameOf('idle', 0) === 0 && solid.turns === undefined);
  hall.keep([]);
  assert.equal(hall.held, 0);
});

test('GIVEN a browser without WebGL 2 WHEN 3D is asked for THEN they fight as pictures and the button says so', async () => {
  const at = await begin();
  assert.deepEqual([at.show.hall.solid, at.pressed()], [false, 'false']);
  await at.play(1);
  at.solid.click();
  await until(() => at.solid.textContent === 'No 3D here');
  assert.equal(at.solid.disabled, true);
  await at.play(1);
});

test('GIVEN a chip that refuses the shaders or loses its memory WHEN it is asked to draw THEN it says so or stops', async () => {
  assert.throws(() => browser({ gl: chip({ links: false }).gl }).scope.HadesLivePaint.open(), /no such chip/);
  const { gl, count } = chip(), at = browser({ gl }), paint = at.scope.HadesLivePaint.open(), model = await at.scope.HadesLiveModel.load('gladius');
  const matrices = model.pose('idle', 0, new Float32Array(model.size)), how = { angle: 0, density: 100, shadows: false };
  const small = paint.draw(model, matrices, how);
  assert.equal(count('drawElements'), 1);
  assert.ok(small.wide > 150 && paint.canvas.width >= small.wide && paint.canvas.height >= small.high);
  // However near one looks, a picture stays within what every chip can hold.
  const large = paint.draw(model, matrices, { ...how, density: 5000 });
  assert.ok(Math.max(large.wide, large.high) <= 2049);
  let kept = false;
  at.lost['webglcontextlost']!({ preventDefault() { kept = true; } });
  assert.ok(kept && paint.lost);
  assert.equal(paint.draw(model, matrices, how), undefined);
  // It comes back with nothing in it, so all is handed over again.
  const before = count('createProgram');
  at.lost['webglcontextrestored']!({});
  assert.ok(!paint.lost && count('createProgram') === before * 2);
  assert.ok(paint.draw(model, matrices, how).wide > 150);
});

test('GIVEN a live picture WHEN it casts a shadow and leaves an afterimage THEN both are of that very moment', async () => {
  const at = await begin({ gl: chip().gl }), { HadesDraw: { state } } = at.scope;
  let shot: any;
  // Nobody dashes in the showcase, so somebody is made to leave one.
  const [man] = at.show.duel.fighters;
  at.scope.HadesRender.onEvent({ type: 'dash', who: 0, from: { x: man.x, y: man.y }, angle: 0 }, at.show.duel);
  await at.play(1, () => { shot ??= state.ghosts.flatMap((ghost: any) => ghost.shots)[0]; });
  assert.ok(shot, 'he leaves an afterimage');
  assert.ok(!shot.sprite.live && shot.sprite.image !== at.show.cast[0].picture(0, 'idle', 0, 0).image);
  // The shadow's small canvas is wiped and painted again, not made anew.
  const made = () => new Set(at.trace.log!.map(line => line.split(/[.=]/)[0])).size;
  at.trace.log = [];
  await at.play(1);
  const few = made();
  await at.play(1);
  assert.ok(made() - few < 6, `${made() - few} new canvases in a second`);
});
