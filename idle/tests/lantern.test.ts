import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catchUp, LANTERN_CAP, OFFLINE_CAP, offlineCap, startHunt } from '../src/rules/farm.ts';
import { buyLantern, LANTERN_LEVEL, LANTERN_PRICE } from '../src/rules/shop.ts';
import { newShade } from '../src/rules/shade.ts';
import { enemyById } from '../src/rules/enemies.ts';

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

test('away 40 h, a shade with the Lantern hunts all 40 h and one without stops at 24', () => {
  const run = (lantern: boolean) => {
    const s = newShade('Ada', 'blade', 0, 7);
    if (lantern) s.lantern = true;
    s.kills = 20; // past the head start
    assert.equal(startHunt(s, enemyById('shade')!, 0), null);
    s.lastSeen = 0;
    catchUp(s, 40 * 3600 * 1000);
    return s.kills - 20;
  };
  const without = run(false), withLantern = run(true);
  assert.ok(without > 0);
  assert.ok(Math.abs(withLantern / without - 40 / 24) < .1, `${withLantern} vs ${without}`);
});
