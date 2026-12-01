import { test } from 'node:test';
import { fill } from './fill.ts';
import assert from 'node:assert/strict';
import { claimCrossing } from '../src/rules/quests.ts';
import { FERRY_CHARM } from '../src/rules/gear.ts';
import { equip, newShade, PACK_SLOTS } from '../src/rules/shade.ts';

test('the crossing preserves turn-ins across reloads and pays each chapter once', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  assert.ok(claimCrossing(s, 0, 0));
  s.kills = 3;
  assert.equal(claimCrossing(s, 0, 1), null);
  const restored: typeof s = JSON.parse(JSON.stringify(s));
  assert.ok(claimCrossing(restored, 0, 2));
  assert.ok(claimCrossing(restored, 1, 2));
  restored.pack['buckler@1'] = 1;
  assert.equal(claimCrossing(restored, 1, 2), null);
  assert.equal(restored.pack['buckler@1'], undefined);
  assert.ok(claimCrossing(restored, 2, 3));
  restored.crossingWon = true;
  restored.pack = fill(PACK_SLOTS);
  assert.ok(claimCrossing(restored, 2, 3));
  assert.equal(restored.purse, 175);
  delete restored.pack['spear@1'];
  assert.equal(claimCrossing(restored, 2, 4), null);
  assert.ok(claimCrossing(restored, 2, 5));
  assert.equal(restored.purse, 325);
  assert.equal(equip(restored, FERRY_CHARM), null);
});
