import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextGear, nextHunt, nextQuest } from '../src/rules/next.ts';
import { equip, newShade, spendByPreset } from '../src/rules/shade.ts';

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
