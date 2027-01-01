// Weapons made from the pieces of other ones (live-forge.js), and the two bodies that came with them, on the shipped models.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scope } from './showcase-fight.ts';
import { plain } from './showcase-harness.ts';

const { HadesLiveModel: Model, HadesLiveCreator: Creator, HadesLiveForge: Forge } = scope;
type Piece = [group: string, name: string, first: number, count: number, corners: number];
const BYTES = 28, shapes = Object.keys(Forge.recipes);
const held = (model: any): Piece[] => model.pieces.filter(([group]: Piece) => group === 'weapon');
const bytesOf = (model: any, [, , first, count]: Piece) => Buffer.from(model.mesh.buffer, model.mesh.byteOffset + first * BYTES, count * BYTES);

/** Where a piece's vertices are, measured from the hand: along the weapon, across it and through it. */
function inHand(model: any, [, , first, count]: Piece, bone: number): number[][] {
  const view = new DataView(model.mesh.buffer, model.mesh.byteOffset), rest = model.rest[bone];
  return Array.from({ length: count }, (_, i) => {
    const off = [0, 1, 2].map(k => view.getInt16((first + i) * BYTES + k * 2, true) / 32767 * model.spread - rest[k][3]);
    return [0, 1, 2].map(c => off.reduce((sum, d, r) => sum + d * rest[r][c], 0));
  });
}

test('GIVEN every weapon made of others’ pieces WHEN it is put together THEN it lies stiff in the hand, within its bounds, and the man is untouched', async () => {
  for (const shape of shapes) {
    const { rig } = Forge.recipes[shape], model = await Forge.figure(rig, shape), own = await Model.load(`custom-${rig}`);
    assert.equal(model.motion, own.motion, shape);
    assert.equal(model.vertices, model.mesh.length / BYTES);
    assert.equal(model.faces.length, model.triangles * 3);
    const bone = model.hands[0], [x, y, z, far] = model.spheres[bone], view = new Int8Array(model.mesh.buffer, model.mesh.byteOffset, model.mesh.length);
    const rest = model.rest[bone], middle = [0, 1, 2].map(c => [x, y, z].reduce((sum, v, r) => sum + (v - rest[r][3]) * rest[r][c], 0)), along: number[] = [];
    for (const piece of held(model).filter(([, , first]) => model.mesh[first * BYTES + 20] === bone)) {
      for (const at of inHand(model, piece, bone)) {
        along.push(at[0]!);
        assert.ok(Math.hypot(...at.map((v, k) => v - middle[k]!)) < far + .003, `${shape}: ${piece[1]} leaves its sphere`);
      }
      for (let v = piece[2]; v < piece[2] + piece[3]; v++) {
        assert.equal(model.mesh[v * BYTES + 24], 255);
        const long = Math.hypot(...view.subarray(v * BYTES + 8, v * BYTES + 11));
        assert.ok(long > 110 && long < 135, `${shape}: a normal of ${long}`);
      }
    }
    // It goes through the hand, and ahead of it about as far as the blows of its rig reach.
    assert.ok(Math.min(...along) < -.1 && Math.max(...along) > .7 && Math.max(...along) < 1.8, `${shape}: ${Math.min(...along)} to ${Math.max(...along)}`);
    let start = 0;
    for (const [, name, first, count, corners] of model.pieces) {
      assert.ok(model.faces.subarray(start, start += corners * 3).every((v: number) => v >= first && v < first + count), `${shape}: ${name}`);
    }
    const body = (one: any): Piece[] => one.pieces.filter(([group]: Piece) => group !== 'weapon');
    assert.deepEqual(plain(body(model).map(([, name]) => name)), plain(body(own).map(([, name]) => name)));
    if (model.spread === own.spread) for (const [i, piece] of body(model).entries()) assert.ok(bytesOf(model, piece).equals(bytesOf(own, body(own)[i]!)), `${shape}: ${piece[1]}`);
  }
});

test('GIVEN the recipes WHEN their pieces are listed THEN a head replaces a head and a shaft a blade, and the sword stays itself when none is named', async () => {
  const names = async (shape: string): Promise<string[]> => plain(held(await Forge.figure(Forge.recipes[shape].rig, shape)).map(([, name]) => name).filter(name => !/^Shield |^Boss$|^Grip bar$/.test(name)));
  assert.deepEqual(await names('mace'), ['Haft', 'Flail head']);
  assert.deepEqual(await names('warhammer'), ['Haft', 'Maul head', 'Maul bands']);
  assert.deepEqual((await names('trident')).filter(name => name === 'Blade').length, 3);
  assert.ok(!(await names('spear')).includes('Cross'));
  assert.equal(await Forge.figure('gladius'), await Model.load('custom-gladius'));
  assert.equal(await Forge.figure('knight', 'spear'), await Forge.figure('knight', 'spear'), 'made once');
});

test('GIVEN a recipe that asks for a piece nobody has WHEN it is made THEN it is refused by name', async () => {
  const [axe, maul] = await Promise.all([Model.pack('custom-axe'), Model.pack('custom-maul')]);
  assert.throws(() => Forge.forge(axe, { loses: ['Axe head'], takes: [{ from: 'maul', pieces: ['Feather'], put: (at: number[]) => at }] }, { maul }), /maul has no Feather/);
});

test('GIVEN a weapon with a shield of another WHEN both are chosen THEN he carries both, and the metal of its tier colors the head alone', async () => {
  const look = { rig: 'axe', board: 'gladius', shape: 'mace' }, plainly = await Creator.outfit(look), gold = await Creator.outfit({ ...look, paint: { skin: '#ab704c', hair: '#241923', metal: '#f2c455' } });
  assert.ok(plainly.shield && held(plainly).some(([, name]) => name === 'Flail head'));
  const tone = (model: any, name: string) => { const all = bytesOf(model, held(model).find(piece => piece[1] === name)!); return [12, 13, 14].map(k => { let sum = 0; for (let at = k; at < all.length; at += BYTES) sum += all[at]!; return sum / (all.length / BYTES); }); };
  const [red, , blue] = tone(gold, 'Flail head');
  assert.ok(red! > blue! * 1.8, `gold is ${red} red and ${blue} blue`);
  assert.deepEqual(tone(gold, 'Haft'), tone(plainly, 'Haft'));
});

test('GIVEN the bodies for the greatsword and the staff WHEN they are read THEN they have every move of their rig and everything a shade can wear', async () => {
  for (const rig of ['knight', 'wizard']) {
    const [body, own] = await Promise.all([Model.load(`custom-${rig}`), Model.load(rig)]);
    assert.equal(body.motion, own.motion);
    assert.deepEqual(Object.keys(body.clips), Object.keys(own.clips));
    for (const group of ['weapon', 'skin', 'rag', 'torso', 'arms', 'feet', 'head', 'cropped', 'swept', 'tied', 'braided']) assert.ok(body.pieces.some((piece: Piece) => piece[0] === group), `${rig} has no ${group}`);
  }
});
