import { test } from 'node:test';
import { fill } from './fill.ts';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { enemyFighter, lineup, shadeFighter } from '../src/rules/build.ts';
import { pointsAt } from '../src/rules/curve.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { runBout, type SimApi } from '../src/rules/arena/index.ts';
import { challengeTollkeeper, claimCrossing } from '../src/rules/quests.ts';
import { FERRY_CHARM } from '../src/rules/gear.ts';
import { readShade } from '../src/rules/saveSafe.ts';
import { equip, newShade, PACK_SLOTS, spendByPreset } from '../src/rules/shade.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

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

test('each challenge of the Tollkeeper is a new bout, counted across reloads', () => {
  const s = newShade('Ada', 'staff', 0, 1);
  assert.equal(challengeTollkeeper(s), null);
  s.crossingChapter = 2;
  // A save from before the count has none, so its first try is the bout everyone had.
  assert.equal(s.crossingTries, undefined);
  assert.equal(challengeTollkeeper(s), 6210);
  const restored = readShade(JSON.stringify(s))!;
  assert.equal(challengeTollkeeper(restored), 6211);
  assert.equal(challengeTollkeeper(restored), 6212);
  restored.crossingWon = true;
  assert.equal(challengeTollkeeper(restored), null);
  assert.equal(restored.crossingTries, 3);
});

test('a level 6 staff shade who loses to the Tollkeeper can win on a later try', () => {
  const s = newShade('Ada', 'staff', 0, 1);
  s.level = 6;
  s.unspent = pointsAt(6);
  spendByPreset(s, 'staff');
  s.equip = { weapon: 'staff@1', shield: null, armor: 'robes@1', charm: null };
  s.crossingChapter = 2;
  const keeper = enemyFighter(enemyById('reaver')!);
  const slots = lineup(shadeFighter(s), keeper);
  const results = Array.from({ length: 10 }, () => runBout(sim, slots, challengeTollkeeper(s)!, 'temple'));
  // The first try is the loss the playtest saw.
  assert.equal(results[0], 1);
  assert.ok(results.includes(0), String(results));
});
