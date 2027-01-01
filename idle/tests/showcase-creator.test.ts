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
  details: [number, number][];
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

test('GIVEN an older saved fighter WHEN the editor opens THEN the default skin and bald head are selected and the original look is kept', async () => {
  const at = page('{"v":1,"name":"Rufus","weapon":"sword","arms":true}');
  at.click('create');
  await ready(at);
  assert.equal(at.node('skin-name').textContent, 'Bronze');
  assert.equal(at.node('hair-style').value, 'bald');
  assert.equal(at.node('color-name').textContent, 'Brown');
  assert.ok(at.node('hair-color').hidden);
  assert.ok(at.node('arms').checked);
  assert.equal(at.node('weapon-set').value, 'sword');
  const tones = at.node('skin-swatches').children;
  assert.deepEqual(tones.map(button => button.attributes.get('aria-label')), ['Ivory', 'Sand', 'Bronze', 'Copper', 'Umber', 'Ebony']);
  assert.equal(tones[2]!.attributes.get('aria-pressed'), 'true');
  for (const bad of [{ skin: ['Ivory'], hair: 'ponytail', color: 'toString' }, { skin: null, hair: 1, color: {} }]) {
    assert.deepEqual(plain(at.scope.HadesLiveCreator.appearance(bad)), { skin: 'Bronze', hair: 'bald', color: 'Brown' });
  }
});

test('GIVEN a braid and a new skin tone WHEN a helmet is worn, saved and removed THEN the chosen style and color return', async () => {
  const at = page();
  at.click('create');
  await ready(at);
  const hair = at.node('hair-style');
  Object.assign(hair, { value: 'braided' });
  hair.fire('change');
  at.node('skin-swatches').children[0]!.click();
  at.node('skin-swatches').children[5]!.click();
  at.node('color-swatches').children[4]!.click();
  at.select('axe');
  at.dress('head', true);
  await ready(at);
  assert.match(at.node('creator-status').textContent, /helmet/);
  assert.equal(at.node('skin-name').textContent, 'Ebony');
  assert.equal(at.node('color-name').textContent, 'Silver');
  assert.ok(!at.node('hair-color').hidden);
  at.click('keep-fighter');
  const stored = JSON.parse(at.kept.get(key)!);
  assert.deepEqual([stored.hair, stored.color, stored.skin, stored.head], ['braided', 'Silver', 'Ebony', true]);
  const restored = page(at.kept.get(key)!);
  restored.click('create');
  await ready(restored);
  restored.dress('head', false);
  await ready(restored);
  assert.equal(restored.node('hair-style').value, 'braided');
  assert.equal(restored.node('color-swatches').children[4]!.attributes.get('aria-pressed'), 'true');
  restored.click('keep-fighter');
  restored.node('pool').children[4]!.click();
  restored.click('custom');
  restored.click('fight');
  const show = restored.scope.HadesShowcase;
  await show.ready;
  assert.equal(show.line[1].look.color, 'Silver');
  assert.equal(show.line[1].look.skin, 'Ebony');
  const model: Model = show.cast[1].model;
  const braid = model.pieces.find(([group]) => group === 'braided')!;
  assert.ok(model.faces.includes(braid[2]));
  restored.click('teams');
  restored.click('create');
  await ready(restored);
  restored.click('start-over');
  await ready(restored);
  assert.equal(restored.node('skin-name').textContent, 'Bronze');
  assert.ok(restored.node('hair-color').hidden);
  restored.click('cancel-fighter');
  assert.equal(JSON.parse(restored.kept.get(key)!).hair, 'braided');
});

test('GIVEN six tones and five hair colors WHEN a figure is painted THEN only the intended vertices change and the source stays intact', async () => {
  const { scope } = browser(), creator = scope.HadesLiveCreator;
  const packed: Model = await scope.HadesLiveModel.load('custom-gladius');
  const original = packed.mesh.slice();
  const paint = (model: Model, v: number) => model.mesh.subarray(v * 28 + 12, v * 28 + 15);
  const changed = (model: Model, piece: Piece) => {
    const [, , first, count] = piece;
    for (let i = first; i < first + count; i++) if (paint(model, i).some((value, k) => value !== paint(packed, i)[k])) return true;
    return false;
  };
  const body = packed.pieces.find(([, name]) => name === 'Body')!;
  const crown = packed.pieces.find(([group]) => group === 'swept')!;
  const protectedVertex = packed.details.find(([, weight]) => weight === 255)![0];
  for (const skin of Object.keys(creator.skinTones)) {
    const model: Model = await creator.outfit({ rig: 'gladius', skin });
    for (const piece of packed.pieces) {
      assert.equal(changed(model, piece), skin !== 'Bronze' && ['Body', 'Hands'].includes(piece[1]), piece[1]);
    }
    assert.deepEqual(paint(model, protectedVertex), paint(packed, protectedVertex));
    assert.equal(changed(model, body), skin !== 'Bronze');
  }
  const colors = new Set<string>();
  for (const color of Object.keys(creator.hairColors)) {
    const model: Model = await creator.outfit({ rig: 'gladius', hair: 'braided', color });
    for (const piece of packed.pieces) assert.equal(changed(model, piece), ['swept', 'braided'].includes(piece[0]));
    colors.add(paint(model, crown[2]).join(','));
    assert.ok(new Set(Array.from({ length: crown[3] }, (_, i) => paint(model, crown[2] + i)[0])).size > 10);
  }
  assert.equal(colors.size, 5);
  assert.deepEqual(packed.mesh, original);
});

test('GIVEN every hairstyle and weapon rig WHEN a helmet is added and removed THEN the chosen hair alone is drawn on the shared motion', async () => {
  const { scope } = browser(), creator = scope.HadesLiveCreator;
  for (const set of ['', ...sets]) {
    const rig = set ? scope.HadesShowcaseLineup.men[set].fighter : '';
    const bare: Model = await creator.outfit({ rig });
    const helmet: Model = await creator.outfit({ rig, head: true });
    for (const hair of creator.styles) {
      const styled: Model = await creator.outfit({ rig, hair, color: 'Auburn' });
      const covered: Model = await creator.outfit({ rig, hair, color: 'Auburn', head: true });
      assert.deepEqual(covered.faces, helmet.faces);
      assert.equal(styled.motion, bare.motion);
      const shown = new Set(styled.faces);
      for (const [group, , first, count] of styled.pieces) {
        if (!['swept', 'cropped', 'tied', 'braided'].includes(group)) continue;
        const selected = group === hair || (group === 'swept' && ['tied', 'braided'].includes(hair));
        assert.equal(Array.from({ length: count }, (_, i) => first + i).some(i => shown.has(i)), selected, group);
      }
    }
  }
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
      const expected = packed.pieces.filter(([id]) => ['weapon', 'skin', 'rag'].includes(id) || choices[id]);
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
      const look = { weapon, rig, name: 'Lucan', head: false, torso: true, arms: true, feet: true, skin: 'Umber', hair: 'braided', color: 'Silver' };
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

test('GIVEN a weapon that leaves a hand free WHEN another shield is chosen THEN it is worn, saved and restored by itself, and a change of weapon only replaces a shield nobody chose', async () => {
  const at = page(), pick = (shield: string) => { Object.assign(at.node('shield-set'), { value: shield }); at.node('shield-set').fire('change'); };
  const shown = () => at.node('shield-choice').hidden ? '' : at.node('shield-set').value;
  at.click('create');
  await ready(at);
  assert.equal(shown(), '');
  assert.deepEqual(at.node('weapon-set').children.map(one => one.textContent), ['Sword', 'War hammer', 'Axe', 'Sword & dagger', 'Flail', 'Heavy crossbow']);
  for (const [weapon, own] of [['sword', 'varro'], ['axe', 'astrid'], ['flail', 'drusus'], ['hammer', ''], ['axe', 'astrid']] as const) {
    at.select(weapon);
    assert.equal(shown(), own, weapon);
  }
  assert.deepEqual(at.node('shield-set').children.map(one => one.textContent), ['Varro’s tall shield', 'Astrid’s round shield', 'Drusus’s round shield']);
  pick('varro');
  at.select('flail');
  assert.equal(shown(), 'varro');
  at.select('axe');
  at.dress('feet', true);
  // The last of several quick choices counts.
  for (const shield of ['drusus', 'astrid', 'varro']) pick(shield);
  await ready(at);
  at.click('keep-fighter');
  assert.equal(at.node('custom').children[2]!.textContent, 'Axe & tall shield');
  assert.deepEqual((({ v, weapon, shield, feet }) => ({ v, weapon, shield, feet }))(JSON.parse(at.kept.get(key)!)), { v: 1, weapon: 'axe', shield: 'varro', feet: true });
  // A donor lends his shield, not the megabytes of his own motion.
  assert.ok(at.fetched.includes('models/custom-gladius.bin') && at.fetched.filter(file => file === 'models/custom-gladius.bin').length === 1);

  const restored = page(at.kept.get(key)!);
  await until(() => !!restored.node('custom').children[0]!.style.backgroundImage);
  assert.ok(!restored.fetched.includes('models/gladius.bin'));
  restored.click('custom');
  restored.node('pool').children[4]!.click();
  restored.click('fight');
  const show = restored.scope.HadesShowcase;
  await show.ready;
  assert.deepEqual([show.line[0].shield, show.line[0].arms, show.duel.fighters[0].kit.shield], ['scutum', 'Axe & tall shield', 'scutum']);
  assert.equal(show.cast[0].model.shield.from, 'gladius');
  assert.equal(restored.node('cards').children[0]!.children[1]!.textContent, 'Axe & tall shield');
});

test('GIVEN saves without a shield, with a wrong one or with one no hand is free for WHEN they are opened THEN the fighter stands there with what fits', async () => {
  for (const [record, shield] of [['"weapon":"sword"', 'varro'], ['"weapon":"flail","shield":"scutum"', 'drusus'], ['"weapon":"axe","shield":["varro"],"board":"demon"', 'astrid'], ['"weapon":"crossbow","shield":"varro"', ''], ['"shield":"varro"', '']]) {
    const at = page(`{"v":1,"name":"Rufus",${record}}`);
    at.click('create');
    await ready(at);
    assert.equal(at.node('shield-set').value, shield, record);
    assert.equal(at.node('shield-choice').hidden, !shield, record);
    at.click('keep-fighter');
    assert.equal(JSON.parse(at.kept.get(key)!).shield, shield);
  }
  const broken = page(null, { broken: 'custom-gladius' });
  broken.click('create');
  broken.select('axe');
  await ready(broken);
  Object.assign(broken.node('shield-set'), { value: 'varro' });
  broken.node('shield-set').fire('change');
  await until(() => broken.node('creator-status').textContent.includes('Could not'));
  assert.ok(broken.node('keep-fighter').disabled);
  Object.assign(broken.node('shield-set'), { value: 'drusus' });
  broken.node('shield-set').fire('change');
  await ready(broken);
});

test('GIVEN a sword in rust WHEN the figure is painted THEN only blade, guard and pommel change, in the same way each time, and clean steel stays as sculpted', async () => {
  const { scope } = browser(), creator = scope.HadesLiveCreator;
  const packed: Model = await scope.HadesLiveModel.load('custom-gladius'), original = packed.mesh.slice();
  const rusty: Model = await creator.outfit({ rig: 'gladius', finish: 'rust' });
  for (const [, name, first, count] of packed.pieces) {
    const own = (model: Model) => model.mesh.slice(first * 28, (first + count) * 28);
    assert.equal(Buffer.compare(own(rusty), own(packed)) !== 0, ['Blade', 'Guard and pommel'].includes(name), name);
  }
  const [, , first, count] = packed.pieces.find(([, name]) => name === 'Blade')!;
  const tones = Array.from({ length: count }, (_, i) => [...rusty.mesh.subarray((first + i) * 28 + 12, (first + i) * 28 + 16)]);
  // Orange where it has rusted, grey where it has not, and duller the thicker the rust is.
  const isRust = ([r, , b]: number[]) => r! > b! * 2.5, rusted = tones.filter(isRust), bare = tones.filter(([r, , b]) => r! < b! * 1.4);
  assert.ok(rusted.length > count * .2 && bare.length > count * .1, `${rusted.length} and ${bare.length} of ${count}`);
  assert.ok(Math.max(...rusted.map(tone => tone[3]!)) < Math.max(...bare.map(tone => tone[3]!)));
  // Where he stands, how he moves and what he is made of stay the same.
  for (let v = 0; v < packed.vertices; v++) assert.deepEqual([...rusty.mesh.subarray(v * 28, v * 28 + 12)], [...packed.mesh.subarray(v * 28, v * 28 + 12)]);
  assert.deepEqual(rusty.faces, (await creator.outfit({ rig: 'gladius' })).faces);
  assert.equal(rusty.motion, packed.motion);
  assert.deepEqual((await creator.outfit({ rig: 'gladius', finish: 'rust' })).mesh, rusty.mesh);
  assert.equal((await creator.outfit({ rig: 'gladius', finish: 'clean' })).mesh, packed.mesh);
  assert.deepEqual(packed.mesh, original);
  // With another man's shield in his hand it is the same rust.
  const swapped: Model = await creator.outfit({ rig: 'gladius', board: 'axe', finish: 'rust' }), blade = swapped.pieces.find(([, name]) => name === 'Blade')!;
  assert.deepEqual(tones, Array.from({ length: count }, (_, i) => [...swapped.mesh.subarray((blade[2] + i) * 28 + 12, (blade[2] + i) * 28 + 16)]));
});

test('GIVEN a rusty sword WHEN it is chosen, saved and taken into a bout THEN it stays rusty, and another weapon is never rusty', async () => {
  const at = page(), pick = (finish: string) => { Object.assign(at.node('finish-set'), { value: finish }); at.node('finish-set').fire('change'); };
  at.click('create');
  await ready(at);
  assert.ok(at.node('finish-choice').hidden);
  assert.deepEqual(at.node('finish-set').children.map(one => one.textContent), ['Clean steel', 'Rusty']);
  at.select('sword');
  assert.deepEqual([at.node('finish-choice').hidden, at.node('finish-set').value], [false, 'clean']);
  pick('rust');
  await ready(at);
  at.click('keep-fighter');
  assert.equal(at.node('custom').children[2]!.textContent, 'Rusty sword & tall shield');
  assert.equal(JSON.parse(at.kept.get(key)!).finish, 'rust');

  const restored = page(at.kept.get(key)!);
  await until(() => !!restored.node('custom').children[0]!.style.backgroundImage);
  restored.click('custom');
  restored.node('pool').children[4]!.click();
  restored.click('fight');
  const show = restored.scope.HadesShowcase;
  await show.ready;
  assert.deepEqual([show.line[0].look.finish, show.line[0].arms, show.line[1].arms], ['rust', 'Rusty sword & tall shield', 'Sword & tall shield']);
  const rusty: Model = await restored.scope.HadesLiveCreator.outfit({ rig: 'gladius', finish: 'rust' });
  assert.deepEqual(show.cast[0].model.mesh, rusty.mesh);

  at.click('create');
  await ready(at);
  assert.equal(at.node('finish-set').value, 'rust');
  at.select('axe');
  await ready(at);
  assert.ok(at.node('finish-choice').hidden);
  at.click('keep-fighter');
  assert.deepEqual([JSON.parse(at.kept.get(key)!).finish, at.node('custom').children[2]!.textContent], ['clean', 'Axe & round shield']);
});

test('GIVEN older or damaged records WHEN the finish is read THEN the blade is clean', () => {
  const { finishFor } = browser().scope.HadesShowcaseLineup;
  assert.equal(finishFor('sword', 'rust'), 'rust');
  for (const [weapon, asked] of [['sword', undefined], ['sword', 'gold'], ['sword', ['rust']], ['axe', 'rust'], ['', 'rust']]) assert.equal(finishFor(weapon, asked), 'clean');
});

test('GIVEN the same seed WHEN the sword is clean or rusty THEN the bout is the same', async () => {
  const { scope } = browser({ gl: chip().gl }), { HadesShowcaseLineup: Lineup, HadesShowcaseBout: Bout } = scope, hall = scope.HadesLiveCast.hall({ solid: true });
  const fight = async (finish: string) => {
    const line = Lineup.lineOf([['custom'], ['goblin']], { weapon: 'sword', rig: 'gladius', name: 'Lucan', finish });
    const cast = await hall.load(line.map((one: { color: string }) => ({ ...one, team: one.color }))), { duel, step } = Bout.start(line, cast, 11), events: unknown[] = [];
    while (duel.winner === null && duel.time < 90) step((event: { type: string; who: number }) => events.push([duel.time, event.type, event.who]));
    for (const clips of cast) clips.leave();
    return [duel.winner, duel.time, events];
  };
  assert.deepEqual(await fight('rust'), await fight('clean'));
});

test('GIVEN the sword WHEN "No shield" is chosen THEN it is saved and fought with, and another weapon brings its own shield again', async () => {
  const at = page(), names = () => at.node('shield-set').children.map(one => one.textContent);
  at.click('create');
  at.select('sword');
  assert.equal(names().at(-1), 'No shield');
  Object.assign(at.node('shield-set'), { value: 'none' });
  at.node('shield-set').fire('change');
  await ready(at);
  assert.ok(!at.node('shield-choice').hidden);
  at.click('keep-fighter');
  assert.deepEqual([JSON.parse(at.kept.get(key)!).shield, at.node('custom').children[2]!.textContent], ['none', 'Sword']);

  const restored = page(at.kept.get(key)!);
  await until(() => !!restored.node('custom').children[0]!.style.backgroundImage);
  restored.click('custom');
  restored.node('pool').children[1]!.click();
  restored.click('fight');
  const show = restored.scope.HadesShowcase;
  await show.ready;
  assert.deepEqual([show.line[0].weapon, show.duel.fighters[0].kit.shield, show.line[1].man], ['lonesword', 'none', 'goblin']);

  at.click('create');
  await ready(at);
  assert.equal(at.node('shield-set').value, 'none');
  at.select('axe');
  await ready(at);
  assert.deepEqual([at.node('shield-set').value, names().includes('No shield')], ['astrid', false]);
});
