import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextGear, nextHunt, nextQuest } from '../src/rules/next.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { advance, betterHunt, startHunt } from '../src/rules/farm.ts';
import { choosePreset, equip, newShade, spendByPreset } from '../src/rules/shade.ts';

test('a new shade is pointed at the first enemy, then at the next one up', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  const first = nextHunt(s)!;
  assert.equal(first.kind, 'better');
  assert.equal(first.enemy.id, 'shade');
  s.hunt = 'shade';
  const goal = nextHunt(s)!;
  assert.equal(goal.kind, 'goal');
  assert.equal(goal.enemy.id, 'reaver');
});

test('the weapon step goes from equipping to training for the next metal', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  assert.equal(nextGear(s)!.kind, 'wield');
  s.pack['sword@1'] = 1;
  assert.equal(nextGear(s)!.kind, 'equip');
  spendByPreset(s, 'blade');
  assert.equal(equip(s, 'sword@1'), null);
  assert.deepEqual(nextGear(s), { kind: 'train', name: 'Iron', stat: 's', need: 10, have: s.stats.s });
  s.stats.s = 20;
  assert.deepEqual(nextGear(s), { kind: 'wield', tier: 3, name: 'Grave-steel' });
});

test('the quest step puts anything ready to turn in first', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  assert.equal(nextQuest(s)!.ready, false);
  s.kills = 3;
  assert.deepEqual(nextQuest(s), { title: 'Sound the landing', text: 'Ready to claim.', ready: true, at: 'temple' });
  s.crossingChapter = 1;
  s.miningXp = 20;
  assert.equal(nextQuest(s)!.title, 'The Anvil’s Due');
  assert.equal(nextQuest(s)!.at, 'quests');
});

test('a following shade moves up as it levels, and only when asked', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.equip.weapon = 'sword@2';
  s.equip.armor = 'plate@2';
  assert.equal(choosePreset(s, 'blade'), true);
  assert.equal(s.auto, 'blade');
  startHunt(s, enemyById('shade')!, 0);
  const stay = structuredClone(s);
  advance(stay, 8 * 3600, 8 * 3600e3);
  assert.equal(stay.hunt, 'shade');
  s.follow = true;
  const report = advance(s, 8 * 3600, 8 * 3600e3);
  assert.notEqual(s.hunt, 'shade');
  assert.ok(report.movedTo);
  assert.ok(s.totalXp > stay.totalXp);
});

test('a Slayer task is not abandoned', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.level = 40;
  s.stats = { a: 40, s: 40, d: 40, r: 1, m: 1 };
  s.equip.weapon = 'sword@3';
  s.hunt = 'shade';
  assert.ok(betterHunt(s));
  s.task = { enemy: 'shade', left: 5, total: 5 };
  assert.equal(betterHunt(s), null);
});

test('a better weapon in the Pack is offered before one has to be bought', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.stats.s = 20;
  s.equip.weapon = 'sword@1';
  s.pack = { 'sword@2': 4, 'sword@3': 1 };
  // No hunt: the highest metal the stats allow.
  assert.deepEqual(nextGear(s), { kind: 'wear', key: 'sword@3' });
  s.hunt = 'shade';
  const step = nextGear(s)!;
  assert.equal(step.kind, 'wear');
  assert.ok(step.kind === 'wear' && step.key === 'sword@3' && step.gain! >= .02);
  assert.equal(equip(s, 'sword@3'), null);
  assert.notEqual(nextGear(s)!.kind, 'wear');
});

test('a Pack weapon the stats do not allow, or a worse one, is not offered', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.stats.s = 10;
  s.equip.weapon = 'sword@2';
  s.pack = { 'sword@3': 1, 'sword@1': 1 };
  for (const hunt of [null, 'shade']) {
    s.hunt = hunt;
    assert.equal(nextGear(s)!.kind, 'train');
  }
});
