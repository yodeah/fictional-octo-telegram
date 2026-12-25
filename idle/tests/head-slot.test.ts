import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shadeFighter } from '../src/rules/build.ts';
import { combatant } from '../src/rules/combat.ts';
import { helms, item, requirement, slotOf } from '../src/rules/gear.ts';
import { equip, newShade, unequip } from '../src/rules/shade.ts';
import { sutlers } from '../src/rules/shop.ts';

const T0 = Date.UTC(2026, 11, 3, 12);
const stats = { a: 30, s: 30, d: 30, r: 30, m: 30 };

test('GIVEN hats and helms WHEN equipped THEN they use the head slot apart from armor', () => {
  for (const type of Object.keys(helms)) {
    const key = `${type}@2`;
    assert.equal(item(key)?.kind, 'head', key);
    assert.equal(slotOf(key), 'head');
    assert.equal(requirement(key)?.stat, 'd');
    assert.equal(sutlers.temple.items.includes(`${type}@1`), !helms[type]!.unique, type);
  }
  const shade = newShade('Test', 'blade', T0, 1);
  shade.stats = { ...stats };
  shade.pack = { 'leather@1': 1, 'galea@1': 1 };
  assert.equal(equip(shade, 'leather@1'), null);
  assert.equal(equip(shade, 'galea@1'), null);
  assert.equal(shade.equip.armor, 'leather@1');
  assert.equal(shade.equip.head, 'galea@1');
  assert.equal(shadeFighter(shade).entry.appearance?.helm, 'galea');
  assert.equal(unequip(shade, 'head'), null);
  assert.equal(shade.equip.armor, 'leather@1', 'taking off the hat leaves the armor on');
  assert.equal(shadeFighter(shade).entry.appearance?.helm, undefined);
});

test('a helm adds armor, and power to its own style', () => {
  const bare = combatant(30, stats, { weapon: 'sword@1', shield: null, armor: 'leather@1', charm: null });
  const helmed = combatant(30, stats, { weapon: 'sword@1', shield: null, armor: 'leather@1', charm: null, head: 'galea@1' });
  assert.ok(helmed.armor > bare.armor);
  assert.ok(helmed.base > bare.base);
  const capped = combatant(30, stats, { weapon: 'sword@1', shield: null, armor: 'leather@1', charm: null, head: 'cap@1' });
  assert.equal(capped.base, bare.base, 'a ranged cap does not help a sword');
});

test('an old save without a head slot still loads and equips', () => {
  const shade = newShade('Old', 'bow', T0, 2);
  delete shade.equip.head;
  shade.stats = { ...stats };
  shade.pack = { 'cap@1': 1 };
  assert.equal(equip(shade, 'cap@1'), null);
  assert.equal(shade.equip.head, 'cap@1');
});
