// Fire, heat and blood in the showcase's arena.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { renderPage, seeded } from './render-harness.ts';
import { open } from './showcase-harness.ts';

/** A canvas context that writes down each call with the brush it was made with. */
interface Mark { name: string; args: any[]; alpha: number; fill: string; light: string }
function brush() {
  const marks: Mark[] = [], state: Record<string, any> = { globalAlpha: 1, globalCompositeOperation: 'source-over' };
  const ctx = new Proxy(state, {
    get: (target, name: string) => name in target ? target[name] : (...args: any[]) => {
      marks.push({ name, args, alpha: target['globalAlpha'], fill: target['fillStyle'], light: target['globalCompositeOperation'] });
      return { addColorStop() {} };
    }
  });
  return { ctx: ctx as any, marks, named: (name: string) => marks.filter(mark => mark.name === name) };
}

function load(part: 'fire' | 'blood') {
  const painted: Mark[][] = [];
  const scope: any = createContext({
    Math: Object.assign(Object.create(Math), { random: seeded(4) }),
    document: { createElement: () => { const { ctx, marks } = brush(); painted.push(marks); return { getContext: () => ctx }; } }
  });
  scope.window = scope;
  const file = new URL(`../public/engine/showcase-${part}.js`, import.meta.url);
  runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  return { scope, painted };
}

// A lake of nine by nine on the left, and a strip one wide where nothing may burn.
const lake = Array.from({ length: 81 }, (_, i) => [-15 + i % 9, -4 + Math.floor(i / 9)]);
function hearth({ small = false, lava = [...lake, [5, 0], [5, 1], [5, 2]], cracks = [[8, 2]], grates = [[0, 3]], scale = 40 } = {}) {
  const { scope } = load('fire'), fire = scope.HadesShowcaseFire.kindle({ grates, cracks, lava, small });
  const view = { x: 20 * scale, y: 10 * scale, scale, width: 40 * scale, height: 20 * scale, clock: 3 };
  const mood = { heat: 0, flares: new Float32Array(6) };
  fire.step(view, mood);
  const seen = (paint: (ctx: any) => void) => {
    const { ctx, marks } = brush();
    paint(ctx);
    assert.deepEqual([ctx.globalAlpha, ctx.globalCompositeOperation], [1, 'source-over'], 'the next one finds the brush as it was');
    return marks;
  };
  return {
    fire, view, mood, back: () => seen(ctx => fire.back(ctx)), front: () => seen(ctx => fire.front(ctx)), bowl: (clock: number) => seen(ctx => fire.bowl(ctx, 2, 3, 1, clock, 1)),
    pass(seconds: number, each: () => void = () => {}) { for (let i = 0; i < seconds * 60; i++) { view.clock += 1 / 60; fire.step(view, mood); each(); } }
  };
}
// Where a flame stands: each of its four colors begins with the outer tongue on the left.
const feet = (marks: Mark[]) => marks.filter(({ name, fill }, i) => name === 'moveTo' && fill === '#dd430e' && marks[i - 1]!.name === 'beginPath').map(({ args }) => args);

test('GIVEN a bowl WHEN its fire burns THEN it stands on the coals, dances with the clock and stands still when that does', () => {
  const at = hearth(), one = at.bowl(1);
  assert.deepEqual(at.bowl(1), one);
  assert.notDeepEqual(at.bowl(1.05), one);
  const tips = (clock: number) => at.bowl(clock).filter(({ name }) => name === 'bezierCurveTo').map(({ args }) => args[5]);
  for (const clock of [0, .4, 1.3, 7]) assert.ok(Math.min(...tips(clock)) < 2.2 && Math.min(...tips(clock)) > 1 && Math.max(...tips(clock)) <= 3);
  assert.equal(new Set(one.filter(({ name }) => name === 'fill').map(({ fill }) => fill)).size, 4);
});

test('GIVEN a computer or a phone WHEN the lava burns for a while THEN flames stand on open lava and in cracks only, and bubbles burst', () => {
  for (const [small, most] of [[false, 14], [true, 6]] as const) {
    const at = hearth({ small }), places: number[][] = [];
    let bursts = 0, domes = 0, highest = 0;
    at.pass(12, () => {
      const marks = at.back(), now = feet(marks);
      highest = Math.max(highest, now.length);
      places.push(...now);
      bursts += marks.filter(({ fill, name }) => name === 'fill' && fill === '#ff8a2a').length;
      domes += marks.filter(({ fill, name }) => name === 'fill' && fill === '#8f2508').length;
    });
    assert.ok(highest <= most && highest > most / 2, `${highest} flames`);
    const inCrack = ([x, y]: number[]) => Math.abs(x! - 8) < .5 && Math.abs(y! - 2) < .1;
    const onLake = ([x, y]: number[]) => x! > -14.9 && x! < -7 && y! > -3.5 && y! < 3.5;
    assert.ok(places.some(inCrack) && places.some(onLake) && places.every(place => inCrack(place) || onLake(place)));
    assert.ok(bursts > 20 && domes > bursts);
  }
});

test('GIVEN a surge or a flaring crack WHEN the ground is drawn THEN the air glows more and a jet of fire stands there', () => {
  const at = hearth({ lava: [] }), glow = () => at.back().filter(({ name, args, light }) => name === 'drawImage' && light === 'lighter' && args[4] > args[3] * 1.5).reduce((sum, { alpha }) => sum + alpha, 0);
  at.pass(1);
  const calm = glow(), before = feet(at.back()).length;
  at.mood.heat = 1;
  at.mood.flares.set([0, 3, 1]);
  at.fire.step(at.view, at.mood);
  assert.ok(glow() > calm * 1.2);
  assert.equal(feet(at.back()).length, before + 1);
});

test('GIVEN ash WHEN it falls THEN it is at least a pixel, comes down and tumbles', () => {
  const at = hearth({ scale: 12 }), flakes = () => at.front().filter(({ name }) => name === 'ellipse').map(({ args }) => args);
  at.pass(1);
  const before = flakes();
  at.pass(1 / 60);
  const after = flakes();
  assert.equal(before.length, 26);
  assert.ok(before.every(([, , r]) => r * 12 >= 1) && after.filter(([, y], i) => y > before[i]![1]).length > 24);
  at.pass(9);
  assert.equal(flakes().length, 26);
});

test('GIVEN a slow phone, an arena without fire or lava out of sight WHEN it is drawn THEN there is nothing but the bowls', () => {
  const at = hearth();
  const all = [at.back().length, at.front().length];
  at.fire.airy = .5;
  at.pass(.1);
  const half = [at.back().length, at.front().length];
  assert.ok(half.every((count, i) => count > 0 && count < all[i]! * .8), `${half} of ${all}`);
  at.fire.airy = 0;
  at.pass(.1);
  assert.deepEqual([at.back(), at.front()], [[], []]);
  assert.ok(at.bowl(1).length > 20);
  const cold = hearth({ lava: [], cracks: [[900, 900]], grates: [] });
  cold.pass(2);
  assert.deepEqual(cold.back(), []);
  const bare = hearth({ lava: [], cracks: [], grates: [] });
  bare.pass(1);
  assert.deepEqual(bare.back(), []);
});

interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; age: number; life: number; strand?: boolean; mist?: boolean; wet?: boolean; ahead?: Drop | null; stain: boolean }
const wound = { dirX: 1, dirY: 0, speed: 5, up: 2.5, gravity: 8, size: .075, life: .8 };
function vein() {
  const { scope, painted } = load('blood'), blood = scope.HadesShowcaseBlood.pour();
  const shed = (count: number, options: object = {}) => { const drops: Drop[] = []; blood.shed(drops, 0, 0, 1, count, { ...wound, ...options }); return drops; };
  const fly = (drops: object[]) => { const { ctx, marks, named } = brush(); blood.fly(ctx, drops, (x: number) => x * 50, (y: number, z = 0) => (y - z) * 50, 50); return { marks, named, ctx }; };
  return { blood, painted, shed, fly };
}
// How far to the sides of the blow it goes, on average.
const width = (drops: Drop[]) => drops.reduce((sum, { vx, vy }) => sum + Math.abs(Math.atan2(vy, vx)), 0) / drops.length;

test('GIVEN a thrust, a cut and a crushing blow WHEN they draw blood THEN it goes with the blow, from a narrow jet to a wide burst', () => {
  const { shed } = vein(), [point, cut, blunt, plain] = ['point', 'cut', 'blunt', undefined].map(kind => shed(30, { kind }));
  assert.ok(width(point!) < width(cut!) * .75 && width(cut!) < width(blunt!) * .9);
  assert.ok(Math.abs(width(plain!) - width(cut!)) < .2, 'a death has no kind');
  assert.ok(point!.filter(({ vx }) => vx > 0).length > point!.length * .95);
  const speed = (drops: Drop[]) => Math.max(...drops.map(({ vx, vy }) => Math.hypot(vx, vy)));
  assert.ok(speed(point!) > speed(blunt!));
  assert.ok(cut!.every(({ stain }) => stain) && cut!.some(({ mist }) => mist));
});

test('GIVEN a heavy blow and a drip WHEN they draw blood THEN one throws strands of drops that hang together and the other only drops', () => {
  const { shed } = vein(), heavy = shed(40), drip = shed(5, { dirX: 0, dirY: 0 });
  assert.equal(heavy.filter(({ wet }) => wet).length, 4);
  assert.equal(heavy.filter(({ ahead }) => ahead).length, 4 * 6);
  assert.ok(heavy.filter(({ ahead }) => ahead).every(({ size, ahead }) => size < ahead!.size));
  assert.ok(drip.length === 3 && drip.every(({ strand, mist }) => !strand && !mist));
  assert.equal(shed(8).filter(({ wet }) => wet).length, 1, 'a single strand flies straight');
});

test('GIVEN a strand in the air WHEN its drops part, land or are gone THEN it gets thinner and tears', () => {
  const { fly } = vein(), drop = (x: number, more: object = {}) => ({ x, y: 0, z: 1, vx: 4, vy: 0, vz: 0, size: .08, age: .1, life: 1, stain: true, strand: true, ...more });
  const links = (apart: number, more: object = {}) => { const ahead = drop(apart, more); return fly([drop(0, { ahead }), ahead]).named('lineTo').filter((_, i) => i < 3).map(({ args }) => args); };
  const near = links(.1), far = links(.4);
  assert.ok(near.length === 3 && far.length === 3 && Math.abs(near[0]![1] + 50) > Math.abs(far[0]![1] + 50));
  assert.deepEqual([links(1).length, links(0).length, links(.1, { age: 2 }).length], [0, 0, 0]);
  // One line of ink round all of it, then the color, then the light on its head.
  const { marks } = fly([drop(0, { wet: true }), drop(.2, { strand: false, size: .01 })]);
  assert.deepEqual(marks.filter(({ name }) => ['stroke', 'fill'].includes(name)).map(({ name }) => name), ['stroke', 'fill', 'fill']);
  assert.deepEqual(fly([{ x: 0, stain: false }]).marks, []);
  const mist = fly([drop(0, { mist: true })]);
  assert.ok(mist.named('drawImage').length === 1 && mist.ctx.globalAlpha === 1);
});

test('GIVEN blood on the floor WHEN it is painted THEN drops stretch where they went and a pool grows fast, then slowly, and keeps its shape', () => {
  const { blood, painted } = vein(), at = (paint: (ctx: any) => void) => { const { ctx, named } = brush(); paint(ctx); return named('drawImage').map(({ args }) => args.slice(-4)); };
  const [[, , round, high]] = at(ctx => blood.drop(ctx, .1, .75, 1)) as [number[]], [[, , long, thin]] = at(ctx => blood.drop(ctx, .1, .75, 3)) as [number[]];
  assert.ok(round === high && long! > round! * 1.2 && thin! < high! * .8);
  const pool: any = { x: 1, y: 2, r: .1, to: 1 }, wide = (r: number) => { pool.r = r; return at(ctx => blood.lie(ctx, [pool], (x: number) => x, (y: number) => y, 1, .64))[0]![2]!; };
  const [a, b, c] = [wide(.1), wide(.5), wide(1)], { look } = pool;
  assert.ok(b - a > c - b && c > b && wide(5) === c && pool.look === look);
  assert.equal(blood.reach(), 1.2);
  assert.ok(blood.splats.length === 5 && painted.length === 10);
});

test('GIVEN a stage with blood of its own WHEN blows land THEN the engine asks it for the looks, and any other arena keeps its own', () => {
  for (const own of [true, false]) {
    const page = renderPage(), { HadesDraw: D } = page.scope, asked: string[] = [];
    const blood = Object.fromEntries(['shed', 'drop', 'lie', 'fly'].map(name => [name, () => { asked.push(name); }]));
    D.state.decalCtx = (page.canvas as any).getContext();
    D.state.stage = own ? { blood: { ...blood, splats: [page.canvas], reach: () => 1 } } : { pieces: [] };
    D.spray(0, 0, 1, 9, D.bloods, { dirX: 1, stain: true });
    D.stain(0, 0, .1);
    D.stain(3, 3, .5, .16);
    assert.ok(D.spilled.has('6,6'), 'a pool wets the floor');
    D.drawParticles(true);
    D.drawParticles(false);
    assert.deepEqual(asked, own ? ['shed', 'drop', 'lie', 'fly'] : []);
    assert.equal(D.state.particles.length, own ? 0 : 9);
  }
});

test('GIVEN the showcase WHEN somebody dies on their back or on their knees THEN the pool opens under the body', async () => {
  const at = await open({ search: '?bout=sword-blades' }), { show } = at as any, { blood } = show.arena.stage;
  const { state } = at.scope.HadesDraw;
  for (let i = 0; i < 90 && show.duel.winner === null; i++) {
    for (const f of show.duel.fighters) if (f.index === 1) f.hp = Math.min(f.hp, 9);
    await at.play(.5);
  }
  await at.play(2.5);
  const fallen = show.duel.fighters.findIndex((f: any) => f.dead), knees = show.showing(fallen) === 'dead:knees';
  assert.equal(blood.reach(fallen), knees ? -.8 : 1.6);
  assert.equal(blood.reach(1 - fallen), 1.6);
  assert.equal(state.pools.length, 1);
  // The blow still slides the body along a little.
  const { x, y } = show.duel.fighters[fallen], way = at.scope.HadesDraw.fallen.get(fallen), [pool] = state.pools;
  assert.equal((pool.x - x) * way.x + (pool.y - y) * way.y < 0, knees);
});
