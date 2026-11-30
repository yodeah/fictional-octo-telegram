import { test } from 'node:test';
import assert from 'node:assert/strict';
import { look, news, newItems, seenNow } from '../src/rules/seen.ts';
import { addItem, equip, newShade, removeItem, unequip, type Shade } from '../src/rules/shade.ts';
import { CART_SIZE, MINING_INTERVAL, startMining } from '../src/rules/trades.ts';

const T0 = Date.UTC(2026, 10, 28, 12);
const fresh = () => newShade('Test', 'blade', T0, 42);
const visit = (s: Shade, tab: string, now = T0) => { const seen = look(s, tab, now); if (seen) s.seen = seen; };

test('a drop marks the Pack until the Pack is opened', () => {
  const s = fresh();
  addItem(s.pack, 'scrap.1', 5);
  assert.equal(news(s, T0).pack, false);
  addItem(s.pack, 'round@1');
  visit(s, 'hunt');
  assert.deepEqual(newItems(s), ['round@1']);
  visit(s, 'pack');
  assert.equal(news(s, T0).pack, false);
  assert.equal(look(s, 'pack', T0), null);
});

test('swapping gear is not news, but getting a sold item again is', () => {
  const s = fresh();
  s.stats.d = 10;
  addItem(s.pack, 'round@1');
  visit(s, 'pack');
  assert.equal(equip(s, 'round@1'), null);
  assert.equal(unequip(s, 'shield'), null);
  assert.deepEqual(newItems(s), []);
  removeItem(s.pack, 'round@1');
  visit(s, 'pack');
  visit(s, 'hunt');
  addItem(s.pack, 'round@1');
  assert.deepEqual(newItems(s), ['round@1']);
});

test('another copy of an owned item marks the Pack again', () => {
  const s = fresh();
  addItem(s.pack, 'round@1');
  visit(s, 'pack');
  addItem(s.pack, 'round@1');
  assert.deepEqual(newItems(s), ['round@1']);
});

test('a ready quest and a full cart are marked once', () => {
  const s = fresh();
  delete s.apprenticeship;
  s.kills = 3;
  startMining(s, 1, T0);
  const full = T0 + CART_SIZE * MINING_INTERVAL;
  assert.deepEqual(news(s, full), { hearth: false, quests: false, hunt: true, pack: true, gloam: false });
  visit(s, 'hunt', full);
  visit(s, 'pack', full);
  assert.deepEqual(news(s, full), { hearth: false, quests: false, hunt: false, pack: false, gloam: false });
});

test('the Gloam is marked when it opens; an older save starts with nothing new', () => {
  const s = fresh();
  delete s.apprenticeship;
  Object.assign(s.stats, { a: 30, s: 30, d: 30 });
  assert.equal(news(s, T0).gloam, true);
  visit(s, 'gloam');
  assert.equal(news(s, T0).gloam, false);
  addItem(s.pack, 'round@1');
  s.kills = 3;
  startMining(s, 1, T0);
  s.lastSeen = T0 + CART_SIZE * MINING_INTERVAL;
  delete s.seen;
  s.seen = seenNow(s);
  assert.deepEqual(news(s, s.lastSeen), { hearth: false, quests: false, hunt: false, pack: false, gloam: false });
});

test('a cart that fills while away still marks the Pack on an older save', () => {
  const s = fresh();
  delete s.apprenticeship;
  startMining(s, 1, T0);
  s.seen = seenNow(s);
  assert.equal(news(s, T0 + CART_SIZE * MINING_INTERVAL).pack, true);
});
