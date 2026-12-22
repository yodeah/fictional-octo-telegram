import { test } from 'node:test';
import { fill } from './fill.ts';
import assert from 'node:assert/strict';
import { look, news, newItems, seenNow } from '../src/rules/seen.ts';
import { addItem, equip, newShade, removeItem, unequip, PACK_SLOTS, type Shade } from '../src/rules/shade.ts';
import { startMining } from '../src/rules/trades.ts';
import { startFishing } from '../src/rules/supplies.ts';

const T0 = Date.UTC(2026, 10, 28, 12);
const fresh = () => newShade('Test', 'blade', T0, 42);
const visit = (s: Shade, tab: string) => { const seen = look(s, tab); if (seen) s.seen = seen; };

test('a drop marks the Pack until the Pack is opened', () => {
  const s = fresh();
  addItem(s.pack, 'scrap.1', 5);
  assert.equal(news(s).pack, false);
  addItem(s.pack, 'round@1');
  visit(s, 'hunt');
  assert.deepEqual(newItems(s), ['round@1']);
  visit(s, 'pack');
  assert.equal(news(s).pack, false);
  assert.equal(look(s, 'pack'), null);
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

test('a ready quest and blocked gathering mark their own screens once', () => {
  const s = fresh();
  delete s.apprenticeship;
  s.kills = 3;
  startMining(s, 1, T0);
  startFishing(s, 1, T0);
  Object.assign(s.pack, fill(PACK_SLOTS));
  assert.deepEqual(news(s), { workshop: true, quests: false, hunt: true, pack: true, catacombs: false, gloam: false });
  visit(s, 'hunt');
  visit(s, 'pack');
  assert.deepEqual(news(s), { workshop: true, quests: false, hunt: false, pack: false, catacombs: false, gloam: false });
  visit(s, 'workshop');
  assert.equal(news(s).workshop, false);
});

test('the Gloam is marked when it opens; an older save starts with nothing new', () => {
  const s = fresh();
  delete s.apprenticeship;
  Object.assign(s.stats, { a: 30, s: 30, d: 30 });
  assert.equal(news(s).gloam, true);
  visit(s, 'gloam');
  assert.equal(news(s).gloam, false);
  addItem(s.pack, 'round@1');
  s.kills = 3;
  startMining(s, 1, T0);
  delete s.seen;
  s.seen = seenNow(s);
  assert.deepEqual(news(s), { workshop: false, quests: false, hunt: false, pack: false, catacombs: false, gloam: false });
});

test('a paused gathering job can be marked again after it resumes', () => {
  const s = fresh();
  delete s.apprenticeship;
  startMining(s, 1, T0);
  Object.assign(s.pack, fill(PACK_SLOTS));
  visit(s, 'workshop');
  removeItem(s.pack, 'spear@1');
  visit(s, 'hunt');
  addItem(s.pack, 'spear@1');
  assert.equal(news(s).workshop, true);
});
