// Bots raiding you while you're away (rules/raid.ts): candidates, weighting and the catch-up itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { makeBots, raidsFrom } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { OFFLINE_CAP } from '../src/rules/farm.ts';
import type { SimApi } from '../src/rules/pit.ts';
import { catchUpWithRaids, raidCandidates, recordRaids, RAID_HISTORY, type RaidRecord } from '../src/rules/raid.ts';

const HOUR = 3600000, DAY = 24 * HOUR, T0 = Date.UTC(2026, 10, 28, 12);
const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

test('raid candidates are pure, deterministic and only start once a bot can raid', () => {
  const bots = makeBots(9, T0);
  const a = raidCandidates(bots, T0, T0 + 2 * DAY);
  const b = raidCandidates(bots, T0, T0 + 2 * DAY);
  assert.deepEqual(a.map(c => ({ id: c.bot.id, at: c.at })), b.map(c => ({ id: c.bot.id, at: c.at })));
  assert.ok(a.every((c, i) => i === 0 || c.at >= a[i - 1].at), 'sorted by time');
  assert.ok(a.every(c => c.at >= T0 && c.at < T0 + 2 * DAY), 'within the window');
  assert.ok(a.every(c => raidsFrom(c.bot) <= c.at), 'no candidate before the bot can raid');
  assert.deepEqual(raidCandidates(bots, T0, T0), []);
});

test('a flush purse and a long absence draw at least one raid, applied within the window', () => {
  const s = sampleShade('Target', 55, 'blade', 11);
  s.created = T0 - 200 * HOUR;
  s.purse = 500000; // a fat purse makes you worth raiding even against a ~20-shade bracket
  s.lastSeen = T0 - 20 * HOUR;
  s.hunt = 'centurion';
  const bots = makeBots(s.seed, s.created);
  const { report, raids } = catchUpWithRaids(s, bots, T0, sim);
  assert.equal(s.lastSeen, T0);
  assert.equal(report.seconds, 20 * HOUR / 1000);
  assert.ok(raids.length > 0, 'expected at least one raid against a rich, long-absent shade');
  for (const r of raids) {
    assert.ok(r.at >= T0 - 20 * HOUR && r.at <= T0);
    assert.ok(r.won || r.draw || r.gold < 0, 'a loss always costs gold');
    assert.ok(!r.won || r.gold >= 0, 'a defence never costs gold');
    assert.equal(r.slots.length, 2);
  }
  assert.deepEqual(s.raids, [...raids].reverse().slice(0, RAID_HISTORY), 'kept newest first');
});

test('raids and farming share one purse in time order: gold nets out exactly', () => {
  const s = sampleShade('Ledger', 55, 'blade', 11);
  s.created = T0 - 200 * HOUR;
  s.purse = 300000;
  s.lastSeen = T0 - 18 * HOUR;
  s.hunt = 'centurion';
  const before = s.purse;
  const bots = makeBots(s.seed, s.created);
  const { report, raids } = catchUpWithRaids(s, bots, T0, sim);
  const raidGold = raids.reduce((sum, r) => sum + r.gold, 0);
  assert.equal(s.purse, before + report.gold + report.soldFor + raidGold);
});

test('catch-up still caps at OFFLINE_CAP and keeps only RAID_HISTORY raids, newest first', () => {
  const s = sampleShade('Idle', 55, 'blade', 3);
  s.created = T0 - 400 * HOUR;
  s.purse = 1000000;
  s.lastSeen = T0 - 10 * DAY;
  s.hunt = 'centurion';
  const bots = makeBots(s.seed, s.created);
  const { report } = catchUpWithRaids(s, bots, T0, sim);
  assert.ok(report.seconds > OFFLINE_CAP, 'the raw away time is reported even though farming caps');
  assert.ok((s.raids ?? []).length <= RAID_HISTORY);
  const raids = s.raids ?? [];
  assert.ok(raids.every((r, i) => i === 0 || r.at <= raids[i - 1].at), 'newest first');
});

test('recordRaids keeps the newest RAID_HISTORY, newest first', () => {
  const s = sampleShade('Keeper', 55, 'blade', 3);
  const older: RaidRecord = { at: 1, bot: 'A', cl: 10, won: true, draw: false, gold: 1, infamy: 3, seed: 1, map: 'temple', slots: [] };
  const newer: RaidRecord = { ...older, at: 2, bot: 'B' };
  recordRaids(s, [older]);
  recordRaids(s, [newer]);
  assert.deepEqual(s.raids!.map(r => r.bot), ['B', 'A']);
  for (let i = 0; i < RAID_HISTORY + 3; i++) recordRaids(s, [{ ...older, at: 100 + i, bot: `R${i}` }]);
  assert.equal(s.raids!.length, RAID_HISTORY);
});
