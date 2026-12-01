import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyReport, stow } from '../src/rules/farm.ts';
import { salvageSpares, spares } from '../src/rules/salvage.ts';
import { equip, newShade, slotsUsed } from '../src/rules/shade.ts';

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
