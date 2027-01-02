// The creator's other two bodies, hers (`woman-RIG`) and one between the two (`between-RIG`), on the shipped models: they move, dress and are armed like his.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scope } from './showcase-fight.ts';
import { plain } from './showcase-harness.ts';

const { HadesLiveModel: Model, HadesLiveCreator: Creator, HadesLiveForge: Forge, HadesLiveShield: Shield } = scope;
type Piece = [group: string, name: string, first: number, count: number, corners: number];
const BYTES = 28, FULL = 32767, rigs = ['gladius', 'maul', 'axe', 'blades', 'flail', 'arbalest', 'knight', 'wizard', 'bow', 'fists'], bodies = ['woman', 'between'];
const kinds = (model: any) => plain(model.pieces.map(([group, name]: Piece) => `${group} ${name}`)) as string[];
const mine = (model: any, name: string): Piece => model.pieces.find((piece: Piece) => piece[1] === name);

/** Where a piece is at rest: the lowest and highest of each direction. */
function box(model: any, [, , first, count]: Piece) {
  const view = new DataView(model.mesh.buffer, model.mesh.byteOffset), low = [9, 9, 9], high = [-9, -9, -9];
  for (let v = first; v < first + count; v++) for (let k = 0; k < 3; k++) {
    const at = view.getInt16(v * BYTES + k * 2, true) / FULL * model.spread;
    low[k] = Math.min(low[k]!, at);
    high[k] = Math.max(high[k]!, at);
  }
  return { low, high };
}

test('GIVEN the two other bodies on every rig WHEN they are read THEN each has his moves, his weapon and his wardrobe, and its chest is bound', async () => {
  for (const rig of rigs) {
    const his = await Model.load(`custom-${rig}`);
    for (const body of bodies) {
      const model = await Model.load(`${body}-${rig}`), name = `${body} ${rig}`;
      assert.equal(model.motion, his.motion, name);
      assert.equal(model.clips, his.clips, name);
      assert.deepEqual(kinds(model).filter(kind => kind !== 'rag Binding'), kinds(his), name);
      assert.ok(model.vertices < 65536 && model.faces.every((v: number) => v < model.vertices), name);
      for (let at = 0; at < model.mesh.length; at += BYTES) {
        assert.ok(model.mesh.subarray(at + 20, at + 24).every((bone: number) => bone < model.bones), name);
        assert.equal(model.mesh.subarray(at + 24, at + 28).reduce((sum: number, weight: number) => sum + weight), 255, name);
      }
      // What is held was made for the same hand: it is where his is.
      for (const [group, piece] of his.pieces as Piece[]) if (group === 'weapon') {
        const own = box(model, mine(model, piece)), other = box(his, mine(his, piece));
        for (const k of [0, 1, 2]) assert.ok(Math.abs(own.low[k]! - other.low[k]!) < .02 && Math.abs(own.high[k]! - other.high[k]!) < .02, `${name}: ${piece}`);
      }
    }
  }
});

test('GIVEN either body WHEN it wears everything or nothing THEN the binding is always drawn, and a shade who does not name a body keeps his', async () => {
  for (const body of bodies) for (const worn of [true, false]) {
    const look = { rig: 'maul', body, hair: 'braided', torso: worn, arms: worn, feet: worn, head: worn }, model = await Creator.outfit(look), [, , first, count, corners] = mine(model, 'Binding');
    assert.equal(model.faces.filter((v: number) => v >= first && v < first + count).length, corners * 3, `${body} ${worn}`);
  }
  assert.ok(!mine(await Creator.outfit({ rig: 'maul', hair: 'bald' }), 'Binding'));
  const pale = await Creator.outfit({ rig: 'maul', body: 'woman', paint: { skin: '#f5cbac', hair: '#241923', metal: '#c8894a' } }), plainly = await Model.load('woman-maul'), at = mine(plainly, 'Body')[2] * BYTES + 12;
  assert.notDeepEqual(plain(pale.mesh.subarray(at, at + 3)), plain(plainly.mesh.subarray(at, at + 3)), 'her skin takes a tone');
});

test('GIVEN a weapon or a shield from another pack WHEN each body carries it THEN it is put together from that body’s own packs, once', async () => {
  for (const body of bodies) {
    const spear = await Forge.figure('knight', 'spear', body);
    assert.ok(mine(spear, 'Binding') && mine(spear, 'Haft') && !mine(spear, 'Cross'), body);
    assert.equal(spear, await Forge.figure('knight', 'spear', body));
    assert.notEqual(spear, await Forge.figure('knight', 'spear'));
    const both = await Shield.fitted('axe', 'gladius', 'mace', body);
    assert.ok(mine(both, 'Binding') && mine(both, 'Flail head') && both.shield.from === 'gladius', body);
    assert.equal(both, await Shield.fitted('axe', 'gladius', 'mace', body));
    assert.ok(mine(await Creator.outfit({ rig: 'axe', board: 'gladius', shape: 'mace', body }), 'Binding'));
  }
  assert.ok(!mine(await Shield.fitted('axe', 'gladius', 'mace'), 'Binding'));
});
