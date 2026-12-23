// The renderer marks each blow as a cut, a point or a crush. It reads the duel only, so the helper
// runs here with just the weapon table, without a canvas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const data = createRequire(import.meta.url)('../public/engine/data.js');
const page: any = { HadesData: data, HadesSprites: { looks: [] } };
runInNewContext(readFileSync(new URL('../public/engine/render.js', import.meta.url), 'utf8'), page);
const blowKind = page.HadesRender.blowKind;

const kind = (weapon: string, action: object | null, hit: object = {}) =>
  blowKind({ by: 0, style: 'melee', ...hit }, { fighters: [{ weapon, action }] });
const swing = (weapon: string, alt = false) => {
  const move = alt ? data.weapons[weapon].alt : data.weapons[weapon];
  return kind(weapon, { kind: alt ? 'alt' : 'attack', weapon, shape: move.shape, alt });
};

test('a blow reads by the weapon and the move that landed it', () => {
  for (const key of ['spear', 'trident', 'tidelance', 'rapier', 'katar', 'fangs']) assert.equal(swing(key), 'point', key);
  for (const key of ['sword', 'falx', 'axe', 'greatsword', 'gladius', 'sica', 'maw']) assert.equal(swing(key), 'cut', key);
  for (const key of ['mace', 'maul', 'hammer', 'flail', 'fists', 'forge-hammer', 'crook']) assert.equal(swing(key), 'blunt', key);
  assert.equal(swing('sword', true), 'point', 'Lunge');
  assert.equal(swing('gladius', true), 'point', 'Low stab');
  assert.equal(swing('hammer', true), 'point', 'Spike');
  assert.equal(swing('maul', true), 'blunt', 'Haft jab');
  assert.equal(swing('rapier', true), 'cut', 'Sweeping riposte');
});

test('kicks, bashes, spells and late shots do not read the swing', () => {
  const thrust = { kind: 'attack', weapon: 'spear', shape: 'thrust' };
  assert.equal(kind('spear', thrust, { kick: true }), 'blunt');
  assert.equal(kind('sword', { kind: 'bash', weapon: 'sword', shape: 'arc' }), 'blunt');
  assert.equal(kind('staff', null, { style: 'magic' }), 'magic');
  // The shooter has moved on by the time an arrow lands.
  const after = { kind: 'bash', weapon: 'bow', shape: 'arc' };
  assert.equal(kind('bow', after, { style: 'ranged' }), 'point');
  assert.equal(kind('pilum', null, { style: 'ranged' }), 'point');
  assert.equal(kind('sling', null, { style: 'ranged' }), 'blunt');
  // An attacker interrupted in the same step has no action left.
  assert.equal(kind('falx', null), 'cut');
});
