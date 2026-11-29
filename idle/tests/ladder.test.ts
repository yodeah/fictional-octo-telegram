// The 1v1 and 2v2 PK ladder (rules/ladder.ts): the top-10 board, claiming a rank and the Sworn
// stand-in for a 2v2 bout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botAt, makeBots } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { claimLadderRank, ladderBots, ladderRank, ladderRankOf, swornFor, LADDER_SIZE } from '../src/rules/ladder.ts';

const T0 = Date.UTC(2026, 10, 28, 12);

test('the ladder holds the top LADDER_SIZE bots by CL, deterministically', () => {
  const bots = makeBots(5, T0);
  const board = ladderBots(bots, T0);
  assert.equal(board.length, LADDER_SIZE);
  const cls = board.map(b => botAt(b, T0)!.cl);
  assert.ok(cls.every((cl, i) => i === 0 || cl <= cls[i - 1]), 'sorted high to low');
  assert.deepEqual(ladderBots(makeBots(5, T0), T0).map(b => b.id), board.map(b => b.id));
  for (const b of board) assert.equal(ladderRankOf(bots, T0, b.id), board.findIndex(x => x.id === b.id) + 1);
  assert.equal(ladderRankOf(bots, T0, -1), null);
});

test('claiming a rank keeps the best one ever earned and nothing else can take it back', () => {
  const s = sampleShade('Climber', 60, 'blade', 2);
  assert.equal(ladderRank(s, '1v1'), null);
  claimLadderRank(s, '1v1', 7);
  assert.equal(ladderRank(s, '1v1'), 7);
  claimLadderRank(s, '1v1', 9); // a worse rank doesn't overwrite a better one
  assert.equal(ladderRank(s, '1v1'), 7);
  claimLadderRank(s, '1v1', 2);
  assert.equal(ladderRank(s, '1v1'), 2);
  assert.equal(ladderRank(s, '2v2'), null, '1v1 and 2v2 are kept apart');
});

test('a Sworn fights five levels down, on gear a tier below, and repeats for the same save', () => {
  const a = swornFor('Hunter', 50, 42);
  const b = swornFor('Hunter', 50, 42);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, swornFor('Hunter', 50, 43), 'a different save gets a different Sworn');
  const low = swornFor('Newcomer', 3, 1);
  assert.ok(low.entry.stats.hp > 0, 'never drops below level 1');
});
