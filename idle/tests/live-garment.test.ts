// Clothes in files of their own (live-garment.js), on the shipped models and the plate that tools/gladiator/garment.py made.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HuntStage } from '../src/adapters/huntStage.ts';
import { sampleShade } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { huntFigures, metals } from '../src/rules/figures.ts';
import { armors } from '../src/rules/gear.ts';
import { scope } from './showcase-fight.ts';
import { browser, chip } from './showcase-harness.ts';

const { HadesLiveModel: Model, HadesLiveCreator: Creator, HadesLiveGarment: Garment } = scope;
type Piece = [group: string, name: string, first: number, count: number, triangles: number];
type Rest = number[][];
const BYTES = 28, FULL = 32767, AXES = [0, 1, 2], IRON = metals[1]!, GOLD = metals[7]!;
const rigs = ['gladius', 'maul', 'axe', 'blades', 'flail', 'arbalest', 'knight', 'wizard', 'bow', 'fists'], bodies = ['custom', 'woman', 'between'];
const clad = { torso: true, arms: true, feet: true, hair: 'cropped', board: 'none' }, plate = (metal = IRON) => [{ name: 'plate', metal }];

/** The bones a vertex hangs on, each with its share. */
const hangs = (mesh: Uint8Array, v: number) => AXES.concat(3).map(i => [mesh[v * BYTES + 20 + i]!, mesh[v * BYTES + 24 + i]! / 255] as const).filter(([, share]) => share);
/** Where a vertex is at rest. */
function spotOf(mesh: Uint8Array, v: number, spread: number) {
  const view = new DataView(mesh.buffer, mesh.byteOffset);
  return AXES.map(k => view.getInt16(v * BYTES + k * 2, true) / FULL * spread);
}
/** The same as its bone sees it: along each of the bone's axes, in lengths of that axis. */
const seenFrom = (rest: Rest, spot: number[]) => AXES.map(c => AXES.reduce((sum, r) => sum + (spot[r]! - rest[r]![3]!) * rest[r]![c]!, 0) / AXES.reduce((sum, r) => sum + rest[r]![c]! ** 2, 0));
const far = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k]!));
const toneOf = (model: any, name: string) => {
  const [, , first, count] = model.pieces.find((piece: Piece) => piece[1] === name) as Piece;
  return AXES.map(k => { let sum = 0; for (let v = first; v < first + count; v++) sum += model.mesh[v * BYTES + 12 + k]; return sum / count; });
};
const drawn = (model: any, [, , first, count]: Piece) => model.faces.filter((v: number) => v >= first && v < first + count).length / 3;

/** What of the plate hangs on one bone alone is seen from that bone as it was made, whatever pose it has in `model`. */
function keepsItsPlace(model: { names: string[]; rest: Rest[] }, file: [any, ArrayBuffer], name: string) {
  const [made, buffer] = file, [head, own] = Garment.fitted(model, file), before = new Uint8Array(buffer), after = new Uint8Array(own);
  let alone = 0;
  for (let v = 0; v < made.vertices; v++) {
    const from = hangs(before, v), to = hangs(after, v);
    assert.deepEqual(to.map(([bone]) => model.names[bone]), from.map(([bone]) => made.names[bone]), name);
    const normal = new Int8Array(own, v * BYTES + 8, 3);
    assert.ok(Math.abs(Math.hypot(...normal) - 127) < 2, `${name}: a normal of ${Math.hypot(...normal)}`);
    if (from.length > 1) continue;
    alone++;
    const was = seenFrom(made.rest[from[0]![0]], spotOf(before, v, made.spread)), is = seenFrom(model.rest[to[0]![0]]!, spotOf(after, v, head.spread));
    assert.ok(far(was, is) < .002, `${name}: ${was} is now ${is}`);
  }
  assert.ok(alone > made.vertices / 4);
}

test('GIVEN a garment made on one rig WHEN it is put on a figure with any other THEN every plate lies on its bone as it was made, in each body', async () => {
  for (const body of bodies) {
    const file = await Model.pack(`garment-plate-${body}`), untouched = Buffer.from(file[1].slice(0));
    for (const rig of rigs) keepsItsPlace(await Model.load(`${body}-${rig}`), file, `${body} ${rig}`);
    assert.ok(untouched.equals(Buffer.from(file[1])), 'the file itself stays as it came');
  }
});

test('GIVEN a rig nobody has made yet, its bones in another order and pose WHEN a garment is put on THEN it fits all the same, and a missing bone is named', async () => {
  const file = await Model.pack('garment-plate-custom'), names: string[] = ['tail', ...file[0].names.toReversed()];
  const rest = names.map((_, i): Rest => {
    const [a, b] = [i * .7, i * 1.3], long = .5 + i % 5 * .2;
    return [[Math.cos(a), -Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b) * long, i * .05], [Math.sin(a), Math.cos(a) * Math.cos(b), -Math.cos(a) * Math.sin(b) * long, -i * .03], [0, Math.sin(b), Math.cos(b) * long, 1 + i * .02]];
  });
  keepsItsPlace({ names, rest }, file, 'made up');
  assert.throws(() => Garment.fitted({ names: names.filter(name => name !== 'calfL'), rest }, file), /does not fit: there is no calfL/);
});

test('GIVEN every rig and body WHEN a shade wears plate THEN it takes the place of the leather, costs no more triangles, and stays within the picture', async () => {
  for (const body of bodies) for (const rig of rigs) {
    const look = { ...clad, rig, body }, name = `${body} ${rig}`, leather = await Creator.outfit(look), model = await Creator.outfit({ ...look, garments: plate() });
    assert.ok(model.triangles <= leather.triangles, `${name}: ${model.triangles} for ${leather.triangles}`);
    const pieces = model.pieces as Piece[], count = (piece: string) => pieces.filter(([, own]) => own === piece).length;
    assert.deepEqual(['Breastplate', 'Fauld', 'Shoulder dome', 'Shoulder lame', 'Vambrace', 'Greave'].map(count), [1, 2, 2, 4, 2, 2], name);
    assert.ok(pieces.every(piece => piece[1] !== 'Binding'));
    for (const [group, own] of leather.pieces as Piece[]) assert.equal(pieces.some(piece => piece[0] === group && piece[1] === own), group !== 'torso' && group !== 'arms' && own !== 'Binding', `${name}: ${own}`);
    for (const piece of pieces.filter(([group]) => group === 'torso' || group === 'arms')) {
      assert.equal(drawn(model, piece), piece[4], name);
      for (let v = piece[2]; v < piece[2] + piece[3]; v++) for (const [bone, share] of hangs(model.mesh, v)) if (share > .21) {
        const [x, y, z, reach] = model.spheres[bone];
        assert.ok(far(spotOf(model.mesh, v, model.spread), [x, y, z]) < reach + .003, `${name}: ${piece[1]} leaves the ball of ${model.names[bone]}`);
      }
    }
    assert.equal(model.motion, leather.motion, 'he moves as before');
  }
});

test('GIVEN a body thinner than its plate WHEN it is put on THEN the picture is made as large as the plate', async () => {
  const model = await Model.load('custom-gladius'), file = await Model.pack('garment-plate-custom');
  for (const thin of [0, .001]) {
    const slim = { ...model, spheres: model.spheres.map(([x, y, z]: number[]) => [x, y, z, thin]) }, worn = Garment.dress(slim, [file], plate());
    const [, , first, count] = worn.pieces.find((piece: Piece) => piece[1] === 'Breastplate') as Piece, [, , , reach] = worn.spheres[worn.names.indexOf('spine6')];
    assert.ok(reach > .2 && reach < 1, `${reach}`);
    for (let v = first; v < first + count; v++) for (const [bone] of hangs(worn.mesh, v)) {
      const [x, y, z, r] = worn.spheres[bone];
      assert.ok(far(spotOf(worn.mesh, v, worn.spread), [x, y, z]) < r + .003, `${worn.names[bone]} with a ball of ${thin}`);
    }
    assert.equal(worn.spheres[worn.names.indexOf('head')][3], thin, 'a bone without plate keeps its ball');
  }
});

test('GIVEN plate on a shade WHEN his skin is painted THEN the trunk under it is a dark, thinner coat, his head and arms stay bare, and the figure without it is untouched', async () => {
  const look = { ...clad, rig: 'gladius', paint: { skin: '#edc3a4', hair: '#241923', metal: GOLD } }, before = Buffer.from((await Model.load('custom-gladius')).mesh);
  const bare = await Creator.outfit(look), model = await Creator.outfit({ ...look, garments: plate() }), [body, old] = [model, bare].map(one => one.pieces.find((piece: Piece) => piece[1] === 'Body') as Piece);
  const under = { coat: 0, arm: 0, head: 0 };
  for (let i = 0; i < body![3]; i++) {
    const [v, o] = [body![2] + i, old![2] + i], on = hangs(model.mesh, v), names = on.map(([bone]) => model.names[bone] as string), tone = (one: any, at: number) => [...one.mesh.subarray(at * BYTES + 12, at * BYTES + 15)] as number[];
    const all = (kind: RegExp) => names.every(name => kind.test(name)), name = names.join(), same = far(tone(model, v), tone(bare, o)) === 0, sunk = far(spotOf(model.mesh, v, model.spread), spotOf(bare.mesh, o, bare.spread));
    if (all(/^spine[456]$/)) { under.coat++; assert.ok(Math.max(...tone(model, v)) < 60 && sunk > .03, `${name}: ${tone(model, v)}, ${sunk}`); }
    else if (all(/^(upper|lower|hand)/)) { under.arm++; assert.ok(same, name); }
    else if (all(/^head$/)) { under.head++; assert.ok(same && sunk < .001, name); }
  }
  assert.ok(Object.values(under).every(count => count > 20), JSON.stringify(under));
  assert.ok(before.equals(Buffer.from((await Model.load('custom-gladius')).mesh)));
});

test('GIVEN iron plate and a golden sword WHEN he is painted THEN each has its own metal, and every metal of plate differs from every other, and bronze and gold from the leather', async () => {
  const look = { ...clad, rig: 'gladius', paint: { skin: '#ab704c', hair: '#241923', metal: GOLD } }, model = await Creator.outfit({ ...look, garments: plate() });
  const [iron, blade] = [toneOf(model, 'Breastplate'), toneOf(model, 'Blade')];
  assert.ok(iron[2]! > iron[0]! && blade[0]! > blade[2]! * 1.8, `plate ${iron}, blade ${blade}`);
  const tones: number[][] = [], leather = toneOf(await Creator.outfit(look), 'Leather');
  for (const metal of metals) tones.push(toneOf(await Creator.outfit({ ...look, garments: plate(metal) }), 'Breastplate'));
  for (const [i, one] of tones.entries()) for (const other of tones.slice(i + 1)) assert.ok(far(one, other) > 18, `${one} and ${other}`);
  for (const one of [tones[0]!, tones[7]!]) assert.ok(far(one, leather) > 18, `${one} and leather, ${leather}`);
  // Without a metal a garment keeps the paint it was made with.
  const [r, g, b] = toneOf(await Creator.outfit({ ...look, garments: [{ name: 'plate' }] }), 'Breastplate');
  assert.ok(Math.abs(r! - g!) < 1 && Math.abs(g! - b!) < 1);
});

const goblin = enemyById('shade')!;
const cast = (armor: string | null, weapon = 'sword@8') => {
  const shade = sampleShade('Lucan', 5, 'blade');
  Object.assign(shade.equip, { weapon, reserve: null, shield: null, armor, head: null });
  return huntFigures(shade, goblin, false)!;
};

test('GIVEN each armor of the game WHEN its hunt is cast THEN plate has its garment in its own metal, and all the others look as they did', () => {
  for (const [i, metal] of metals.entries()) assert.deepEqual(cast(`plate@${i + 1}`).hero.garments, [{ name: 'plate', metal }]);
  const leather = cast('leather@1').hero;
  assert.ok(!('garments' in leather) && !('garments' in cast(null).hero));
  for (const type of Object.keys(armors)) if (type !== 'plate') assert.deepEqual(cast(`${type}@2`).hero, leather, type);
  const { garments, ...rest } = cast('plate@2').hero;
  assert.ok(garments);
  assert.deepEqual(rest, leather, 'and is in leather where the garment is missing');
});

/** A hunt on a page of its own, half a second of it drawn. */
async function opened(at: ReturnType<typeof browser>, figures: ReturnType<typeof cast>) {
  const one = await (at.scope.HadesHunt3D as HuntStage).open(figures), bout = one.bout(3, [200, 200]);
  one.show(bout);
  for (let i = 0; i < 30; i++) { bout.step(true); one.draw(1 / 60); }
  return bout as unknown as { time: number; cast: { live: { model: any } }[] };
}
const page = (options = {}) => { const at = browser({ gl: chip().gl, width: 360, ...options }); at.run('hunt-3d'); return at; };

test('GIVEN a hunt in 3D WHEN the shade wears plate THEN the one file of his body is fetched, and none for a shade in anything else', async () => {
  const garments = (at: ReturnType<typeof browser>) => at.fetched.filter(name => name.includes('garment')).sort();
  const at = page();
  await opened(at, cast('leather@1'));
  assert.deepEqual(garments(at), []);
  const { hero, foe } = cast('plate@2');
  await opened(at, { hero: { ...hero, body: 'woman' }, foe });
  await opened(at, { hero: { ...hero, body: 'woman' }, foe });
  assert.deepEqual(garments(at), ['models/garment-plate-woman.bin', 'models/garment-plate-woman.json']);
});

test('GIVEN a garment that fails to load WHEN the hunt opens THEN it goes on in leather, and the next hunt asks for the plate again', async t => {
  const at = page({ broken: 'garment-plate' }), warned = t.mock.fn();
  at.scope.console = { warn: warned };
  const dressed = async () => {
    const bout = await opened(at, cast('plate@2'));
    assert.ok(bout.time > .4, 'the hunt goes on');
    return (bout.cast[0]!.live?.model ?? (bout.cast[0] as any).model).pieces.map((piece: Piece) => piece[1]) as string[];
  };
  const without = await dressed();
  assert.ok(without.includes('Leather') && !without.includes('Breastplate'));
  assert.equal(warned.mock.callCount(), 1);
  at.on.broken = '';
  const later = await dressed();
  assert.ok(later.includes('Breastplate') && !later.includes('Leather'));
  assert.equal(warned.mock.callCount(), 1);
});
