import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANTERN_CAP, OFFLINE_CAP, offlineCap } from '../src/rules/farm.ts';
import { buyLantern, LANTERN_LEVEL, LANTERN_PRICE } from '../src/rules/shop.ts';
import { newShade } from '../src/rules/shade.ts';

test("the Ferryman's Lantern is bought once and doubles the offline cap", () => {
  const s = newShade('Ada', 'blade', 0, 7);
  assert.equal(offlineCap(s), OFFLINE_CAP);
  assert.match(buyLantern(s)!, /level/);
  s.level = LANTERN_LEVEL;
  assert.match(buyLantern(s)!, /obols/);
  s.purse = LANTERN_PRICE + 5;
  assert.equal(buyLantern(s), null);
  assert.equal(s.purse, 5);
  assert.equal(offlineCap(s), LANTERN_CAP);
  assert.match(buyLantern(s)!, /already/);
});
