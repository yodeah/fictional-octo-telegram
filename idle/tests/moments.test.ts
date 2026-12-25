import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyReport, FIRST_WEAPON } from '../src/rules/farm.ts';
import { momentsOf, pointsLine, queueMoments, type Moment } from '../src/rules/moments.ts';
import { newShade } from '../src/rules/shade.ts';
import { rarityOf } from '../src/rules/uniques.ts';

const shade = () => {
  const s = newShade('Test', 'blade', 0, 1);
  s.kills = 40;
  return s;
};
const report = (from: number, to: number, drops: Record<string, number> = {}) =>
  ({ ...emptyReport(from), toLevel: to, kills: 1, drops });
const RARE = 'bonesaw@1', EPIC = 'eagle@2', LEGENDARY = 'harvest@7';
const find = (key: string, more = 0): Moment => ({ kind: 'find', key, more });

test('a catch-up with nothing to tell has no moments', () => {
  assert.deepEqual(momentsOf(report(3, 3), shade()), []);
});

test('GIVEN one level gained WHEN moments are built THEN it is a single level moment', () => {
  const [m, ...rest] = momentsOf(report(1, 2), shade());
  assert.equal(rest.length, 0);
  assert.ok(m!.kind === 'level');
  assert.deepEqual([m!.from, m!.to, m!.points], [1, 2, 1]);
  assert.equal(pointsLine(m!), '+1 stat point');
});

test('GIVEN two levels at once WHEN moments are built THEN one banner names what was spent and opened', () => {
  const s = shade(), before = { ...s.stats, s: 9 };
  s.stats.s = 11;
  const [m, ...rest] = momentsOf(report(11, 13), s, before);
  assert.equal(rest.length, 0);
  assert.ok(m!.kind === 'level');
  assert.deepEqual([m!.to, m!.points], [13, 2]);
  assert.equal(pointsLine(m!), '+2 Strength');
  assert.deepEqual(m!.opened, ['New technique: Heavy Hand', 'Iron weapons: 10 Strength']);
  const dash = shade();
  dash.stats.a = 10;
  const [d] = momentsOf(report(2, 3), dash, { ...dash.stats, a: 9 });
  assert.ok(d!.kind === 'level' && d!.opened.includes('Dash unlocked'));
});

test('a unique is a find', () => {
  assert.ok(rarityOf(RARE));
  assert.deepEqual(momentsOf(report(3, 3, { [RARE]: 1 }), shade()), [find(RARE)]);
});

test('a level comes before the finds, and the better find first', () => {
  const moments = momentsOf(report(3, 4, { [RARE]: 1, [LEGENDARY]: 1, 'scrap.1': 5 }), shade());
  assert.deepEqual(moments.map(m => m.kind === 'level' ? 'level' : m.key), ['level', LEGENDARY, RARE]);
});

test('a common drop is no moment, except the first weapon', () => {
  assert.deepEqual(momentsOf(report(3, 3, { [FIRST_WEAPON]: 1, 'scrap.1': 2 }), shade()), []);
  const s = shade();
  s.kills = 1;
  assert.deepEqual(momentsOf(report(1, 1, { [FIRST_WEAPON]: 1 }), s), [{ kind: 'weapon', key: FIRST_WEAPON }]);
});

test('GIVEN waiting levels and finds WHEN queued THEN levels merge and go first', () => {
  const s = shade();
  const queue = queueMoments(momentsOf(report(3, 4, { [RARE]: 1 }), s), momentsOf(report(4, 6), s));
  assert.equal(queue.length, 2);
  assert.ok(queue[0]!.kind === 'level');
  assert.deepEqual([queue[0]!.from, queue[0]!.to, queue[0]!.points], [3, 6, 3]);
  assert.deepEqual(queue[1], find(RARE));
});

test('more than three finds waiting show the best and count the rest', () => {
  const three = queueMoments([], [find(RARE), find(EPIC), find(RARE)]);
  assert.equal(three.length, 3);
  assert.deepEqual(queueMoments(three, [find(LEGENDARY), find(RARE)]), [find(LEGENDARY, 4)]);
  assert.deepEqual(queueMoments([find(LEGENDARY, 4)], [find(EPIC)]), [find(LEGENDARY, 5)]);
});
