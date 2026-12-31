import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { bout, scope, sculpted } from './showcase-fight.ts';
import { browser, chip, fetchedAll } from './showcase-harness.ts';

test('GIVEN the goblin and lesser demon WHEN they are chosen together THEN each has its own mesh and both use one skeleton rig', async () => {
  const page = browser({ choose: true, gl: chip().gl });
  page.run('showcase');
  const cards = page.ids['pool']!.children;
  cards[1]!.click();
  cards[2]!.click();
  page.ids['fight']!.click();
  const show = page.scope.HadesShowcase;
  await show.ready;
  await fetchedAll({ show });
  const [goblin, lesser] = show.cast.map((man: { model: object }) => man.model);
  const skeleton = await page.scope.HadesLiveModel.load('skeleton');
  assert.equal(show.hall.solid, true);
  assert.deepEqual([page.ids['red']!, page.ids['blue']!].map(team => team.children[0]!.children[0]!.dataset.skin), ['goblin', 'lesser']);
  assert.equal(page.fetched.filter(file => file === 'models/skeleton.bin').length, 1);
  assert.notDeepEqual(goblin.mesh, lesser.mesh);
  for (const skin of [goblin, lesser]) {
    assert.equal(skin.motion, skeleton.motion);
    assert.equal(skin.clips, skeleton.clips);
    assert.equal(skin.bytes, skin.vertices * 28 + skin.triangles * 6);
    assert.ok(skin.faces.every((index: number) => index < skin.vertices));
    assert.ok(skin.spheres[10][3] > 0 && skin.spheres[26][3] > 0);
    for (const clip of ['slash', 'stab', 'rising', 'chop', 'kick', 'brace:high', 'brace:deflect']) {
      const pose = (model: typeof skeleton) => model.pose(clip, .36, new Float32Array(model.size));
      assert.deepEqual(pose(skin), pose(skeleton));
    }
  }
});

test('GIVEN each warrior against Varro WHEN the seed is the same THEN blows and blocks match and only the skeleton scatters', async () => {
  async function fight(name: string) {
    const { duel, frame, men, cast, wits } = await bout(`${name}-sword`, 11);
    const events: string[] = [];
    while (duel.winner === null && duel.time < 40) {
      frame((event: { type: string; who: number; damage?: number }) => {
        if (['hit', 'block', 'death'].includes(event.type)) events.push(`${duel.time} ${event.type} ${event.who} ${event.damage}`);
      });
    }
    assert.equal(duel.winner, 1);
    assert.ok(events.some(e => e.includes('block 0')));
    assert.equal(men[0].bloodless, name === 'skeleton');
    for (let i = 0; i < 100; i++) frame();
    const { model, drawn, shown } = cast[0]!;
    const last = shown.at(-1)!;
    const whole = model.pose(last.name, last.at, new Float32Array(model.size));
    const matrices: Float32Array = drawn.matrices;
    assert.equal(matrices.every((value, i) => value === whole[i]), name !== 'skeleton');
    return { events, moves: [...wits.past[0]] };
  }
  const original = await fight('skeleton');
  assert.deepEqual(await fight('goblin'), original);
  assert.deepEqual(await fight('lesser'), original);
});

test('GIVEN the skeleton in guard and mid-swing WHEN the shoulders turn THEN both collarbones meet the arm joints', async () => {
  const { model } = await sculpted('skeleton');
  const { carried } = scope.HadesLiveModel;
  const bytes = new DataView(model.mesh.buffer, model.mesh.byteOffset);
  for (const collar of [11, 18]) {
    const points: number[][] = [];
    for (let i = 0; i < model.vertices; i++) {
      const start = i * 28;
      if (bytes.getUint8(start + 20) === collar) {
        points.push([0, 2, 4].map(axis => bytes.getInt16(start + axis, true) * model.spread / 32767));
      }
    }
    const arm = collar + 1, pivot = model.limbs.spotOf(arm);
    for (const [clip, time] of [['idle', 0], ['slash', model.clips.slash.contact], ['brace:high', .5]] as const) {
      const pose = model.pose(clip, time, new Float32Array(model.size));
      const shoulder = carried(pose, arm, pivot);
      assert.ok(points.some(point => {
        const end = carried(pose, collar, point);
        return Math.hypot(end[0] - shoulder[0], end[1] - shoulder[1], end[2] - shoulder[2]) < .05;
      }), `${clip} shoulder ${arm}`);
    }
  }
});

test('GIVEN the weakest fighter WHEN chosen with Varro THEN the skeleton takes its place in 3D with a slower sword and less health', async () => {
  const page = browser({ choose: true, gl: chip().gl });
  page.run('showcase');
  const cards = page.ids['pool']!.children;
  cards[0]!.click();
  cards[4]!.click();
  assert.equal(page.ids['red']!.children[0]!.children[0]!.dataset.skin, 'skeleton');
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
  const fly = (kind: string, heavy: boolean, hammer = false) => {
    const scatter = scope.HadesLiveSkeleton.scatter(model);
    const hit = { x: 1, y: 0, force: heavy ? 1 : .3, heavy, kind, hammer, arena: { a: 10.2, b: 6.9, obstacles: [] }, at: 1, age: .2 };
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
  const hammer = fly('blunt', true, true);
  assert.ok(hammer.place(10)[0]! > crush.place(10)[0]! * 1.5);
});

test('GIVEN a hammer blow before the first frame WHEN the skeleton is drawn THEN the ribs stay attached and only dry chips fly', async () => {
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
  assert.ok(high > 1 && rib() > 1);
});

test('GIVEN the same model in a rematch WHEN it takes a fresh hit THEN its ribs start attached again', async () => {
  const { model, drawn, picture } = await sculpted('skeleton');
  const rib = () => scope.HadesLiveModel.carried(drawn.matrices, 27, model.spheres[27])[2];
  const hit = { x: 1, y: 0, force: .4, heavy: false, kind: 'cut', arena: { a: 10.2, b: 6.9, obstacles: [] }, at: 1, age: 2 };
  picture(0, 'dead', 0, 2, { breakage: hit });
  assert.ok(rib() < .5);
  picture(0, 'idle', 0, 0, {});
  picture(0, 'hurt:turn', 0, 0, {});
  assert.ok(rib() > 1);
});

test('GIVEN Brutus against the skeleton WHEN the hammer lands THEN the ribs stay attached until death and the pieces scatter across the pit', async () => {
  const fight = await bout('skeleton-hammer', 12);
  const { model, drawn } = fight.cast[0]!;
  const position = (bone: number) => {
    const [x, y, z] = scope.HadesLiveModel.carried(drawn.matrices, bone, model.spheres[bone]);
    const c = Math.cos(drawn.angle), s = Math.sin(drawn.angle);
    return [drawn.x + x * c + y * s, drawn.y + x * s - y * c, z];
  };
  let hits = 0;
  while (fight.duel.winner === null && fight.duel.time < 20) {
    fight.frame((e: { type: string; who: number }) => {
      if (e.type === 'hit' && e.who === 0) hits++;
    });
    if (fight.men[0].dead) break;
    for (let bone = 27; bone <= 32; bone++) {
      const spine = 5 + Math.floor((bone - 27) / 2);
      const rib: Float32Array = drawn.matrices.subarray(bone * 12, bone * 12 + 12);
      const back: Float32Array = drawn.matrices.subarray(spine * 12, spine * 12 + 12);
      // The shield can bend the trunk slightly differently at each height.
      assert.ok(rib.every((value, i) => Math.abs(value - back[i]!) < .06));
    }
  }
  assert.ok(hits > 1);
  assert.equal(fight.duel.winner, 1);
  assert.equal(fight.men[1].action.blow, 'side');
  const impact = position(6), death = fight.duel.time;
  while (fight.duel.time < death + 1.8) fight.frame();
  const pieces = model.spheres.flatMap((sphere: number[], bone: number) => sphere[3] ? [position(bone)] : []);
  const distances = pieces.map(([x, y]: number[]) => Math.hypot(x! - impact[0]!, y! - impact[1]!));
  assert.ok(distances.filter((d: number) => d > 5).length > pieces.length / 2);
  assert.ok(pieces.every(([x, y, z]: number[]) => Math.hypot(x! / fight.duel.arena.a, y! / fight.duel.arena.b) <= 1 && z! < 1));
  const settled = [position(10), position(27), position(25), position(26)];
  for (let i = 0; i < 30; i++) fight.frame();
  for (const [i, bone] of [10, 27, 25, 26].entries()) {
    assert.ok(Math.hypot(...position(bone).map((value, j) => value - settled[i]![j]!)) < .001);
  }
});

test('GIVEN a skeleton falling in the showcase WHEN the camera closes in THEN it follows the scattered bones on a phone and desktop', async () => {
  const { duel } = await bout('skeleton-hammer', 11);
  const { HadesDraw: D, HadesRender: Render } = browser().scope;
  duel.winner = 1;
  const [victim, by] = duel.fighters;
  Object.assign(victim, { x: 0, y: 0, dead: true });
  Object.assign(by, { x: 2, y: 0 });
  Render.onEvent({ type: 'death', who: 0, by: 1, dirX: -1, dirY: 0, heavy: true }, duel);
  for (const [width, height] of [[390, 480], [1280, 640]]) {
    Object.assign(D.state, { width, height, unit: width! / 23.6 });
    Object.assign(D.camera, { x: 0, y: 0, zoom: 1 });
    D.aimCamera(duel, 1);
    assert.ok(D.camera.x < -1);
    assert.ok(D.camera.zoom < (width! < height! ? 2.2 : 1.3));
  }
});
