import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newShade, equip, stowUnqualified, PACK_SLOTS } from '../src/rules/shade.ts';
import { drinkLethe } from '../src/rules/shop.ts';
import { CART_SIZE, MINING_INTERVAL, startMining, collectCart, smith, skillLevel } from '../src/rules/trades.ts';

test('a saved cart fills offline, caps and pays once, including Mining XP', () => {
  const s = newShade('Miner', 'blade', 0, 1);
  s.crossingChapter = 1;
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
  s.quests = ['learn-smithing'];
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

test('reinforced weapon keys parse, name, price and hit harder', async () => {
  const { item, itemName, value, withPlus } = await import('../src/rules/gear.ts');
  const { combatant } = await import('../src/rules/combat.ts');
  assert.equal(item('sword@2+3')?.kind, 'weapon');
  for (const bad of ['sword@2+0', 'sword@2+', 'sword@2+10', 'sword@2+1+1', 'plate@2+1']) assert.equal(item(bad), null, bad);
  assert.equal(itemName('sword@2+3'), 'Iron sword +3');
  assert.equal(withPlus('sword@2+3', 0), 'sword@2');
  assert.ok(value('sword@2+3') > value('sword@2'));
  const stats = { a: 10, s: 10, d: 10, r: 1, m: 1 };
  const plain = combatant(10, stats, { weapon: 'sword@2', shield: null, armor: null, charm: null });
  const sharp = combatant(10, stats, { weapon: 'sword@2+3', shield: null, armor: null, charm: null });
  assert.ok(sharp.base > plain.base * 1.08 && sharp.ar === plain.ar);
});

test('reinforcing is safe up to the Smithing rank, risky one past it, refused beyond', async () => {
  const { reinforce, reinforcePlan } = await import('../src/rules/trades.ts');
  const s = newShade('Smith', 'blade', 0, 1);
  s.quests = ['learn-smithing'];
  s.pack['scrap.1'] = 999;
  s.equip.weapon = 'sword@1';
  assert.equal(reinforce(s, 'sword@1', 0), null);         // +1 at rank 1: safe
  assert.equal(s.equip.weapon, 'sword@1+1');
  assert.equal(s.smithingXp, 20);
  assert.equal(s.pack['scrap.1'], 997);
  s.smithingXp = 0;
  const plan = reinforcePlan(s, 'sword@1+1');
  assert.ok(typeof plan !== 'string' && plan.risky && plan.target === 2);
  assert.ok(reinforce(s, 'sword@1+1+1', 0));
  // Gamble +2 until it either sticks or shatters; both outcomes consume the scrap.
  let outcomes = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const t = newShade('Smith', 'blade', 0, 1000 + i);
    t.quests = ['learn-smithing'];
    t.pack['scrap.1'] = 10; t.equip.weapon = 'sword@1+1';
    assert.equal(reinforce(t, 'sword@1+1', 0), null);
    assert.equal(t.pack['scrap.1'], 6);
    outcomes.add(String(t.equip.weapon));
    t.smithingXp = 0;
    assert.match(String(reinforcePlan(t, 'sword@1+2')), /Smithing 2/);
  }
  assert.deepEqual([...outcomes].sort(), ['null', 'sword@1+2']);
  // A Pack weapon is replaced in place, and too little scrap changes nothing.
  s.pack['mace@1'] = 1; s.pack['scrap.1'] = 1;
  assert.ok(reinforce(s, 'mace@1', 0));
  assert.equal(s.pack['mace@1'], 1);
});

test('pick swings fill the cart faster, respect the swing gap and the cart size', async () => {
  const { swingPick, SWING_GAP } = await import('../src/rules/trades.ts');
  const s = newShade('Miner', 'blade', 0, 1);
  s.crossingChapter = 1;
  assert.ok(swingPick(s, true, 0));
  startMining(s, 1, 0);
  assert.equal(swingPick(s, true, 100), null);
  assert.ok(swingPick(s, true, 200));
  assert.equal(swingPick(s, false, 100 + SWING_GAP), null);
  assert.equal(s.mine!.struck, 3);
  for (let t = 2000; t < 100000; t += SWING_GAP) swingPick(s, true, t);
  assert.equal(collectCart(s, 100000), null);
  assert.equal(s.pack['scrap.1'], CART_SIZE);
});
