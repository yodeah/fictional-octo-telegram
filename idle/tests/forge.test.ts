import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeErrand, errandOffered, errandReady, errands, FORGE_QUEUE_QUEST } from '../src/rules/errands.ts';
import { advance, catchUp } from '../src/rules/farm.ts';
import { news, look } from '../src/rules/seen.ts';
import { copyShade, newShade, type Shade } from '../src/rules/shade.ts';
import { cancelForge, FORGE_BATCH, forgeBlocked, forgeDefault, forgeSeconds, forgeSlots, queueForge, skillLevel, swapForge } from '../src/rules/trades.ts';
import { fill } from './fill.ts';

const DAY = 86400000;
const smithAt = (now = 0): Shade => {
  const s = newShade('Smith', 'blade', now, 3);
  s.quests = ['learn-smithing'];
  s.crossingChapter = 1;
  s.pack = { 'scrap.1': 60 };
  return s;
};
const SWORD_MS = forgeSeconds(1) * 1000;

test('GIVEN a forge order WHEN it is placed THEN scrap is paid up front and pieces arrive one at a time', () => {
  const s = smithAt();
  assert.equal(queueForge(s, 1, 'sword', 3, 0), null);
  assert.equal(s.pack['scrap.1'], 60 - 12);
  assert.equal(s.forge![0]!.nextAt, SWORD_MS);
  const report = catchUp({ ...s, lastSeen: 0 }, SWORD_MS - 1);
  assert.equal(report.forged?.['sword@1'] ?? 0, 0, 'not before its time');
  advance(s, SWORD_MS / 1000, SWORD_MS);
  assert.equal(s.pack['sword@1'], 1);
  assert.equal(s.smithingXp, 20);
  assert.equal(s.forge![0]!.made, 1);
  advance(s, 2 * SWORD_MS / 1000, 3 * SWORD_MS);
  assert.equal(s.pack['sword@1'], 3);
  assert.equal(s.forge, undefined, 'a finished order leaves the queue');
  assert.match(s.log[0]!.text, /Finished 3 × /);
});

test('the forge works while hunting and while away', () => {
  const s = smithAt();
  s.hunt = 'shade';
  assert.equal(queueForge(s, 1, 'sword', FORGE_BATCH, 0), null);
  const report = catchUp(s, 3600_000);
  assert.equal(report.forged?.['sword@1'], FORGE_BATCH);
  assert.equal(s.smithingXp, 20 * FORGE_BATCH);
  assert.equal(s.forge, undefined);
});

test('GIVEN the Second Anvil WHEN orders are queued THEN one or two are held and run in order', () => {
  const s = smithAt();
  s.pack['scrap.1'] = 200;
  assert.equal(forgeSlots(s), 1);
  assert.equal(queueForge(s, 1, 'sword', 2, 0), null);
  assert.match(queueForge(s, 1, 'buckler', 1, 0)!, /busy/);
  assert.equal(s.pack['scrap.1'], 192, 'a refused order costs nothing');
  s.quests!.push(FORGE_QUEUE_QUEST);
  assert.equal(forgeSlots(s), 2);
  assert.equal(queueForge(s, 1, 'buckler', 2, 5000), null);
  assert.equal(s.forge![1]!.nextAt, undefined, 'waits for the first');
  assert.match(queueForge(s, 1, 'mace', 1, 0)!, /busy/);
  advance(s, 2 * SWORD_MS / 1000, 2 * SWORD_MS);
  assert.equal(s.pack['sword@1'], 2);
  assert.equal(s.forge![0]!.type, 'buckler');
  assert.equal(s.forge![0]!.nextAt, 2 * SWORD_MS + SWORD_MS, 'the next order starts the moment the last piece lands');
  advance(s, 2 * SWORD_MS / 1000, 4 * SWORD_MS);
  assert.equal(s.pack['buckler@1'], 2);
});

test('orders are validated before anything is taken', () => {
  const s = smithAt();
  assert.ok(queueForge(s, 1, 'sword', 0, 0));
  assert.ok(queueForge(s, 1, 'sword', FORGE_BATCH + 1, 0));
  assert.ok(queueForge(s, 1, 'sword', 1.5, 0));
  assert.ok(queueForge(s, 2, 'sword', 1, 0), 'beyond the rank');
  s.pack['scrap.1'] = 7;
  assert.match(queueForge(s, 1, 'sword', 2, 0)!, /Needs 8/);
  assert.equal(s.pack['scrap.1'], 7);
  assert.equal(s.forge, undefined);
  delete s.quests;
  assert.match(queueForge(s, 1, 'sword', 1, 0)!, /Anvil/);
});

test('GIVEN two orders WHEN one is cancelled THEN unmade scrap returns and the next starts', () => {
  const s = smithAt();
  s.quests!.push(FORGE_QUEUE_QUEST);
  queueForge(s, 1, 'sword', 5, 0);
  queueForge(s, 1, 'buckler', 1, 0);
  advance(s, 2 * SWORD_MS / 1000, 2 * SWORD_MS);
  assert.equal(s.pack['scrap.1'], 60 - 24);
  assert.equal(cancelForge(s, 0, 2 * SWORD_MS + 1000), null);
  assert.equal(s.pack['scrap.1'], 60 - 24 + 12, 'three pieces unmade');
  assert.equal(s.pack['sword@1'], 2, 'what was made is kept');
  assert.equal(s.forge![0]!.type, 'buckler');
  assert.equal(s.forge![0]!.nextAt, 2 * SWORD_MS + 1000 + SWORD_MS);
  assert.ok(cancelForge(s, 4, 0));
  assert.equal(cancelForge(s, 0, 0), null);
  assert.equal(s.forge, undefined);
  assert.equal(s.pack['scrap.1'], 60 - 24 + 12 + 4);
});

test('GIVEN two orders WHEN they are swapped THEN the piece in hand starts over and made pieces stay', () => {
  const s = smithAt();
  s.quests!.push(FORGE_QUEUE_QUEST);
  queueForge(s, 1, 'sword', 5, 0);
  queueForge(s, 1, 'buckler', 2, 0);
  advance(s, 2 * SWORD_MS / 1000, 2 * SWORD_MS);
  const scrap = s.pack['scrap.1'], at = 2 * SWORD_MS + 1000;
  assert.equal(swapForge(s, at), null);
  assert.deepEqual(s.forge!.map(o => [o.type, o.qty, o.made]), [['buckler', 2, 0], ['sword', 5, 2]]);
  assert.equal(s.forge![0]!.nextAt, at + s.forge![0]!.ms);
  assert.equal(s.forge![1]!.nextAt, undefined);
  assert.equal(s.pack['scrap.1'], scrap);
  assert.equal(s.pack['sword@1'], 2);
  assert.equal(swapForge(s, at), null, 'and back again');
  assert.equal(s.forge![0]!.nextAt, at + SWORD_MS, 'the sword in hand starts from the beginning');
  assert.equal(swapForge(s, at), null);
  advance(s, 60, at + 60_000);
  assert.equal(s.pack['buckler@1'], 2);
  assert.equal(s.pack['sword@1'], 3, 'the order moved back carries on after the first is done');
});

test('GIVEN swapped orders WHEN one is cancelled THEN the picked order is refunded', () => {
  const s = smithAt();
  s.quests!.push(FORGE_QUEUE_QUEST);
  queueForge(s, 1, 'sword', 5, 0);
  queueForge(s, 1, 'buckler', 2, 0);
  advance(s, SWORD_MS / 1000, SWORD_MS);
  swapForge(s, SWORD_MS);
  assert.equal(cancelForge(s, 1, SWORD_MS), null);
  assert.equal(s.pack['scrap.1'], 60 - 28 + 16, 'four unmade swords');
  assert.equal(s.forge![0]!.type, 'buckler');
});

test('one order or none cannot be swapped', () => {
  const s = smithAt();
  assert.ok(swapForge(s, 0));
  queueForge(s, 1, 'sword', 2, 0);
  const before = JSON.stringify(s);
  assert.ok(swapForge(s, 1000));
  assert.equal(JSON.stringify(s), before);
});

test('GIVEN a full Pack WHEN the anvil waits THEN no time is banked and the Workshop is marked', () => {
  const s = smithAt();
  s.pack = { 'scrap.1': 9, ...fill(32 - 1) };
  queueForge(s, 1, 'sword', 2, 0);
  s.seen = { items: {} };
  advance(s, 600, 600_000);
  assert.equal(s.pack['sword@1'], undefined);
  assert.equal(forgeBlocked(s), true);
  assert.equal(news(s).workshop, true);
  assert.deepEqual(Object.keys(look(s, 'workshop') ?? {}).includes('forge'), true);
  s.seen = look(s, 'workshop')!;
  assert.equal(news(s).workshop, false);
  delete s.pack['spear@1'];
  advance(s, 1, 601_000);
  assert.equal(s.pack['sword@1'], 1);
  assert.ok(s.forge![0]!.nextAt! > 601_000, 'the second piece starts after the first lands, not from the wait');
  assert.equal(forgeBlocked(s), false);
});

test('GIVEN a forge queue WHEN saved, loaded and caught up offline THEN it carries on', () => {
  const s = smithAt();
  queueForge(s, 1, 'sword', 4, 0);
  const loaded = JSON.parse(JSON.stringify(s)) as Shade;
  catchUp(loaded, 2.5 * SWORD_MS);
  assert.equal(loaded.pack['sword@1'], 2);
  assert.equal(loaded.forge![0]!.made, 2);
  assert.equal(loaded.forge![0]!.nextAt, 3 * SWORD_MS);
});

test('The Second Anvil comes up after two days and needs iron and ranks', () => {
  const s = smithAt();
  const quest = errands.find(e => e.id === FORGE_QUEUE_QUEST)!;
  s.crossingChapter = 1;
  s.lastSeen = DAY + 1;
  assert.equal(errandOffered(s, quest), false, 'not on the first day');
  s.lastSeen = 2 * DAY;
  assert.equal(errandOffered(s, quest), true);
  assert.equal(errandReady(s, quest), false);
  s.miningXp = 40; s.smithingXp = 40;
  assert.equal(skillLevel(s.smithingXp), 2);
  s.pack['scrap.2'] = 8;
  assert.equal(errandReady(s, quest), true);
  assert.equal(completeErrand(s, FORGE_QUEUE_QUEST, 0), null);
  assert.equal(forgeSlots(s), 2);
  assert.equal(s.pack['scrap.2'], undefined);
});

/** A rank 8 smith with a few scrap of each of the metals given. */
const master = (...tiers: number[]): Shade => {
  const s = smithAt();
  s.smithingXp = 40 * 7 ** 2;
  s.pack = Object.fromEntries(tiers.map(tier => [`scrap.${tier}`, 4]));
  return s;
};

test('with no order remembered the form takes the best metal there is scrap for', () => {
  assert.deepEqual(forgeDefault(smithAt()), { tier: 1, type: 'sword' });
  assert.deepEqual(forgeDefault(master(1, 3, 5)), { tier: 5, type: 'sword' });
  const short = master(2, 6);
  short.pack['scrap.6'] = 3;
  assert.deepEqual(forgeDefault(short), { tier: 2, type: 'sword' }, 'not enough for one piece');
  assert.deepEqual(forgeDefault(master()), { tier: 8, type: 'sword' }, 'no scrap: the best of its rank');
});

test('the pattern follows the weapon in hand when the anvil can make it', () => {
  const s = master(1, 3);
  s.equip.weapon = 'mace@2+3';
  assert.deepEqual(forgeDefault(s), { tier: 3, type: 'mace' });
  s.equip.weapon = 'trident@3';
  assert.deepEqual(forgeDefault(s), { tier: 3, type: 'sword' });
  // Widow's edge is a learned pattern that starts at grave-steel and takes double scrap.
  s.equip.weapon = 'widow@3';
  s.quests!.push('blade');
  assert.deepEqual(forgeDefault(s), { tier: 1, type: 'sword' }, '4 grave-steel is not enough for it');
  s.pack['scrap.3'] = 8;
  assert.deepEqual(forgeDefault(s), { tier: 3, type: 'widow' });
});

test('an order is remembered, and the form opens on it even with no scrap left', () => {
  const s = master(1, 8);
  assert.equal(queueForge(s, 8, 'buckler', 1, 0), null);
  assert.deepEqual(s.lastOrder, { type: 'buckler', tier: 8 });
  assert.deepEqual(forgeDefault(s), { tier: 8, type: 'buckler' });
  assert.match(queueForge(s, 1, 'sword', 1, 0)!, /busy/);
  assert.deepEqual(s.lastOrder, { type: 'buckler', tier: 8 }, 'a refused order is not remembered');
  cancelForge(s, 0, 0);
  assert.deepEqual(forgeDefault(JSON.parse(JSON.stringify(s))), { tier: 8, type: 'buckler' }, 'it is kept in the save');
});

test('a remembered metal above the rank is not used', () => {
  const s = smithAt();
  s.lastOrder = { type: 'mace', tier: 8 };
  assert.deepEqual(forgeDefault(s), { tier: 1, type: 'sword' });
});

test('GIVEN one forge order WHEN its cancel is copied onto the running shade THEN it stays cancelled', () => {
  const s = smithAt();
  assert.equal(queueForge(s, 1, 'sword', 2, 0), null);
  // As the session does: change a copy, then copy it back onto the object the game holds.
  const next = structuredClone(s);
  assert.equal(cancelForge(next, 0, 1000), null);
  copyShade(s, next);
  assert.ok(!('forge' in s), 'the deleted field is gone');
  assert.deepEqual(s, next);
  advance(s, 10 * SWORD_MS / 1000, 10 * SWORD_MS);
  assert.equal(s.pack['sword@1'], undefined, 'nothing comes off a cancelled order');
  assert.equal(s.pack['scrap.1'], 60);
});
