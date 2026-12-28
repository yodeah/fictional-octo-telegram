// The tool that plays many bouts of the showcase to tune its fighters (tools/showcase-balance.ts).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { longestRun, main, play, report, strays } from '../tools/showcase-balance.ts';

test('GIVEN two fighters to look at WHEN every pairing with both is played THEN wins, lengths and blows are counted and told', async () => {
  const tally = await play(1, ['sword', 'blades']), { fighters, bouts, lengths, colors, hits, strayed } = tally;
  assert.ok(bouts >= 4 && lengths.length === bouts && colors[0] + colors[1] === bouts, `${bouts} bouts, won ${colors}`);
  assert.deepEqual([fighters['sword']!.bouts, fighters['blades']!.bouts], [bouts, bouts]);
  assert.equal(Object.values(fighters).reduce((sum, one) => sum + one.wins, 0), bouts * 2, 'two win each bout');
  assert.ok(fighters['blades']!.longest <= 2 && Object.keys(fighters['blades']!.blows).length === 5);
  assert.ok(hits > bouts * 20 && strayed < hits * .05, `${strayed} of ${hits} landed where nobody saw it`);
  assert.match(report(tally), /^\d+ bouts, red \d+%, blue \d+%, [\d.]+ s on average, \d+ to \d+\n\d+ hits, \d+% on somebody/);
  assert.match(report(tally), /\nblades +wins +\d+% of \d+, .* in a row, under 4 kinds of his own in 0, \d+% stopped by a shield: \w+ \d+%, /);
  assert.equal(await main(['0', 'sword']), report({ bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} }));
  assert.match(spawnSync(process.execPath, [new URL('../tools/showcase-balance.ts', import.meta.url).pathname.replaceAll('%20', ' '), '0'], { encoding: 'utf8' }).stdout, /^0 bouts/);
  assert.match(report({ bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} }), /^0 bouts, red 0%/);
});

test('GIVEN a shield and two swords WHEN they are asked for as duels THEN one stands against one, in both colors, and the shield stops some of the blows', async () => {
  const { bouts, fighters } = await play(6, ['axe', 'blades'], 1), { axe, blades } = fighters;
  assert.deepEqual([bouts, Object.keys(fighters).sort(), axe!.bouts, blades!.bouts], [12, ['axe', 'blades'], 12, 12]);
  assert.equal(axe!.wins + blades!.wins, 12);
  assert.ok(axe!.stopped === 0 && blades!.stopped >= 12, `${blades!.stopped} blows stopped`);
  assert.match(await main(['1v1', '1', 'axe', 'blades']), /^2 bouts, /);
});

test('GIVEN blows and where people stand WHEN they are judged THEN runs are measured and a hit on someone out of its way is found', () => {
  assert.deepEqual([longestRun([]), longestRun(['cut']), longestRun(['cut', 'cut', 'stab', 'cut'])], [0, 1, 2]);
  const man = (x: number, y: number, action: { blow?: string; angle: number; room: number | null } | null = null) => ({ index: 0, team: 0, x, y, action }), by = man(0, 0, { blow: 'stab', angle: 0, room: 2.5 });
  assert.deepEqual([[2.5, 0], [4, 0], [1, 0], [2.4, 1.3]].map(([x, y]) => strays(by, man(x!, y!))), [false, true, true, true]);
  for (const action of [null, { angle: 0, room: 2 }, { blow: 'shoot', angle: 0, room: null }]) assert.equal(strays(man(0, 0, action), man(9, 9)), false);
});
