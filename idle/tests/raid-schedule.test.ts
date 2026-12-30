// The daily raid schedule is worked out once and filtered for each tick. This pins it to the plain
// calculation it replaced, window by window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggressionOf, makeBots, raidsFrom, type Bot } from '../src/rules/bots.ts';
import { raidCandidates } from '../src/rules/raid.ts';
import { hash, next } from '../src/rules/rng.ts';

const DAY = 86400000, T0 = 400 * DAY;
const roll = (key: string) => next(hash(key))[0];

/** Every candidate worked out afresh for one window, in the order catch-up has always met them. */
function plain(bots: Bot[], from: number, to: number) {
  if (to <= from) return [];
  const out: { bot: Bot; at: number; day: number; i: number }[] = [];
  for (const bot of bots) {
    const rate = 4 * aggressionOf(bot);
    for (let day = Math.floor(from / DAY); day <= Math.floor(to / DAY); day++) {
      const n = Math.floor(rate) + (roll(`${bot.name}:raid-extra:${day}`) < rate % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const at = day * DAY + roll(`${bot.name}:raid-time:${day}:${i}`) * DAY;
        if (at >= from && at < to && at >= raidsFrom(bot)) out.push({ bot, at, day, i });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

const WINDOWS: [string, number, number][] = [
  ['a tick', T0 + 3000, T0 + 3250],
  ['an hour', T0 + 5 * 3600000, T0 + 6 * 3600000],
  ['midnight', T0 - 60000, T0 + 60000],
  ['two days of an absence', T0 - 1.5 * DAY, T0 + .5 * DAY],
  ['a clock set back', T0 - 9 * DAY, T0 - 8.5 * DAY],
  ['a day boundary exactly', T0, T0 + DAY],
  ['nothing', T0, T0]
];

test('GIVEN one roster asked for window after window WHEN each is listed THEN it matches a fresh calculation in order', () => {
  const bots = makeBots(11, T0 - 10 * DAY);
  for (const [name, from, to] of [...WINDOWS, ...WINDOWS]) assert.deepEqual(raidCandidates(bots, from, to), plain(bots, from, to), name);
  assert.ok(raidCandidates(bots, T0, T0 + DAY).length > 100, 'the sample day is busy');
});

test('GIVEN more days than the schedule keeps WHEN an early day is asked again THEN it is the same', () => {
  const bots = makeBots(5, T0 - 10 * DAY);
  const first = raidCandidates(bots, T0, T0 + DAY);
  for (let day = 1; day < 12; day++) raidCandidates(bots, T0 + day * DAY, T0 + day * DAY + 1000);
  assert.deepEqual(raidCandidates(bots, T0, T0 + DAY), first);
});

test('GIVEN a day split into many ticks WHEN each is listed THEN together they are the whole day', () => {
  const bots = makeBots(23, T0 - 10 * DAY);
  const pieces = Array.from({ length: 288 }, (_, i) => raidCandidates(bots, T0 + i * 300000, T0 + (i + 1) * 300000)).flat();
  assert.deepEqual(pieces, raidCandidates(bots, T0, T0 + DAY));
});

test('GIVEN a list already handed out WHEN its caller empties it THEN the next ask is untouched', () => {
  const bots = makeBots(31, T0 - 10 * DAY);
  const list = raidCandidates(bots, T0, T0 + DAY), length = list.length;
  list.length = 0;
  assert.equal(raidCandidates(bots, T0, T0 + DAY).length, length);
});
