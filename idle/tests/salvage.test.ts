import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fill } from './fill.ts';
import { emptyReport, stow } from '../src/rules/farm.ts';
import { salvageSpares, spares } from '../src/rules/salvage.ts';
import { equip, newShade, PACK_SLOTS, slotsUsed } from '../src/rules/shade.ts';

const armed = () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.equip.weapon = 'sword@2';
  return s;
};

test('identical gear shares a slot, and equipping one leaves the rest stacked', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.pack = { 'sword@1': 11, 'leather@1': 11 };
  assert.equal(slotsUsed(s.pack), 2);
  assert.equal(equip(s, 'sword@1'), null);
  assert.equal(s.pack['sword@1'], 10);
});

test('salvage keeps one of each and anything better than what is worn', () => {
  const s = armed();
  s.pack = { 'axe@1': 5, 'axe@3': 3, 'leather@1': 4, 'sword@2+1': 2, 'charm.a2': 3 };
  assert.deepEqual(spares(s), { 'axe@1': 4 });
  assert.equal(salvageSpares(s), 4);
  assert.deepEqual(s.pack, { 'axe@1': 1, 'axe@3': 3, 'leather@1': 4, 'sword@2+1': 2, 'charm.a2': 3, 'scrap.1': 4 });
});

test('loot is salvaged only when asked, after the first copy', () => {
  const s = armed(), report = emptyReport(1);
  stow(s, 'axe@1', report, 0);
  stow(s, 'axe@1', report, 0);
  assert.equal(s.pack['axe@1'], 2);
  s.salvage = true;
  stow(s, 'axe@1', report, 0);
  assert.equal(s.pack['axe@1'], 2);
  assert.equal(s.pack['scrap.1'], 1);
  assert.equal(report.salvaged, 1);
});

test('GIVEN a full Pack and a full stack of scrap WHEN spares are salvaged THEN they stay until there is a slot for more', () => {
  const s = armed();
  s.pack = { ...fill(PACK_SLOTS - 2), 'axe@1': 3, 'scrap.1': 999 };
  assert.equal(salvageSpares(s), 0);
  assert.equal(s.pack['axe@1'], 3);
  delete s.pack['spear@1'];
  assert.equal(salvageSpares(s), 2);
  assert.deepEqual([s.pack['axe@1'], s.pack['scrap.1'], slotsUsed(s.pack)], [1, 1001, PACK_SLOTS]);
});

test('GIVEN a Pack that runs over WHEN more of a held stack is found THEN it is kept, and only a new kind is sold', () => {
  const s = armed(), report = emptyReport(1);
  s.pack = { ...fill(PACK_SLOTS), 'scrap.1': 5 };
  stow(s, 'scrap.1', report, 0);
  stow(s, 'scrap.2', report, 0);
  assert.equal(s.pack['scrap.1'], 6);
  assert.deepEqual([report.drops, report.sold], [{ 'scrap.1': 1 }, { 'scrap.2': 1 }]);
});
