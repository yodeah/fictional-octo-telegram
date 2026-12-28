// Sparks, dust and the light of a clash in the showcase's arena.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { renderPage, seeded } from './render-harness.ts';

interface Mark { name: string; args: any[]; alpha: number; fill: string; light: string }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; look: 'spark' | 'dust' | 'chip'; low?: boolean }

/** A canvas context that writes down each call with the brush it was made with. */
function brush() {
  const marks: Mark[] = [], state: Record<string, any> = { globalAlpha: 1, globalCompositeOperation: 'source-over' };
  const ctx = new Proxy(state, {
    get: (target, name: string) => name in target ? target[name] : (...args: any[]) => {
      marks.push({ name, args, alpha: target['globalAlpha'], fill: target['fillStyle'], light: target['globalCompositeOperation'] });
      return { addColorStop() {} };
    }
  });
  return { ctx: ctx as any, marks };
}

function forge(options?: object) {
  const particles: Bit[] = [], scope: any = createContext({
    Math: Object.assign(Object.create(Math), { random: seeded(9) }),
    document: { createElement: () => ({ getContext: () => brush().ctx }) }, HadesDraw: { state: { particles } }
  });
  scope.window = scope;
  for (const part of ['bats', 'magic', 'sparks']) {
    const file = new URL(`../public/engine/showcase-${part}.js`, import.meta.url);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  }
  const sparks = scope.HadesShowcaseSparks.strike(options);
  const man = (index: number, more: object = {}) => ({ index, x: index * 2, y: 0, vx: 0, vy: 0, stride: 0, gait: 0, weapon: 'gladius', ...more });
  const duel = { fighters: [man(0), man(1, { weapon: 'dual' })] as any[], projectiles: [] as any[] };
  return {
    sparks, particles, duel,
    count: (look: string) => particles.filter(one => one.look === look).length,
    hear: (e: object, impact?: object, parted?: object) => sparks.hear(e, duel, impact, parted),
    drawn(low: boolean) {
      const { ctx, marks } = brush();
      sparks.draw(ctx, particles, low, (x: number) => x * 50, (y: number, z = 0) => (y * .64 - z * .8) * 50, 50);
      assert.deepEqual([ctx.globalAlpha, ctx.globalCompositeOperation], [1, 'source-over'], 'the next one finds the brush as it was');
      return marks;
    }
  };
}
const bright = (marks: Mark[]) => marks.filter(({ name, light }) => name === 'drawImage' && light === 'lighter');

test('GIVEN a blow on a shield or a blade WHEN it is stopped THEN a flash lights whoever is near and dies down at once', () => {
  for (const e of [{ type: 'block', x: 0, y: 1 }, { type: 'block', x: 0, y: 1, perfect: true }, { type: 'parry', x: 0, y: 1 }]) {
    const at = forge();
    assert.deepEqual([...at.sparks.lamp({ x: 0, y: 0 })], [0, 0, 0, 0]);
    at.hear({ who: 0, ...e });
    const [right, away, up, power] = at.sparks.lamp({ x: 0, y: 0 });
    assert.ok(right === 0 && away === -1 && up > 1 && power > 1);
    assert.equal(at.sparks.lamp({ x: 30, y: 0 })[3], 0, 'far away it is dark');
    assert.deepEqual([bright(at.drawn(true)).length, bright(at.drawn(false)).length], [1, 2], 'its light on the sand, then glow and rays');
    at.sparks.step(at.duel, .2);
    assert.deepEqual([bright(at.drawn(true)).length, bright(at.drawn(false)).length], [1, 0], 'the light lasts longer than the rays');
    const later = at.sparks.lamp({ x: 0, y: 0 })[3];
    assert.ok(later > 0 && later < power);
    at.sparks.step(at.duel, .2);
    assert.deepEqual([at.drawn(true).length, at.sparks.lamp({ x: 0, y: 0 })[3]], [0, 0]);
  }
});

test('GIVEN a blade on a shield WHEN they touch THEN iron throws a bright burst back from that very spot and wood a few splinters, the more the heavier', () => {
  const touched = (iron: boolean, more: object = {}) => {
    const at = forge();
    at.hear({ type: 'block', who: 0, x: 0, y: 0, dirX: 1, dirY: 0 }, undefined, { spot: [2, 1, 2.2], iron, load: .2, perfect: false, ...more });
    const all = at.particles, back = all.filter(({ vx }) => vx < 0).length;
    assert.ok(all.every(({ x, y, z }) => Math.abs(x - 2) < .5 && Math.abs(y - 1) < .5 && Math.abs(z - 2.2) < .5), 'where they touched');
    assert.ok(back > all.length * .6, `${back} of ${all.length} fly back at whoever struck`);
    const marks = at.drawn(false), chips = marks.filter(({ name }) => name === 'fill').length;
    assert.ok(chips >= 4, 'splinters have colors of their own');
    return { sparks: at.count('spark'), chips: at.count('chip'), light: at.sparks.lamp({ x: 2, y: 1 })[3] };
  };
  const iron = touched(true), wood = touched(false);
  assert.ok(iron.sparks > wood.sparks * 2 && iron.chips === 0 && wood.chips > 2 && iron.light > wood.light, JSON.stringify({ iron, wood }));
  assert.ok(touched(true, { load: .9 }).sparks > iron.sparks && touched(true, { perfect: true }).light > iron.light);
});

test('GIVEN what the game sprays WHEN the arena has sparks THEN glowing drops are sparks along the blow and the rest is dust and chips', () => {
  const at = forge(), how = { dirX: 1, dirY: 0, speed: 4, up: 2, size: .06, life: .5 };
  at.sparks.shed(at.particles, 0, 0, 1, 10, { ...how, glowing: true });
  assert.equal(at.particles.length, 24);
  assert.ok(at.particles.every(({ look, x, vx }) => look === 'spark' && vx > 0 && x > 0), 'already on their way');
  at.particles.length = 0;
  at.sparks.shed(at.particles, 0, 0, 0, 10, { ...how, dirX: 0, glowing: true });
  assert.ok(at.particles.some(({ vx }) => vx < 0) && at.particles.some(({ vx }) => vx > 0), 'to all sides without a direction');
  at.particles.length = 0;
  at.sparks.shed(at.particles, 0, 0, 0, 10, { ...how, glowing: false });
  assert.deepEqual([at.count('dust'), at.count('chip')], [5, 3]);
  assert.ok(at.particles.every(({ look, low }) => (look === 'dust') === !!low), 'dust stays under the bodies');
});

test('GIVEN a hammer on the floor WHEN it lands THEN dust runs out all round it, chips fly and the sand is lit', () => {
  const at = forge();
  at.hear({ type: 'swing', who: 0, shape: 'slam', angle: 0, reach: 2 });
  assert.deepEqual(['dust', 'chip', 'spark'].map(at.count), [10, 14, 10]);
  assert.ok(at.particles.every(({ x, y }) => Math.hypot(x - 2, y) < 1.2));
  assert.ok(at.sparks.lamp({ x: 2, y: 0 })[3] > .5);
  at.particles.length = 0;
  at.hear({ type: 'swing', who: 0, shape: 'arc', angle: 0, reach: 2 });
  assert.equal(at.particles.length, 0, 'any other swing meets only air');
});

test('GIVEN a hit WHEN it lands on iron or cloth, light or hard THEN only iron sparks and only a hard one ploughs the sand', () => {
  const seen = (who: number, impact?: object, dir: object = { dirX: 1, dirY: 0 }) => { const at = forge(); at.hear({ type: 'hit', who, ...dir }, impact); return at; };
  const plate = seen(0, { push: .3 });
  assert.ok(plate.count('spark') === plate.particles.length && plate.count('spark') > 8);
  assert.ok(plate.particles.filter(({ vx }) => vx < 0).length > plate.particles.length * .8, 'back at whoever struck');
  assert.ok(plate.sparks.lamp({ x: 0, y: 0 })[3] > .3);
  assert.equal(seen(1, { push: .3 }).particles.length, 0);
  const hard = seen(1, { push: 1.2 });
  assert.ok(hard.count('dust') > 5 && hard.count('chip') === 6 && hard.count('spark') === 0);
  assert.equal(seen(0).count('dust'), 0, 'a hit that has no impact');
  assert.equal(seen(0, { push: 2 }, {}).particles.length, 0, 'burning comes from nowhere');
});

test('GIVEN a death and running feet WHEN time passes THEN dust rises as the body lands and at every step, not while they creep', () => {
  const at = forge(), [runner] = at.duel.fighters;
  at.hear({ type: 'death', who: 1, dirX: 1, dirY: 0 });
  at.hear({ type: 'death', who: 0 });
  at.sparks.step(at.duel, .3);
  assert.equal(at.particles.length, 0);
  at.sparks.step(at.duel, .3);
  assert.deepEqual([at.count('dust'), at.count('chip')], [24, 10]);
  at.particles.length = 0;
  Object.assign(runner, { stride: 1, gait: 1, vx: 4 });
  at.sparks.step(at.duel, .02);
  assert.equal(at.count('dust'), 1);
  at.sparks.step(at.duel, .02);
  Object.assign(runner, { stride: 2, gait: .2 });
  at.sparks.step(at.duel, .02);
  assert.equal(at.particles.length, 1);
});

test('GIVEN a slow machine, a phone or a full air WHEN sparks are asked for THEN there are fewer, but never none', () => {
  const how = { speed: 4, up: 2, size: .06, life: .5, glowing: true };
  const shed = (share: number, count: number, small = false) => { const at = forge({ small }); at.sparks.share = share; at.sparks.shed(at.particles, 0, 0, 1, count, how); return at; };
  assert.deepEqual([shed(1, 20), shed(.5, 20), shed(.3, 20), shed(.3, .5)].map(({ particles }) => particles.length), [48, 24, 14, 1]);
  assert.equal(shed(1, 0).particles.length, 0);
  for (const [small, most] of [[false, 340], [true, 170]] as const) {
    const at = shed(1, 20, small);
    for (let i = 0; i < 40; i++) at.sparks.shed(at.particles, 0, 0, 1, 20, how);
    assert.ok(at.particles.length > most * .8 && at.particles.length < most + 40, `${at.particles.length}`);
  }
});

test('GIVEN sparks, dust and chips WHEN they are drawn THEN dust lies under everyone, sparks cool from white to red and point where they fly', () => {
  const at = forge(), bit = (more: object) => ({ x: 0, y: 0, z: 1, vx: 4, vy: 0, vz: 0, size: .02, age: 0, life: 1, turn: 0, roll: 0, cut: 2, dark: 0, ...more }) as unknown as Bit;
  at.particles.push(bit({ look: 'spark' }), bit({ look: 'spark', age: .95 }), bit({ look: 'dust', low: true, age: .3 }), bit({ look: 'chip' }), bit({ look: undefined }));
  const under = at.drawn(true), over = at.drawn(false);
  assert.deepEqual(under.filter(({ name }) => name === 'drawImage').map(({ args }) => args.slice(1, 3)), [[256, 0]]);
  assert.deepEqual(over.filter(({ name, light }) => name === 'fill' && light === 'lighter').map(({ fill }) => fill), ['#fffbe6', '#e2521a']);
  const tail = over.find(({ name, light }) => name === 'moveTo' && light === 'lighter')!;
  assert.ok(tail.args[0] < 0 && tail.args[1] === -40, 'the tail is behind it');
  // One that hangs in the air still has a shape.
  at.particles.splice(0, 5, bit({ look: 'spark', vx: 0 }));
  assert.ok(at.drawn(false).filter(({ name }) => name === 'lineTo').every(({ args }) => args.every(Number.isFinite)));
});

test('GIVEN a new bout WHEN the arena is cleared THEN no light and no falling body is left of the last one', () => {
  const at = forge();
  at.hear({ type: 'parry', who: 0, x: 0, y: 0 });
  at.hear({ type: 'death', who: 0 });
  at.sparks.clear();
  at.sparks.step(at.duel, 1);
  assert.deepEqual([at.particles.length, at.sparks.lamp({ x: 0, y: 0 })[3]], [0, 0]);
});

test('GIVEN marks and hoops of the game WHEN the arena has sparks THEN those of a clash give way and the cuts stay', () => {
  const { covers } = forge().sparks;
  assert.deepEqual([{ to: 1 }, {}, { kind: 'cross' }, { kind: 'shield' }, { kind: 'cut' }, { kind: 'blunt' }].map(covers), [true, true, true, true, false, false]);
});

test('GIVEN a stage with sparks WHEN the engine sprays and draws THEN it asks the stage, and any other arena keeps its own', () => {
  for (const own of [true, false]) {
    const page = renderPage(), { HadesDraw: D } = page.scope, asked: string[] = [];
    const sparks = { shed: () => { asked.push('shed'); }, draw: (_: object, __: object, low: boolean) => { asked.push(low ? 'under' : 'over'); }, covers: () => { asked.push('covers'); return true; } };
    D.state.stage = own ? { sparks } : null;
    D.spray(0, 0, 1, 9, ['#fff'], { glowing: true });
    assert.equal(D.state.particles.length, own ? 0 : 9);
    D.state.particles.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, age: 0, life: 1, look: 'spark' });
    D.drawParticles(true);
    D.drawParticles(false);
    assert.deepEqual(asked, own ? ['shed', 'under', 'over'] : []);
  }
});
