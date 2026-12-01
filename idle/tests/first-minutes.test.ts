import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enemyById } from '../src/rules/enemies.ts';
import { advance, FIRST_WEAPON, huntInfo, QUICK_KILLS, shadeHunt, startHunt } from '../src/rules/farm.ts';
import { combatOf, equip, newShade } from '../src/rules/shade.ts';

const foe = enemyById('shade')!;

test('a bare-handed new shade reaches level 2 within a minute and finds a sword', () => {
  const s = newShade('Ada', 'blade', 0, 7);
  assert.equal(startHunt(s, foe, 0), null);
  advance(s, 8, 8_000);
  assert.equal(s.kills, 1);
  assert.equal(s.pack[FIRST_WEAPON], 1);
  advance(s, 52, 60_000);
  assert.ok(s.level >= 2, `level ${s.level}`);
  assert.equal(equip(s, FIRST_WEAPON), null);
});

test('the head start ends after the first kills and changes no odds of danger', () => {
  const s = newShade('Ada', 'blade', 0, 7);
  const full = huntInfo(combatOf(s), foe), quick = shadeHunt(s, foe);
  assert.ok(quick.cycle <= 8 && full.cycle > 30);
  assert.equal(quick.hurtShare, full.hurtShare);
  startHunt(s, foe, 0);
  advance(s, QUICK_KILLS * 8, QUICK_KILLS * 8_000);
  assert.equal(s.kills, QUICK_KILLS);
  assert.equal(shadeHunt(s, foe).cycle, huntInfo(combatOf(s), foe).cycle);
  advance(s, 8, (QUICK_KILLS + 1) * 8_000);
  assert.equal(s.kills, QUICK_KILLS);
});
