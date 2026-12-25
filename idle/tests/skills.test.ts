import { test } from 'node:test';
import { forgeNow as smith } from './fill.ts';
import assert from 'node:assert/strict';
import { shadeFighter } from '../src/rules/build.ts';
import { combatant } from '../src/rules/combat.ts';
import { pointsAt } from '../src/rules/curve.ts';
import { enchant, enchantPlan } from '../src/rules/enchant.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { completeErrand, errandReady, errands } from '../src/rules/errands.ts';
import { advance, catchUp, huntInfo, QUICK_KILLS, shadeHunt, startHunt, stopHunt, takeTask } from '../src/rules/farm.ts';
import { item, itemName, slotOf, stacks, weapons, withEnchant, withPlus } from '../src/rules/gear.ts';
import { combatOf, newShade, spendByPreset, type Shade } from '../src/rules/shade.ts';
import { sutlers } from '../src/rules/shop.ts';
import { buyWare, skipTask, slayerLevel } from '../src/rules/slayer.ts';
import { cook, currentMeal, FISHING_INTERVAL, FED_SHARE, FOOD_HEAL, hasMeals, nextMealNote, rationHeal, setRations, startFishing } from '../src/rules/supplies.ts';
import { claimCrossing } from '../src/rules/quests.ts';
import { news } from '../src/rules/seen.ts';
import { claimApprenticeship, skillOpen } from '../src/rules/skillUnlocks.ts';
import { MINING_INTERVAL, recipes, reinforce, startMining } from '../src/rules/trades.ts';

const T0 = Date.UTC(2026, 10, 30, 12);

function shadeAt(level: number): Shade {
  const s = newShade('Test', 'blade', T0, 11);
  s.quests = ['learn-smithing', 'learn-fishing', 'learn-cooking', 'learn-slayer'];
  s.level = level; s.unspent = pointsAt(level); spendByPreset(s, 'blade');
  s.equip = { weapon: 'sword@1', armor: 'leather@1', shield: 'round@1', charm: null };
  return s;
}

test('new shades earn their trade access through the crossing and apprenticeships', () => {
  const s = newShade('Test', 'blade', T0, 3);
  assert.equal(skillOpen(s, 'magic'), true);
  assert.match(startMining(s, 1, T0)!, /Sound the landing/);
  assert.ok(claimApprenticeship(s, 'smithing', T0));
  assert.ok(startFishing(s, 1, T0));
  assert.ok(cook(s, 1, T0));
  assert.ok(takeTask(s, T0));
  s.kills = 3;
  assert.equal(claimCrossing(s, 0, T0), null);
  assert.equal(startMining(s, 1, T0), null);
  catchUp(s, T0 + 4 * MINING_INTERVAL);
  assert.ok(smith(s, 1, 'buckler'), 'collecting a cart alone cannot open the forge');
  assert.equal(news(s).quests, true);
  assert.equal(claimApprenticeship(s, 'smithing', T0), null);
  assert.ok(claimApprenticeship(s, 'smithing', T0), 'claim is one-time');
  assert.equal(smith(s, 1, 'buckler'), null);
  assert.equal(claimApprenticeship(s, 'fishing', T0), null);
  assert.equal(startFishing(s, 1, T0 + 4 * MINING_INTERVAL), null);
  const later = T0 + 4 * MINING_INTERVAL + FISHING_INTERVAL;
  catchUp(s, later);
  assert.equal(claimApprenticeship(s, 'cooking', later), null);
  assert.equal(cook(s, 1, later), null);
  assert.ok(claimApprenticeship(s, 'slayer', later));
  assert.equal(claimCrossing(s, 1, later), null);
  assert.equal(claimApprenticeship(s, 'slayer', later), null);
  assert.equal(takeTask(s, later), null);
  const saved = JSON.parse(JSON.stringify(s)) as Shade;
  assert.equal(skillOpen(saved, 'slayer'), true);
  assert.equal(skillOpen(saved, 'smithing'), true);
});

test('older shades keep their trade access without quest flags', () => {
  const s = newShade('Old save', 'blade', T0, 3);
  delete s.apprenticeship;
  for (const id of ['mining', 'smithing', 'fishing', 'cooking', 'slayer'] as const) {
    assert.equal(skillOpen(s, id), true);
  }
  assert.equal(startMining(s, 1, T0), null);
  assert.equal(startFishing(s, 1, T0), null);
  assert.equal(takeTask(s, T0), null);
});

test('GIVEN a fishing line WHEN time passes offline THEN fish arrive and cooking turns them into food', () => {
  const s = newShade('Test', 'blade', T0, 3);
  s.quests = ['learn-fishing', 'learn-cooking'];
  assert.ok(startFishing(s, 2, T0));
  assert.equal(startFishing(s, 1, T0), null);
  catchUp(s, T0 + FISHING_INTERVAL * 100);
  assert.equal(s.pack['fish.1'], 100);
  assert.equal(cook(s, 1, T0), null);
  assert.equal(s.pack['fish.1'], undefined);
  assert.ok(s.pack['food.1']! > 0 && s.pack['food.1']! < 100, 'some burn at rank 1');
  assert.equal(s.cookingXp, 6 * s.pack['food.1']!);
  assert.ok(stacks('food.1') && !slotOf('food.1'));
});

test("GIVEN a chosen meal WHEN a hunt starts THEN one is eaten and closes part of every kill's wounds", () => {
  const s = shadeAt(20);
  const easy = enemyById('shade')!;
  const plain = huntInfo(combatOf(s), easy), fed = huntInfo(combatOf(s), easy, undefined, { heal: FOOD_HEAL[8]! * FED_SHARE });
  assert.ok(fed.rest < plain.rest && fed.killsPerHour > plain.killsPerHour);
  s.pack['food.8'] = 3;
  assert.equal(setRations(s, 8), null);
  assert.equal(startHunt(s, easy, T0), null);
  assert.equal(s.pack['food.8'], 2, 'one meal for the hunt');
  assert.equal(s.fed, 8);
  advance(s, 3600, T0 + 3600_000);
  assert.equal(s.pack['food.8'], 2, 'no more food eaten while it runs');
  assert.equal(startHunt(s, enemyById('shade')!, T0 + 3600_000), null);
  assert.equal(s.pack['food.8'], 2, 'switching targets keeps the meal');
  stopHunt(s);
  assert.equal(s.fed, null);
  assert.equal(startHunt(s, easy, T0 + 7200_000), null);
  assert.equal(s.pack['food.8'], 1, 'a new hunt eats again');
});

test('with no food left a hunt still starts, unfed', () => {
  const s = shadeAt(20);
  s.pack['food.2'] = 1; setRations(s, 2); s.pack['food.2'] = 0;
  delete s.pack['food.2'];
  assert.equal(startHunt(s, enemyById('shade')!, T0), null);
  assert.equal(s.fed ?? null, null);
});

test('GIVEN a current meal WHEN the next choice changes THEN the current one lasts until the hunt ends', () => {
  const s = shadeAt(20);
  const first = enemyById('shade')!;
  s.pack['food.1'] = 1;
  s.pack['food.2'] = 2;
  assert.equal(startHunt(s, first, T0), null);
  assert.equal(currentMeal(s), 'none, this hunt is unfed');
  setRations(s, 1);
  assert.match(nextMealNote(s), /switch targets, or stop and start again/);
  stopHunt(s);
  assert.equal(currentMeal(s), 'none, no hunt is running');
  startHunt(s, first, T0);
  assert.equal(s.pack['food.1'], undefined, 'the last piece is eaten');
  assert.equal(currentMeal(s), 'Ash minnow, +13 life a kill');
  assert.match(nextMealNote(s), /^Out of Ash minnow\..* This hunt keeps its meal\.$/);
  setRations(s, 2);
  assert.match(nextMealNote(s), /waits until this hunt ends/);
  startHunt(s, first, T0);
  assert.equal(s.fed, 1, 'the first meal keeps healing');
  assert.equal(rationHeal(s), FOOD_HEAL[1]! * FED_SHARE);
  assert.equal(s.pack['food.2'], 2);
  setRations(s, null);
  assert.equal(nextMealNote(s), 'No food will be eaten when a hunt starts. This hunt keeps its meal.');
  stopHunt(s);
  startHunt(s, first, T0);
  assert.equal(s.fed ?? null, null, 'eat nothing holds for the next start');
  assert.equal(s.pack['food.2'], 2);
});

test('an older save with a running hunt and no meal field is shown as unfed, then eats on a switch', () => {
  const s = shadeAt(20);
  s.hunt = 'shade';
  s.rations = 1;
  s.pack['food.1'] = 2;
  delete s.fed;
  assert.ok(hasMeals(s));
  assert.equal(currentMeal(s), 'none, this hunt is unfed');
  assert.equal(rationHeal(s), 0);
  assert.equal(startHunt(s, enemyById('shade')!, T0), null);
  assert.equal(s.pack['food.1'], 1);
  assert.equal(s.fed, 1);
});

test('GIVEN a slayer task WHEN kills are made THEN they count, pay points and essence and gate enemies', () => {
  const s = shadeAt(15);
  assert.ok(startHunt(s, enemyById('lurker')!, T0), 'Slayer 3 enemy is locked');
  assert.equal(takeTask(s, T0), null);
  assert.ok(takeTask(s, T0));
  const target = enemyById(s.task!.enemy)!;
  assert.ok(!target.slayer);
  assert.ok(skipTask(s), 'no points yet');
  assert.equal(startHunt(s, target, T0), null);
  const total = s.task!.total;
  const report = advance(s, 3 * 3600, T0 + 3 * 3600_000);
  assert.equal(s.task, null);
  assert.equal(report.tasks, 1);
  assert.ok(s.slayerPoints! > 0 && s.pack.essence! >= 2);
  assert.ok(s.slayerXp! > 0 && report.kills > total, 'hunting goes on after the task');
  s.slayerPoints = 100;
  assert.ok(buyWare(s, 'lash@3'), 'needs Slayer 8');
  s.slayerXp = 50 * 7 ** 2;
  assert.equal(slayerLevel(s.slayerXp), 8);
  assert.equal(buyWare(s, 'lash@3'), null);
  assert.equal(s.slayerPoints, 55);
});

test('the Gaoler’s hood only counts against the task', () => {
  const s = shadeAt(10);
  s.kills = QUICK_KILLS;
  s.equip.charm = 'charm.hood';
  const e = enemyById('shade')!;
  assert.equal(shadeHunt(s, e).ttk, huntInfo({ ...combatOf(s), hood: false }, e).ttk);
  s.task = { enemy: e.id, left: 5, total: 5 };
  assert.ok(shadeHunt(s, e).ttk < huntInfo(combatOf(s), e).ttk);
});

test('quests need ranks and goods, then teach the Workshop their weapon', () => {
  const s = shadeAt(30);
  const supper = errands.find(e => e.id === 'supper')!;
  s.pack = { 'food.1': 5, 'food.2': 3, 'scrap.2': 8 };
  assert.ok(completeErrand(s, 'supper', T0), 'ranks missing');
  s.fishingXp = s.cookingXp = s.smithingXp = 1000;
  assert.ok(errandReady(s, supper));
  assert.ok(!recipes(s, 2).some(r => r.type === 'cleaver'));
  assert.equal(completeErrand(s, 'supper', T0), null);
  assert.ok(completeErrand(s, 'supper', T0), 'only once');
  assert.equal(s.pack['cleaver@2'], 1);
  assert.equal(s.pack['food.1'], undefined);
  assert.ok(!recipes(s, 1).some(r => r.type === 'cleaver'), 'not below its metal');
  assert.equal(smith(s, 2, 'cleaver'), null);
  assert.equal(s.pack['cleaver@2'], 2);
  assert.equal(s.pack['scrap.2'], undefined);
});

test('every quest and Slayer weapon parses, is not sold, and hits harder than its base in both models', () => {
  for (const e of errands) assert.ok(!e.weapon || item(e.weapon), e.id);
  const stats = { a: 40, s: 40, d: 40, r: 40, m: 1 };
  for (const [type, w] of Object.entries(weapons)) {
    if (!w.base) continue;
    assert.ok(!Object.values(sutlers).some(shop => shop.items.some(k => k.startsWith(`${type}@`))), type);
    const load = (k: string) => ({ weapon: `${k}@3`, armor: null, shield: null, charm: null });
    assert.ok(combatant(30, stats, load(type)).base > combatant(30, stats, load(w.base)).base, type);
    const s = shadeAt(30);
    const arena = (k: string) => { s.equip = load(k); return shadeFighter(s).entry; };
    assert.equal(arena(type).weapon, w.base);
    assert.ok(arena(type).stats.power[w.style] > arena(w.base).stats.power[w.style], type);
  }
});

test('enchanting is locked until the rite, costs resources, and survives reinforcement', () => {
  const s = shadeAt(30);
  s.stats.m = 30;
  s.pack = { essence: 20, 'scrap.3': 20, 'sword@3': 1 };
  s.purse = 5000;
  assert.equal(typeof enchantPlan(s, 'sword@3', 'ember'), 'string');
  s.quests!.push('rite');
  assert.equal(typeof enchantPlan(s, 'sword@2', 'ember'), 'string');
  assert.equal(enchant(s, 'sword@3', 'ember', T0), null);
  assert.equal(s.pack['sword@3~ember'], 1);
  assert.deepEqual([s.pack.essence, s.pack['scrap.3'], s.purse], [15, 17, 4100]);
  s.smithingXp = 1000;
  assert.equal(reinforce(s, 'sword@3~ember', T0), null);
  assert.equal(s.pack['sword@3+1~ember'], 1);
  assert.equal(itemName('sword@3+1~ember'), 'Grave-steel sword +1 (Ember)');
  assert.equal(withPlus('sword@3+1~ember', 2), 'sword@3+2~ember');
  assert.equal(withEnchant('sword@3+1~ember', 'seer'), 'sword@3+1~seer');
  assert.equal(item('sword@3~nope'), null);
  assert.equal(item('plate@3~ember'), null);
  const load = (weapon: string) => ({ weapon, armor: null, shield: null, charm: null });
  const plain = combatant(30, s.stats, load('sword@3'));
  assert.ok(combatant(30, s.stats, load('sword@3~ember')).base > plain.base);
  assert.ok(combatant(30, s.stats, load('sword@3~seer')).ar > plain.ar);
});
