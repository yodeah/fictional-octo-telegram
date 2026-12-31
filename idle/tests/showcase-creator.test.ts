import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, chip, plain, settle } from './showcase-harness.ts';

const slots = ['torso', 'arms', 'feet', 'head'];
const sets = ['sword', 'hammer', 'axe', 'blades', 'flail', 'crossbow'];
const key = 'ash.showcase.creator.v1';
type Page = ReturnType<typeof browser>;
type Look = { name: string; weapon: string; rig: string; torso: boolean; arms: boolean; feet: boolean; head: boolean };
type Piece = [string, string, number, number, number];
interface Model {
  pieces: Piece[];
  vertices: number;
  bones: number;
  faces: Uint16Array;
  mesh: Uint8Array;
  motion: Int16Array;
  clips: Record<string, { contact?: number; seconds: number }>;
  size: number;
  pose(name: string, time: number, out: Float32Array): Float32Array;
}

function page(record: string | null = null, options: Parameters<typeof browser>[0] = {}) {
  const gpu = chip(), at = browser({ choose: true, gl: gpu.gl, ...options });
  const kept = new Map<string, string>();
  if (record !== null) kept.set(key, record);
  at.scope.localStorage = { getItem: (id: string) => kept.get(id) ?? null, setItem: (id: string, bytes: string) => kept.set(id, bytes) };
  at.run('showcase');
  const node = (id: string) => at.ids[id]!;
  const click = (id: string) => node(id).click();
  const select = (value: string) => {
    Object.assign(node('weapon-set'), { value });
    node('weapon-set').fire('change');
  };
  const dress = (slot: string, checked: boolean) => {
    node(slot).checked = checked;
    node(slot).fire('change');
  };
  return { ...at, gpu, node, click, select, dress, kept };
}

async function until(done: () => boolean) {
  for (let i = 0; i < 250 && !done(); i++) await settle();
  assert.ok(done());
}

async function ready(at: Page) {
  await until(() => !at.ids['keep-fighter']!.disabled);
}

test('GIVEN an empty slot WHEN a gladiator is created and saved THEN only a named rag-clad fighter is restored', async () => {
  const at = page();
  assert.ok(at.node('custom').hidden);
  at.click('create');
  await ready(at);
  assert.equal(at.node('weapon-set').value, '');
  assert.equal(at.node('weapon-set').children.length, 6);
  assert.ok(at.node('try-move').disabled);
  assert.ok(slots.every(id => !at.node(id).checked));
  Object.assign(at.node('fighter-name'), { value: '  <Aulus>  ' });
  at.click('keep-fighter');
  assert.equal(at.node('custom').children[1]!.textContent, '<Aulus>');
  assert.ok(at.node('custom').disabled);
  assert.equal(at.node('create').textContent, 'Edit fighter');
  assert.ok(at.node('creator').hidden);
  assert.equal(at.kept.size, 1);
  const restored = page(at.kept.get(key)!);
  await until(() => !!restored.node('custom').children[0]!.style.backgroundImage);
  assert.equal(restored.node('custom').children[1]!.textContent, '<Aulus>');
  assert.equal(restored.node('custom').children[2]!.textContent, 'Choose a weapon');
});

test('GIVEN invalid records WHEN the picker opens THEN unknown versions, weapons and clothes cannot enter the arena', async () => {
  for (const bad of ['{', 'null', '{"v":2,"weapon":"sword"}']) assert.ok(page(bad).node('custom').hidden);
  const at = page(JSON.stringify({ v: 1, name: 7, weapon: 'demon', rig: 'knight', head: 'yes', feet: true }));
  at.click('create');
  await ready(at);
  assert.equal(at.node('fighter-name').value, 'Gladiator');
  assert.equal(at.node('weapon-set').value, '');
  assert.equal(at.node('head').checked, false);
  assert.equal(at.node('feet').checked, true);
  assert.ok(at.node('custom').disabled);
  const long = page(JSON.stringify({ v: 1, name: '1234567890123456789', weapon: 'sword', rig: 'demon' }));
  assert.equal(long.node('custom').children[1]!.textContent, '1234567890123456');
  await until(() => long.fetched.includes('models/custom-gladius.bin'));
});

test('GIVEN unavailable storage WHEN a fighter is saved THEN this visit can still use the fighter and reports the failed write', async () => {
  const at = page();
  at.scope.localStorage.setItem = () => { throw Error('full'); };
  at.click('create');
  at.select('axe');
  await ready(at);
  at.click('keep-fighter');
  assert.match(at.node('hint').textContent, /this visit only/);
  assert.ok(!at.node('custom').disabled);
  at.click('custom');
  assert.equal(at.node('red').children[0]!.children[1]!.textContent, 'Gladiator');
  assert.equal(at.kept.size, 0);
});

test('GIVEN an armed saved look WHEN changes are cancelled or reset THEN the draft and the saved fighter stay independent', async () => {
  const at = page(JSON.stringify({ v: 1, name: 'Titus', weapon: 'flail', head: true }));
  at.click('custom');
  at.node('pool').children[3]!.click();
  at.click('create');
  await ready(at);
  at.select('hammer');
  at.dress('head', false);
  at.click('cancel-fighter');
  at.click('create');
  await ready(at);
  assert.equal(at.node('weapon-set').value, 'flail');
  assert.ok(at.node('head').checked);
  at.click('start-over');
  await ready(at);
  assert.equal(at.node('weapon-set').value, '');
  assert.ok(!at.node('head').checked);
  let prevented = false;
  at.node('creator').fire('cancel', { preventDefault() { prevented = true; } } as never);
  assert.ok(prevented);
  assert.equal(at.node('custom').children[1]!.textContent, 'Titus');
  at.click('create');
  at.select('');
  await ready(at);
  at.click('keep-fighter');
  assert.ok(at.node('fight').disabled);
  assert.ok(at.node('custom').disabled);
  assert.equal(at.node('red').children[0]!.children[1]!.textContent, 'Drop here');
});

test('GIVEN a preview WHEN the player turns it by touch, buttons or arrows THEN only the active gesture draws a new view', async () => {
  const at = page(), canvas = at.node('figure');
  at.click('create');
  at.click('turn-left');
  await ready(at);
  const draws = () => at.gpu.count('drawElements');
  const before = draws();
  canvas.fire('pointermove', { clientX: 8 });
  canvas.fire('pointerdown', { clientX: 5 });
  canvas.fire('pointermove', { clientX: 7, pointerId: 2 });
  canvas.fire('keydown', { key: 'Tab' } as never);
  assert.equal(draws(), before);
  canvas.fire('pointermove', { clientX: 42 });
  canvas.fire('pointerup');
  canvas.fire('pointercancel');
  at.click('turn-left');
  at.click('turn-right');
  for (const key of ['ArrowLeft', 'ArrowRight']) canvas.fire('keydown', { key, preventDefault() {} } as never);
  assert.equal(draws(), before + 10);
  at.lost['webglcontextlost']!({ preventDefault() {} });
  at.click('turn-right');
  assert.equal(draws(), before + 10);
  at.lost['webglcontextrestored']!({});
  at.click('turn-left');
  at.dress('feet', true);
  await ready(at);
  assert.equal(at.gpu.count('deleteBuffer'), 2);
  at.click('cancel-fighter');
  assert.equal(at.gpu.count('deleteBuffer'), 4);
});

test('GIVEN a saved custom fighter WHEN dragged between teams THEN the portrait follows and a duplicate on one side is refused', async () => {
  const at = page('{"v":1,"weapon":"sword","name":"Flora"}');
  const card = at.node('custom');
  await until(() => !!card.children[0]!.style.backgroundImage);
  card.fire('pointerdown', { clientX: 400, clientY: 400 });
  card.fire('pointermove', { clientX: 640, clientY: 45 });
  assert.equal(at.node('ghost').dataset.skin, 'custom');
  card.fire('pointerup', { clientX: 640, clientY: 45 });
  assert.equal(at.node('blue').children[0]!.children[1]!.textContent, 'Flora');
  card.fire('click', { detail: 0 });
  card.fire('click', { detail: 0 });
  assert.match(at.node('hint').textContent, /both teams/);
  at.click('fight');
  const show = at.scope.HadesShowcase;
  await show.ready;
  assert.equal(show.line[1].man, 'custom');
  assert.equal(show.cast[0].model.motion, show.cast[1].model.motion);
});

test('GIVEN two rapid weapon changes WHEN an older request finishes last THEN only the latest set can be saved and played', async () => {
  const at = page();
  at.click('create');
  at.select('sword');
  at.select('blades');
  await ready(at);
  assert.equal(at.node('try-move').disabled, false);
  at.click('try-move');
  await at.play(.2);
  at.click('turn-left');
  await at.play(1 / 30);
  at.click('try-move');
  const model: Model = await at.scope.HadesLiveModel.load('blades');
  const clip = Object.values(model.clips).find(spec => spec.contact)!;
  await at.play(Math.ceil(clip.seconds * 30) / 30);
  at.click('keep-fighter');
  assert.equal(at.node('custom').children[2]!.textContent, 'Sword & dagger');
  assert.equal(JSON.parse(at.kept.get(key)!).weapon, 'blades');
});

test('GIVEN a slow saved portrait WHEN a new fighter is saved first THEN the late load cannot replace the new portrait', async () => {
  const at = browser({ choose: true, gl: chip().gl });
  at.scope.localStorage = { getItem: () => '{"v":1,"weapon":"sword"}', setItem() {} };
  const fetch = at.scope.fetch;
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  at.scope.fetch = async (url: URL) => {
    if (url.pathname.endsWith('custom-gladius.bin')) await held;
    return fetch(url);
  };
  at.run('showcase');
  at.ids['create']!.click();
  Object.assign(at.ids['weapon-set']!, { value: 'axe' });
  at.ids['weapon-set']!.fire('change');
  await ready(at);
  at.ids['keep-fighter']!.click();
  const portrait = at.ids['custom']!.children[0]!;
  portrait.style.backgroundImage = 'new portrait';
  release();
  await at.scope.HadesLiveModel.load('custom-gladius');
  await settle();
  assert.equal(portrait.style.backgroundImage, 'new portrait');
});

test('GIVEN missing graphics or models WHEN the creator opens THEN it explains the failure and can retry a different set', async () => {
  for (const gl of [null, chip({ links: false }).gl]) {
    const at = page(null, { gl });
    at.click('create');
    assert.match(at.node('creator-status').textContent, /WebGL 2/);
    assert.ok(at.node('keep-fighter').disabled);
    at.click('cancel-fighter');
  }
  const at = page(null, { broken: 'custom-axe' });
  at.click('create');
  at.select('axe');
  await until(() => at.node('creator-status').textContent.includes('Could not'));
  assert.ok(at.node('keep-fighter').disabled);
  at.select('sword');
  await ready(at);
  at.click('cancel-fighter');
  const restored = page('{"v":1,"weapon":"axe"}', { broken: 'custom-axe' });
  await until(() => restored.node('custom').children[2]!.textContent === 'Edit to reload');
});

test('GIVEN each weapon and empty hands WHEN every clothing combination is assembled THEN only the selected pieces draw on valid bones', async () => {
  const { scope } = browser(), { men } = scope.HadesShowcaseLineup;
  for (const set of ['', ...sets]) {
    const rig = set ? men[set].fighter : '';
    const packed: Model = await scope.HadesLiveModel.load(rig ? 'custom-' + rig : 'custom');
    assert.ok(packed.vertices < 65536);
    assert.ok(packed.faces.every(i => i < packed.vertices));
    for (let v = 0; v < packed.vertices; v++) {
      const row = packed.mesh.subarray(v * 28, (v + 1) * 28);
      assert.ok(row.subarray(20, 24).every(b => b < packed.bones));
      assert.equal(row.subarray(24).reduce((a, b) => a + b), 255);
    }
    const names = packed.pieces.map(p => p[1]);
    assert.ok(names.includes('Body') && names.includes('Rag') && names.includes('Knot'));
    assert.equal(packed.pieces.some(p => p[0] === 'weapon'), !!rig);
    if (set === 'crossbow') for (const part of ['Limbs', 'String', 'Dagger', 'Bolt', 'Quiver']) assert.ok(names.includes(part));
    if (set === 'flail') assert.equal(names.filter(n => n === 'Link').length, 7);
    for (let outfit = 0; outfit < 16; outfit++) {
      const choices = Object.fromEntries(slots.map((id, i) => [id, !!(outfit & (1 << i))]));
      const model: Model = await scope.HadesLiveCreator.outfit({ rig, ...choices });
      const expected = packed.pieces.filter(([id]) => !slots.includes(id) || choices[id]);
      assert.equal(model.faces.length, expected.reduce((sum, p) => sum + p[4] * 3, 0));
      const allowed = new Set<number>();
      for (const [, , first, count] of expected) for (let i = first; i < first + count; i++) allowed.add(i);
      assert.ok(model.faces.every(i => allowed.has(i)));
      assert.equal(model.motion, packed.motion);
    }
    if (rig) {
      const original: Model = await scope.HadesLiveModel.load(rig);
      assert.equal(packed.clips, original.clips);
      assert.equal(packed.motion, original.motion);
    }
    for (const [clip, spec] of Object.entries(packed.clips)) {
      const pose = packed.pose(clip, spec.contact ?? 0, new Float32Array(packed.size));
      assert.ok(pose.every(Number.isFinite), clip);
    }
  }
});

test('GIVEN a saved fighter WHEN chosen against the original THEN both appear in 3D with independent names and the correct equipment', async () => {
  const at = page('{"v":1,"name":"Lucan","weapon":"sword","head":true}');
  await until(() => !!at.node('custom').children[0]!.style.backgroundImage);
  at.click('custom');
  at.node('pool').children[4]!.click();
  assert.equal(at.node('red').children[0]!.children[0]!.dataset.skin, 'custom');
  at.click('fight');
  const show = at.scope.HadesShowcase;
  await show.ready;
  assert.equal(show.hall.solid, true);
  assert.ok(at.node('solid').disabled);
  assert.deepEqual(plain(show.line.map((one: Look) => one.name)), ['Lucan', 'Varro']);
  assert.equal(show.cast[0].model.custom, true);
  assert.equal(show.cast[0].model.motion, show.cast[1].model.motion);
  assert.notEqual(show.cast[0].model.mesh, show.cast[1].model.mesh);
  assert.equal(at.node('cards').children[0]!.children[0]!.textContent, 'Lucan');
  at.click('teams');
  at.click('surprise');
  await show.ready;
  assert.ok(show.line.every((one: { man: string }) => one.man !== 'custom'));
  assert.ok(at.gpu.count('deleteBuffer') >= 2);
});

test('GIVEN all six weapon sets WHEN a custom fighter and the original fight with the same seed THEN the events, damage and winner match', async () => {
  const { scope } = browser({ gl: chip().gl });
  const { HadesShowcaseLineup: Lineup, HadesShowcaseBout: Bout } = scope;
  const hall = scope.HadesLiveCast.hall({ solid: true });
  for (const weapon of sets) {
    const rig = Lineup.men[weapon].fighter;
    async function fight(custom: boolean) {
      const look: Look = { weapon, rig, name: 'Lucan', head: true, torso: true, arms: true, feet: true };
      const line = Lineup.lineOf([[custom ? 'custom' : weapon], ['sword']], look);
      const cast = await hall.load(line.map((one: { fighter: string; color: string; look?: Look }) => ({ ...one, team: one.color })));
      const { duel, step } = Bout.start(line, cast, 11);
      const events: unknown[] = [];
      while (duel.winner === null && duel.time < 90) {
        step((event: { type: string; who: number }) => events.push([duel.time, event.type, event.who, ...duel.fighters.map((f: { hp: number }) => f.hp)]));
      }
      assert.notEqual(duel.winner, null, weapon);
      for (const clips of cast) clips.leave();
      return [duel.winner, duel.time, events];
    }
    assert.deepEqual(await fight(true), await fight(false), weapon);
  }
});
