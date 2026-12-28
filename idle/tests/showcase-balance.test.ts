// The tool that plays many bouts of the showcase to tune its fighters (tools/showcase-balance.ts).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { begins, longestRun, main, play, report, strays, watch, type Man } from '../tools/showcase-balance.ts';

test('GIVEN two fighters to look at WHEN every pairing with both is played THEN wins, lengths and blows are counted and told', async () => {
  const tally = await play(1, ['sword', 'blades']), { fighters, bouts, lengths, colors, hits, strayed } = tally;
  assert.ok(bouts >= 4 && lengths.length === bouts && colors[0] + colors[1] === bouts, `${bouts} bouts, won ${colors}`);
  assert.deepEqual([fighters['sword']!.bouts, fighters['blades']!.bouts], [bouts, bouts]);
  assert.equal(Object.values(fighters).reduce((sum, one) => sum + one.wins, 0), bouts * 2, 'two win each bout');
  assert.ok(fighters['blades']!.longest <= 2 && Object.keys(fighters['blades']!.blows).length === 5);
  assert.ok(hits > bouts * 20 && strayed < hits * .05, `${strayed} of ${hits} landed where nobody saw it`);
  assert.match(report(tally), /^\d+ bouts, red \d+%, blue \d+%, [\d.]+ s on average, \d+ to \d+\n\d+ hits, \d+% on somebody/);
  assert.match(report(tally), /\nblades +wins +\d+% of \d+, .* in a row, under 4 kinds of his own in 0, \d+% stopped: \w+ \d+%, .*\n +\d\.\d\d apart, \d+% begun out of the other's reach, warded \d+%, dodged 0%, hit \d+%, missed \d+% of \d+ blows at him/);
  assert.equal(await main(['0', 'sword']), report({ bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} }));
  assert.match(spawnSync(process.execPath, [new URL('../tools/showcase-balance.ts', import.meta.url).pathname.replaceAll('%20', ' '), '0'], { encoding: 'utf8' }).stdout, /^0 bouts/);
  assert.match(report({ bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} }), /^0 bouts, red 0%/);
});

test('GIVEN a shield and two swords WHEN they are asked for as duels THEN one stands against one, in both colors, and the shield stops some of the blows', async () => {
  const { bouts, fighters } = await play(6, ['axe', 'blades'], [1, 1]), { axe, blades } = fighters;
  assert.deepEqual([bouts, Object.keys(fighters).sort(), axe!.bouts, blades!.bouts], [12, ['axe', 'blades'], 12, 12]);
  assert.equal(axe!.wins + blades!.wins, 12);
  assert.ok(axe!.stopped === 0 && blades!.stopped >= 12, `${blades!.stopped} blows stopped`);
  assert.match(await main(['1v1', '1', 'axe', 'blades']), /^2 bouts, /);
  assert.match(await main(['1v2', '0', 'axe']), /^0 bouts, /);
});

test('GIVEN blows and where people stand WHEN they are judged THEN runs are measured and a hit on someone out of its way is found', () => {
  assert.deepEqual([longestRun([]), longestRun(['cut']), longestRun(['cut', 'cut', 'stab', 'cut'])], [0, 1, 2]);
  const man = (x: number, y: number, action: { blow?: string; angle: number; room: number | null } | null = null) => ({ index: 0, team: 0, x, y, action: action && { t: 0, windup: 1, active: 0, rival: 1, ...action }, dead: false, weapon: 'sword', stunnedUntil: 0 }), by = man(0, 0, { blow: 'stab', angle: 0, room: 2.5 });
  assert.deepEqual([[2.5, 0], [4, 0], [1, 0], [2.4, 1.3]].map(([x, y]) => strays(by, man(x!, y!))), [false, true, true, true]);
  for (const action of [null, { angle: 0, room: 2 }, { blow: 'shoot', angle: 0, room: null }]) assert.equal(strays(man(0, 0, action), man(9, 9)), false);
});

test('GIVEN two who fight WHEN a blow is begun, ends or is broken off THEN its distance and what became of it are counted, a hit above all', () => {
  const men: Man[] = [0, 3.2].map((x, index) => ({ index, team: index, x, y: 0, dead: false, weapon: index ? 'short' : 'long', stunnedUntil: 0, action: null }));
  const weapons = { long: { reach: 3.2, shape: 'arc', alt: { reach: 2.9 } }, short: { reach: 2.9, shape: 'arc', alt: {} } }, eye = watch({ time: 1, winner: null, fighters: men, events: [] }, weapons), [by] = men as [Man, Man];
  assert.ok(begins(weapons.short) < 3.2 && begins(weapons.long) > 3.2 && begins({ reach: 2.6, radius: 1.25, shape: 'slam', alt: {} }) === 3.6);
  const blow = (t: number, fate?: string) => { by.action = { blow: 'cut', angle: 0, room: 3, t, windup: .3, active: .1, rival: 1, ...fate && { fate } }; eye.step(); };
  eye.step();
  blow(.1);
  blow(.3, 'slipped');
  blow(.3);
  eye.told(0, 1, 'warded');
  blow(.3);
  eye.told(0, 1, 'hit');
  eye.told(0, 1, 'warded');
  men[1]!.x = 2;
  blow(.5);
  eye.end();
  assert.deepEqual(eye.men[0], { apart: [3.2, 2], begun: 5, safe: 4, aimed: { warded: 0, dodged: 0, hit: 0, missed: 0 } });
  assert.deepEqual(eye.men[1]!.aimed, { warded: 1, dodged: 1, hit: 1, missed: 1 });
  const nobody = { bouts: 1, wins: 0, blows: {}, longest: 0, poor: 1, stopped: 0, apart: [], begun: 0, safe: 0, aimed: { warded: 0, dodged: 0, hit: 0, missed: 0 } };
  assert.match(report({ bouts: 1, colors: [0, 1], lengths: [9], hits: 0, strayed: 0, fighters: { nobody } }), /0\.00 apart, 0% begun/, 'who never came near anybody');
});
