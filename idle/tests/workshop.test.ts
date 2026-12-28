import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fill, forgeNow as smith } from './fill.ts';
import { catchUp, OFFLINE_CAP } from '../src/rules/farm.ts';
import { gatheringBlocked, stopGathering } from '../src/rules/gathering.ts';
import { cook, startFishing } from '../src/rules/supplies.ts';
import { newShade, equip, slotsUsed, stowUnqualified, PACK_SLOTS } from '../src/rules/shade.ts';
import { drinkLethe } from '../src/rules/shop.ts';
import { completeErrand } from '../src/rules/errands.ts';
import { enchant } from '../src/rules/enchant.ts';
import { craftMasterwork } from '../src/rules/masterworks.ts';
import { forgeWork, MINING_INTERVAL, queueForge, reinforce, startMining, skillLevel } from '../src/rules/trades.ts';

test('mining and fishing pay directly offline, cap at 24 hours, and can be stopped', () => {
  const s = newShade('Gatherer', 'blade', 0, 1);
  s.crossingChapter = 1;
  s.quests = ['learn-fishing'];
  assert.ok(startMining(s, 2, 0));
  assert.equal(startMining(s, 1, 0), null);
  assert.equal(startFishing(s, 1, 0), null);
  const loaded = JSON.parse(JSON.stringify(s)) as typeof s;
  const now = 2 * OFFLINE_CAP * 1000;
  const report = catchUp(loaded, now);
  assert.deepEqual(report.gathered, { 'scrap.1': 14400, 'fish.1': 10800 });
  assert.equal(loaded.miningXp, 14400 * 5);
  assert.equal(loaded.fishingXp, 10800 * 5);
  assert.equal(loaded.pack['scrap.1'], 14400);
  assert.equal(stopGathering(loaded, 'mine'), null);
  assert.equal(startMining(loaded, 2, now), null);
  catchUp(loaded, now + MINING_INTERVAL);
  assert.equal(loaded.pack['scrap.2'], 1);
  assert.equal(loaded.pack['scrap.1'], 14400);
});

test('smithing checks materials and skill before taking any scrap, and a full pack holds the finished piece', () => {
  const s = newShade('Smith', 'staff', 0, 1);
  s.quests = ['learn-smithing'];
  assert.ok(smith(s, 1, 'sword'), 'no scrap');
  s.pack = { 'scrap.2': 4, 'scrap.1': 8, ...fill(PACK_SLOTS - 2) };
  assert.ok(smith(s, 2, 'sword'), 'metal beyond the rank');
  assert.equal(s.pack['scrap.1'], 8);
  assert.equal(s.smithingXp, undefined);
  assert.equal(queueForge(s, 1, 'sword', 1, 0), null);
  assert.equal(s.pack['scrap.1'], 4, 'scrap is paid when the order is placed');
  s.pack['spear@1'] = 1;
  const made: Record<string, number> = {};
  forgeWork(s, 0, 600_000, made);
  assert.equal(s.pack['sword@1'], undefined, 'no room, so the piece waits');
  assert.equal(s.forge?.length, 1);
  delete s.pack['spear@1'];
  forgeWork(s, 600_000, 600_250, made);
  assert.equal(s.pack['sword@1'], 1);
  assert.equal(s.forge, undefined);
  assert.equal(smith(s, 1, 'buckler'), null);
  assert.equal(skillLevel(s.smithingXp), 2);
  assert.equal(smith(s, 2, 'mace'), null);
  assert.equal(s.pack['mace@2'], 1);
  assert.match(equip(s, 'mace@2')!, /Strength 10/);
});

test('GIVEN a legacy save WHEN loaded and respecced THEN owned gear is kept despite stat requirements', () => {
  const s = newShade('Shade', 'bow', 0, 1);
  s.level = 99;
  for (const [key, message] of [['bow@2','Ranged 10'],['staff@2','Magic 10'],['plate@2','Defence 10'],['round@2','Defence 10'],['charm.a3','Attack 12']]) {
    s.pack[key!] = 1;
    assert.ok(equip(s, key!)?.includes(message!));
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

test('GIVEN a full Pack WHEN one weapon of a stack is reinforced THEN it is refused before anything is paid', () => {
  const s = newShade('Smith', 'blade', 0, 1);
  s.quests = ['learn-smithing'];
  s.pack = { ...fill(PACK_SLOTS - 2), 'scrap.1': 10, 'sword@1': 2 };
  assert.equal(slotsUsed(s.pack), PACK_SLOTS);
  const before = structuredClone(s);
  assert.equal(reinforce(s, 'sword@1', 0), 'Your pack is full.');
  assert.deepEqual(s, before);
  // The last sword leaves its slot to the better one, and so does the last of the scrap.
  s.pack['sword@1'] = 1;
  assert.equal(reinforce(s, 'sword@1', 0), null);
  assert.equal(s.pack['sword@1+1'], 1);
  assert.equal(slotsUsed(s.pack), PACK_SLOTS);
  s.pack['sword@1+1'] = 2;
  s.smithingXp = 1e5;
  s.pack['scrap.1'] = 4;
  assert.equal(reinforce(s, 'sword@1+1', 0), null);
  assert.equal(slotsUsed(s.pack), PACK_SLOTS);
});

test('a legacy cart keeps its pending haul while the Pack is full', () => {
  const s = newShade('Miner', 'blade', 0, 1);
  s.mine = { tier: 1, started: 0, struck: 3 };
  s.lastSeen = 2 * MINING_INTERVAL;
  s.pack = { ...fill(PACK_SLOTS - 1), 'scrap.1': 997 };
  catchUp(s, 3 * MINING_INTERVAL);
  assert.equal(s.pack['scrap.1'], 999);
  assert.equal(s.miningXp, 10);
  assert.equal(gatheringBlocked(s, 'mine'), true);
  assert.ok(stopGathering(s, 'mine'));
  delete s.pack['spear@1'];
  catchUp(s, 4 * MINING_INTERVAL);
  assert.equal(s.pack['scrap.1'], 1003, 'three saved pieces and one new piece');
  assert.equal(s.miningXp, 30);
  assert.equal(stopGathering(s, 'mine'), null);
});

test('the first gathering cycle claims the last Pack slot consistently', () => {
  const s = newShade('Gatherer', 'blade', 0, 1);
  s.crossingChapter = 1;
  s.quests = ['learn-fishing'];
  s.pack = fill(PACK_SLOTS - 1);
  startFishing(s, 1, 0);
  startMining(s, 1, 3000);
  const online = structuredClone(s);
  for (let t = 0; t <= 30000; t += 250) catchUp(online, t);
  catchUp(s, 30000);
  assert.deepEqual(s.pack, online.pack);
  assert.equal(s.pack['fish.1'], 3);
  assert.equal(s.pack['scrap.1'], undefined);
});

test('GIVEN a full Pack WHEN Lethe strips the gear and the training returns THEN the same gear can be put on again', () => {
  const s = newShade('Reborn', 'blade', 0, 1);
  s.stats = { a: 20, s: 20, d: 20, r: 1, m: 1 };
  s.purse = 1e6;
  s.pack = fill(PACK_SLOTS);
  Object.assign(s.equip, { weapon: 'sword@2', armor: 'leather@2' });
  assert.equal(drinkLethe(s), null);
  assert.equal(slotsUsed(s.pack), PACK_SLOTS + 2);
  s.stats = { a: 20, s: 20, d: 20, r: 1, m: 1 };
  assert.equal(equip(s, 'sword@2'), null);
  assert.equal(equip(s, 'spear@2'), null, 'an even exchange does not make it worse');
  assert.equal(equip(s, 'leather@2'), null);
  assert.equal(slotsUsed(s.pack), PACK_SLOTS);
  s.pack['spear@1'] = 2;
  assert.equal(equip(s, 'spear@1'), 'Your pack is full.', 'what it replaces needs a slot of its own');
  assert.equal(s.equip.weapon, 'spear@2');
});

/** A shade of every trade whose Pack holds `goods` and enough other gear for `slots` in all. */
function crammed(goods: Record<string, number>, slots: number) {
  const s = newShade('Smith', 'blade', 0, 1);
  s.quests = ['learn-smithing', 'learn-cooking', 'learn-fishing', 'rite'];
  Object.assign(s, { purse: 1e6, level: 99, smithingXp: 1e5, cookingXp: 1e5, fishingXp: 1e5 });
  s.stats.m = 40;
  s.pack = { ...fill(slots - Object.keys(goods).length), ...goods };
  return s;
}

test('GIVEN a Pack that runs over WHEN work swaps one item for another THEN it goes on, and is refused only if it needs a slot', () => {
  const works: [Record<string, number>, (s: ReturnType<typeof crammed>) => string | null, string][] = [
    [{ 'mace@3': 1, 'scrap.3': 9 }, s => reinforce(s, 'mace@3', 0), 'mace@3'],
    [{ 'mace@3': 1, 'scrap.3': 9, essence: 9 }, s => enchant(s, 'mace@3', 'ember', 0), 'mace@3'],
    [{ 'fish.1': 9 }, s => cook(s, 1, 0), ''],
    [{ 'scrap.4': 20, 'food.3': 9 }, s => craftMasterwork(s, 'foundry@4', 0), 'scrap.4'],
    [{ 'scrap.1': 20 }, s => completeErrand(s, 'toll', 0), 'scrap.1']
  ];
  for (const [goods, work, spare] of works) {
    const s = crammed(goods, PACK_SLOTS + 1);
    assert.equal(work(s), null);
    assert.equal(slotsUsed(s.pack), PACK_SLOTS + 1);
    if (!spare) continue;
    // One more of what it takes stays behind, so the result needs a slot of its own.
    const full = crammed({ ...goods, [spare]: goods[spare]! + 1 }, PACK_SLOTS), before = structuredClone(full);
    assert.match(work(full)!, /pack is full|make room/i);
    assert.deepEqual(full, before);
  }
});

test('GIVEN a full Pack and a full stack of food WHEN the last fish is cooked THEN the meal takes the slot it leaves', () => {
  const s = crammed({ 'fish.1': 1, 'food.1': 999 }, PACK_SLOTS);
  assert.equal(cook(s, 1, 0), null);
  assert.deepEqual([s.pack['fish.1'], s.pack['food.1'], slotsUsed(s.pack)], [undefined, 1000, PACK_SLOTS]);
});
