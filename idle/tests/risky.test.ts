import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointsAt } from '../src/rules/curve.ts';
import { enemies } from '../src/rules/enemies.ts';
import { advance, DANGER, fallChance, FALL_FULL, FALL_MAX, huntInfo, SHORE_SECONDS, startHunt, stopHunt } from '../src/rules/farm.ts';
import { combatOf, newShade, spendByPreset, type Shade } from '../src/rules/shade.ts';

const T0 = Date.UTC(2026, 10, 30, 12);

function level5(): Shade {
  const s = newShade('Test', 'blade', T0, 7);
  s.level = 5; s.unspent = pointsAt(5); spendByPreset(s, 'blade');
  s.equip = { weapon: 'sword@1', armor: 'leather@1', shield: null, charm: null };
  return s;
}
const riskyFor = (s: Shade) => enemies.find(e => huntInfo(combatOf(s), e).risky)!;

test('every enemy past the danger line is a risky hunt, never a locked one', () => {
  const s = level5();
  for (const e of enemies) {
    const info = huntInfo(combatOf(s), e);
    assert.equal(info.risky, info.hurtShare > DANGER, e.id);
    assert.equal(info.dangerous, info.risky, e.id);
    assert.equal(info.fall > 0, info.risky, e.id);
  }
  assert.ok(riskyFor(s), 'a level-5 blade has a risky target');
  assert.equal(fallChance(DANGER), .02);
  assert.equal(fallChance(FALL_FULL), .25);
  assert.ok(fallChance(1.5) > .25 && fallChance(1.5) < fallChance(2));
  assert.equal(fallChance(50), FALL_MAX);
});

test('a fall loses the run\'s obols and items, keeps XP and sends the shade to the shore', () => {
  const s = level5();
  s.purse = 1000;
  s.pack['scrap.bronze'] = 3;
  const enemy = riskyFor(s);
  assert.equal(startHunt(s, enemy, T0), null);
  assert.deepEqual(s.run, { gold: 0, drops: {} });
  const xp = s.totalXp;
  const report = advance(s, 6 * 3600, T0 + 6 * 3600e3);
  assert.ok(report.fell, 'six hours at a few percent per kill ends in a fall');
  assert.equal(s.hunt, null);
  assert.equal(s.run, null);
  assert.equal(s.purse, 1000, 'every obol the run won is gone');
  assert.equal(s.pack['scrap.bronze'], 3, 'items from before the run stay');
  assert.equal(Object.keys(s.pack).length, 1, 'items won on the run are gone');
  assert.equal(s.totalXp - xp, report.xp, 'XP is kept');
  assert.equal(s.log[0].kind, 'fall');
  assert.ok(s.shore! > T0 && s.shore! <= T0 + 6 * 3600e3 + SHORE_SECONDS * 1000);
  assert.match(startHunt(s, enemy, s.shore! - 1)!, /shore/);
  assert.equal(startHunt(s, enemies[0], s.shore!), null);
});

test('stopping a risky hunt keeps what it won', () => {
  const s = level5();
  const enemy = riskyFor(s);
  const info = huntInfo(combatOf(s), enemy);
  // Find a roll that survives the first kill.
  for (let seed = 1; ; seed++) {
    s.rng = seed;
    startHunt(s, enemy, T0);
    advance(s, info.cycle + .01, T0 + info.cycle * 1000);
    if (s.hunt) break;
  }
  assert.ok(s.run!.gold > 0);
  const purse = s.purse;
  stopHunt(s);
  assert.equal(s.run, null);
  assert.equal(s.purse, purse);
});

test('risky kills pay a premium so the risk is worth taking', () => {
  const s = level5();
  const safe = Math.max(...enemies.map(e => huntInfo(combatOf(s), e)).filter(i => !i.dangerous).map(i => i.xpPerHour));
  assert.ok(huntInfo(combatOf(s), riskyFor(s)).xpPerHour > safe * 1.2);
});
