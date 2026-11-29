import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newShade, equip, stowUnqualified, PACK_SLOTS } from '../src/rules/shade.ts';
import { drinkLethe } from '../src/rules/shop.ts';
import { CART_SIZE, MINING_INTERVAL, startMining, collectCart, smith, skillLevel } from '../src/rules/trades.ts';

test('a saved cart fills offline, caps and pays once, including Mining XP', () => {
  const s = newShade('Miner', 'blade', 0, 1);
  assert.ok(startMining(s, 2, 0));
  assert.equal(startMining(s, 1, 0), null);
  assert.ok(startMining(s, 1, 1));
  assert.ok(collectCart(s, MINING_INTERVAL - 1));
  const loaded = JSON.parse(JSON.stringify(s)) as typeof s;
  const now = MINING_INTERVAL * (CART_SIZE + 10);
  loaded.pack['sword@1'] = PACK_SLOTS;
  assert.ok(collectCart(loaded, now));
  assert.ok(loaded.mine);
  delete loaded.pack['sword@1'];
  assert.equal(collectCart(loaded, now), null);
  assert.equal(loaded.pack['scrap.1'], CART_SIZE);
  assert.equal(loaded.miningXp, CART_SIZE * 5);
  assert.ok(collectCart(loaded, now));
  assert.equal(startMining(loaded, 2, now), null);
  assert.equal(skillLevel(loaded.smithingXp), 1);
});

test('smithing checks materials, skill and space before consuming any scrap', () => {
  const s = newShade('Smith', 'staff', 0, 1);
  assert.ok(smith(s, 1, 'sword'));
  s.pack = { 'scrap.2': 4, 'scrap.1': 8, 'plate@1': PACK_SLOTS - 2 };
  assert.ok(smith(s, 2, 'sword'));
  assert.ok(smith(s, 1, 'sword'));
  assert.equal(s.pack['scrap.1'], 8);
  assert.equal(s.smithingXp, undefined);
  s.pack['plate@1']--;
  assert.equal(smith(s, 1, 'sword'), null);
  assert.equal(smith(s, 1, 'buckler'), null);
  assert.equal(skillLevel(s.smithingXp), 2);
  assert.equal(smith(s, 2, 'mace'), null);
  assert.equal(s.pack['mace@2'], 1);
  assert.match(equip(s, 'mace@2')!, /Strength 10/);
});

test('stat requirements survive legacy loads and a respec without losing owned gear', () => {
  const s = newShade('Shade', 'bow', 0, 1);
  s.level = 99;
  for (const [key, message] of [['bow@2','Ranged 10'],['staff@2','Magic 10'],['plate@2','Defence 10'],['round@2','Defence 10'],['charm.a3','Attack 20']]) {
    s.pack[key] = 1;
    assert.ok(equip(s, key)?.includes(message));
  }
  s.equip.weapon = 'bow@2';
  stowUnqualified(s);
  stowUnqualified(s);
  assert.equal(s.pack['bow@2'], 2);
  s.stats.r = 10;
  assert.equal(equip(s, 'bow@2'), null);
  s.purse = 100000;
  assert.equal(drinkLethe(s), null);
  assert.equal(s.equip.weapon, null);
  assert.equal(s.pack['bow@2'], 2);
});
