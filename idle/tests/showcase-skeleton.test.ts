import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { bout, scope, sculpted } from './showcase-fight.ts';
import { browser, chip, fetchedAll } from './showcase-harness.ts';

test('GIVEN the weakest fighter WHEN chosen with Varro THEN the skeleton takes its place in 3D with a slower sword and less health', async () => {
  const page = browser({ choose: true, gl: chip().gl });
  page.run('showcase');
  const cards = page.ids['pool']!.children;
  cards[0]!.click();
  cards[2]!.click();
  assert.equal(page.ids['red']!.children[0]!.children[0]!.dataset.skeleton, 'true');
  page.ids['fight']!.click();
  const show = page.scope.HadesShowcase;
  await show.ready;
  await fetchedAll({ show });
  const [bones, varro] = show.line;
  assert.equal(show.hall.solid, true);
  assert.deepEqual([bones.fighter, bones.shield, bones.hp], ['skeleton', 'round', 100]);
  assert.ok(bones.pace < varro.pace && bones.hp < varro.hp);
  const [slow, fast] = show.cast;
  const clips = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => { name: string; contact?: number }[] };
  for (const clip of clips.of('skeleton')) assert.equal(slow.model.clips[clip.name].contact, clip.contact);
  for (const name of ['slash', 'stab', 'rising', 'chop']) {
    assert.ok(slow.blows[name].contact > fast.blows[name].contact);
    assert.ok(slow.blows[name].seconds > fast.blows[name].seconds);
  }
});

test('GIVEN a skeleton against Varro WHEN their seeded duel ends THEN a sword hit gets through and the skeleton falls without spilling blood', async () => {
  const { duel, step, draw, cast } = await bout('skeleton-sword', 11);
  const { HadesDraw: D, HadesRender: Render } = browser().scope;
  const blood: string[] = [];
  D.state.stage = { blood: { shed() { blood.push('spray'); }, drop() { blood.push('stain'); } } };
  const wounds: number[] = [];
  let struck = false;
  draw();
  while (duel.winner === null && duel.time < 40) {
    step((e: { who: number; type: string; damage: number }) => {
      if (e.type === 'hit' && e.who === 1 && duel.fighters[0].action?.blow !== 'kick') wounds.push(e.damage);
      if (e.who !== 0 || !['hit', 'death'].includes(e.type)) return;
      Render.onEvent(e, duel);
      struck = true;
    });
    if (struck) draw();
    struck = false;
  }
  assert.equal(duel.winner, 1);
  assert.ok(wounds.some(n => n > 0));
  duel.time += 2;
  draw();
  const { model, drawn } = cast[0]!;
  assert.ok(drawn.matrices.every(Number.isFinite));
  assert.ok(scope.HadesLiveModel.carried(drawn.matrices, 10, model.spheres[10])[2] < .6);
  assert.deepEqual(blood, []);
  assert.ok(D.state.particles.every((p: { stain: boolean }) => !p.stain));
  assert.equal(D.fallen.get(0).bleeds, false);
});

test('GIVEN the same skeleton pose WHEN different blows break it apart THEN a thrust scatters narrowly and a heavy crush sends bones higher and farther', async () => {
  const { model } = await sculpted('skeleton');
  const start = model.pose('idle', 0, new Float32Array(model.size));
  const { carried } = scope.HadesLiveModel;
  const fly = (kind: string, heavy: boolean, fatal = true) => {
    const scatter = scope.HadesLiveSkeleton.scatter(model);
    const hit = { x: 1, y: 0, force: heavy ? 1 : .3, heavy, kind, fatal, at: 1, age: .2 };
    const pose = start.slice();
    scatter(pose, start, hit, 0);
    const place = (bone: number) => carried(pose, bone, model.spheres[bone]) as number[];
    const moving = place(27);
    const before = carried(start, 27, model.spheres[27]);
    const displacement = moving.map((n, i) => n - before[i]);
    hit.age = 2;
    scatter(pose, start, hit, 0);
    const landed = pose.slice();
    hit.age = 3;
    scatter(pose, start, hit, 0);
    assert.deepEqual(pose, landed);
    return { displacement, place };
  };
  const thrust = fly('point', false), cut = fly('cut', false), crush = fly('blunt', true);
  assert.ok(Math.abs(thrust.displacement[1]!) < Math.abs(cut.displacement[1]!));
  assert.ok(crush.displacement[2]! > cut.displacement[2]!);
  assert.ok(crush.place(10)[0]! > cut.place(10)[0]!);
  const rattled = fly('cut', false, false);
  assert.deepEqual(rattled.place(10), carried(start, 10, model.spheres[10]));
  assert.ok(rattled.place(27)[2]! < .5);
});

test('GIVEN a hammer blow before the first frame WHEN the skeleton is drawn THEN the broken ribs leave its guard and only dry chips fly', async () => {
  const { duel, cast, stage, men } = await bout('skeleton-hammer', 11);
  const { HadesDraw: D, HadesRender: Render } = browser().scope;
  const [skeleton, hammer] = men;
  hammer.action = { blow: 'slam' };
  const hit = { type: 'hit', who: 0, by: 1, style: 'melee', damage: 41, dirX: -1, dirY: 0, heavy: true };
  stage.hit(hit);
  Render.onEvent(hit, duel);
  assert.equal(D.state.particles.length, 18);
  assert.ok(D.state.particles.every((p: { stain: boolean }) => !p.stain));
  stage.picture(skeleton, 0, 'idle', '', 0);
  const { model, drawn } = cast[0]!;
  const rib = () => scope.HadesLiveModel.carried(drawn.matrices, 28, model.spheres[28])[2];
  const high = rib();
  duel.time += 2;
  stage.picture(skeleton, 0, 'idle', '', 0);
  assert.ok(high > 1 && rib() < .5);
});

test('GIVEN the same model in a rematch WHEN it takes a fresh hit THEN its ribs start attached again', async () => {
  const { model, drawn, picture } = await sculpted('skeleton');
  const rib = () => scope.HadesLiveModel.carried(drawn.matrices, 27, model.spheres[27])[2];
  const hit = { x: 1, y: 0, force: .4, heavy: false, kind: 'cut', fatal: true, at: 1, age: 2 };
  picture(0, 'dead', 0, 2, { breakage: hit });
  assert.ok(rib() < .5);
  picture(0, 'idle', 0, 0, {});
  picture(0, 'hurt:turn', 0, 0, { breakage: { ...hit, fatal: false, age: 0 } });
  assert.ok(rib() > 1);
});

test('GIVEN the first ribs on the sand WHEN the skeleton steps, turns and takes another hit THEN the ribs stay where they landed', async () => {
  const fight = await bout('skeleton-sword', 11);
  const { model, drawn } = fight.cast[0]!;
  let first = 0, hits = 0;
  const advance = (until: number) => {
    while (fight.duel.time < until) fight.frame((e: { type: string; who: number }) => {
      if (e.type === 'hit' && e.who === 0) {
        first ||= fight.duel.time;
        hits++;
      }
    });
  };
  const position = (point: number[]) => {
    const [x, y, z] = scope.HadesLiveModel.carried(drawn.matrices, 27, point);
    const c = Math.cos(drawn.angle), s = Math.sin(drawn.angle);
    return [drawn.x + x * c + y * s, drawn.y + x * s - y * c, z];
  };
  const points = [model.spheres[27], [0, 0, 0]];
  while (!first && fight.duel.time < 8) advance(fight.duel.time + .01);
  assert.equal(hits, 1);
  advance(first + 1);
  const landed = points.map(position), start = { x: drawn.x, y: drawn.y, angle: drawn.angle };
  assert.ok(landed[0]![2]! < .5);
  for (const seconds of [1.5, 2.1, 2.5, 4]) {
    advance(first + seconds);
    for (const [i, point] of points.entries()) {
      const now = position(point);
      assert.ok(Math.hypot(...now.map((value, j) => value - landed[i]![j]!)) < .001, `rib moved at ${seconds}s`);
    }
  }
  assert.ok(hits > 1 && Math.abs(start.angle - drawn.angle) > .05);
  assert.ok(Math.hypot(start.x - drawn.x, start.y - drawn.y) > .25);
});
