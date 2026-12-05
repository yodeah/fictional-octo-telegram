import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enemyById } from '../src/rules/enemies.ts';
import { catchUp, startHunt, takeTask, travel } from '../src/rules/farm.ts';
import { locationOf, locationOpen, restoreLocation } from '../src/rules/locations.ts';
import { chapterDone, claimStep, progress, winDuel } from '../src/rules/story.ts';
import { claimCrossing } from '../src/rules/quests.ts';
import { newShade } from '../src/rules/shade.ts';
import { buy, restock, STOCK, stockFor, untilReset, utcDay } from '../src/rules/shop.ts';

const hour = 3600000;
const midnight = Date.UTC(2026, 11, 1);
const forgeEnemy = enemyById('cultist')!;

test('the story opens each destination and travel switches the local hunt', () => {
  const shade = newShade('Test', 'blade', midnight, 1);
  assert.equal(locationOf(shade), 'temple');
  assert.match(travel(shade, 'forge', midnight)!, /Last Crossing/);
  assert.match(startHunt(shade, forgeEnemy, midnight)!, /Travel to the Molten Forge/);
  assert.equal(startHunt(shade, enemyById('shade')!, midnight), null);
  shade.run = { gold: 9, drops: { 'axe@1': 1 } };
  shade.pack['axe@1'] = 1;
  shade.crossingChapter = 2;
  shade.crossingWon = true;
  assert.equal(claimCrossing(shade, 2, midnight), null);
  assert.equal(travel(shade, 'forge', midnight), null);
  assert.equal(shade.hunt, null);
  assert.equal(shade.run, null);
  assert.equal(shade.pack['axe@1'], 1);
  assert.match(travel(shade, 'garden', midnight)!, /Last Ember/);
  assert.match(claimStep(shade, 'ember', 'forge', midnight)!, /not ready/);

  Object.assign(shade, { level: 50, stats: { a: 70, d: 70, s: 70, m: 1, r: 1 } });
  shade.equip.weapon = 'sword@5';
  shade.quests = ['learn-slayer'];
  assert.equal(takeTask(shade, midnight), null);
  assert.equal(enemyById(shade.task!.enemy)!.zone, 'forge');
  assert.equal(startHunt(shade, forgeEnemy, midnight), null);
  catchUp(shade, midnight + hour);
  assert.equal(progress(shade, 'ember').count, 10);
  assert.equal(claimStep(shade, 'ember', 'forge', midnight + hour), null);
  shade.pack['scrap.3'] = 12;
  assert.equal(claimStep(shade, 'ember', 'forge', midnight + hour), null);
  assert.equal(shade.pack['scrap.3'], 2);
  assert.match(claimStep(shade, 'ember', 'forge', midnight + hour)!, /not ready/);
  assert.equal(winDuel(shade, 'ember'), null);
  assert.equal(claimStep(shade, 'ember', 'forge', midnight + hour), null);
  assert.ok(chapterDone(shade, 'ember'));
  assert.ok(claimStep(shade, 'ember', 'forge', midnight + hour));
  assert.equal(travel(shade, 'garden', midnight + hour), null);
  assert.equal(locationOf(shade), 'garden');
  assert.equal(shade.hunt, null);
  assert.equal(travel(shade, 'temple', midnight + hour), null);
});

test('older shades keep their deep hunt and access to their assigned task', () => {
  const shade = newShade('Test', 'blade', midnight, 1);
  delete shade.location;
  shade.hunt = forgeEnemy.id;
  shade.task = { enemy: 'warden', left: 3, total: 10 };
  restoreLocation(shade);
  assert.equal(locationOf(shade), 'forge');
  assert.equal(shade.hunt, forgeEnemy.id);
  assert.equal(locationOpen(shade, 'forge'), true);
  assert.equal(locationOpen(shade, 'garden'), true);
});

test('shops hold separate stock and roll over at their own hour', () => {
  const now = midnight + 7 * hour;
  const shade = newShade('Test', 'blade', now, 1);
  shade.crossingChapter = 3;
  shade.deepestLocation = 'garden';
  shade.purse = 100000;
  assert.match(buy(shade, 'sword@2', now)!, /does not sell/);
  assert.equal(buy(shade, 'hammer@1', now), null);
  assert.equal(travel(shade, 'forge', now), null);
  assert.equal(stockFor(shade)['hammer@1'], STOCK);
  assert.equal(buy(shade, 'hammer@1', now), null);
  assert.equal(buy(shade, 'hammer@2', now), null);
  assert.equal(travel(shade, 'garden', now), null);
  assert.equal(buy(shade, 'charm.m2', now), null);
  assert.equal(untilReset(now, 'temple'), 17 * hour);
  assert.equal(untilReset(now, 'forge'), hour);
  assert.equal(untilReset(now, 'garden'), 9 * hour);
  restock(shade, midnight + 8 * hour);
  assert.equal(stockFor(shade, 'temple')['hammer@1'], STOCK - 1);
  assert.equal(stockFor(shade, 'forge')['hammer@1'], STOCK);
  assert.equal(stockFor(shade, 'forge')['hammer@2'], STOCK);
  assert.equal(stockFor(shade, 'garden')['charm.m2'], STOCK - 1);
  restock(shade, midnight + 16 * hour);
  assert.equal(stockFor(shade, 'garden')['charm.m2'], STOCK);
  assert.equal(stockFor(shade, 'temple')['hammer@1'], STOCK - 1);
});

test('the first local stock records preserve purchases from today’s older unified catalog', () => {
  const now = midnight + 10 * hour;
  const shade = newShade('Test', 'blade', now, 1);
  shade.shop = { day: utcDay(now), stock: { 'sword@1': 2, 'hammer@1': 0, 'hammer@2': 1, 'staff@3': 0 } };
  restock(shade, now);
  assert.equal(stockFor(shade, 'temple')['sword@1'], 2);
  assert.equal(stockFor(shade, 'forge')['hammer@1'], STOCK);
  assert.equal(stockFor(shade, 'forge')['hammer@2'], 1);
  assert.equal(stockFor(shade, 'garden')['staff@3'], 0);
});
