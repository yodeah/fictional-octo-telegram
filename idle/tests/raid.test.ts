// Bots raiding you while you're away (rules/raid.ts): candidates, weighting and the catch-up itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { botAt, makeBots, raidsFrom } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { OFFLINE_CAP } from '../src/rules/farm.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { bracket, pkState } from '../src/rules/pk.ts';
import { BOT_BRACKET, catchUpWithRaids, MARKED_RAID_CAP, raidCandidates, RAID_CAP, recordRaids, RAID_HISTORY, type RaidRecord } from '../src/rules/raid.ts';
import type { Shade } from '../src/rules/shade.ts';
import { raidDays, ROWS, summary } from '../tools/raids.ts';

const HOUR = 3600000, DAY = 24 * HOUR, T0 = Date.UTC(2026, 10, 28, 12);
const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

test('GIVEN bots WHEN raid candidates are listed THEN they are pure, deterministic and start only when a bot can raid', () => {
  const bots = makeBots(9, T0);
  const a = raidCandidates(bots, T0, T0 + 2 * DAY);
  const b = raidCandidates(bots, T0, T0 + 2 * DAY);
  assert.deepEqual(a.map(c => ({ id: c.bot.id, at: c.at })), b.map(c => ({ id: c.bot.id, at: c.at })));
  assert.ok(a.every((c, i) => i === 0 || c.at >= a[i - 1]!.at), 'sorted by time');
  assert.ok(a.every(c => c.at >= T0 && c.at < T0 + 2 * DAY), 'within the window');
  assert.ok(a.every(c => raidsFrom(c.bot) <= c.at), 'no candidate before the bot can raid');
  assert.deepEqual(raidCandidates(bots, T0, T0), []);
});

test('a flush purse and a long absence draw at least one raid, applied within the window', () => {
  // About one raid a day, so a single absence can be quiet: this world's draws one.
  const s = sampleShade('Target', 55, 'blade', 9);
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
  const s = sampleShade('Ledger', 55, 'blade', 10);
  s.created = T0 - 200 * HOUR;
  s.purse = 300000;
  s.lastSeen = T0 - 18 * HOUR;
  s.hunt = 'centurion';
  const before = s.purse;
  const bots = makeBots(s.seed, s.created);
  const { report, raids } = catchUpWithRaids(s, bots, T0, sim);
  assert.ok(raids.length > 0);
  const raidGold = raids.reduce((sum, r) => sum + r.gold, 0);
  assert.equal(s.purse, before + report.gold + report.soldFor + raidGold);
});

test('GIVEN a long absence WHEN catch-up runs THEN it caps at OFFLINE_CAP and keeps the newest raids', () => {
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
  assert.ok(raids.every((r, i) => i === 0 || r.at <= raids[i - 1]!.at), 'newest first');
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

/** A shade that stays away for `days` UTC days, and the raids of each. */
function awayFor(s: Shade, days: number, marked: boolean) {
  const from = Date.UTC(2026, 10, 29);
  s.created = from - 10 * DAY;
  const bots = makeBots(s.seed, s.created);
  s.lastSeen = from;
  if (marked) pkState(s, from).markedUntil = from + days * DAY;
  return Array.from({ length: days }, (_, d) => {
    s.purse = 1000000;
    return catchUpWithRaids(s, bots, from + (d + 1) * DAY, sim).raids;
  });
}

test('a UTC day holds at most RAID_CAP raids, MARKED_RAID_CAP while Bloodmarked', () => {
  for (const [marked, cap] of [[false, RAID_CAP], [true, MARKED_RAID_CAP]] as const) {
    let most = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const raids of awayFor(sampleShade('Capped', 55, 'blade', seed), 3, marked)) {
        assert.ok(raids.length <= cap, `${raids.length} raids in a day, marked ${marked}`);
        most = Math.max(most, raids.length);
      }
    }
    assert.equal(most, cap, 'the cap is reached, so it is the thing that holds');
  }
});

test('a day in one step and in 96 steps brings the same raids', () => {
  for (const marked of [false, true]) {
    let seen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const run = (steps: number) => {
        const s = sampleShade('Stepper', 55, 'blade', seed);
        s.created = T0 - 200 * HOUR;
        s.purse = 500000;
        s.hunt = 'centurion';
        s.lastSeen = T0 - DAY; // noon to noon, so the span crosses a UTC day
        if (marked) pkState(s, s.lastSeen).markedUntil = T0 - 6 * HOUR; // the mark runs out on the way
        const bots = makeBots(s.seed, s.created), raids: RaidRecord[] = [];
        for (let i = 1; i <= steps; i++) raids.push(...catchUpWithRaids(s, bots, T0 - DAY + i * DAY / steps, sim).raids);
        return { raids: raids.map(r => [r.at, r.bot, r.seed, r.won, r.gold]), purse: s.purse, day: s.pk!.raidDay, raided: s.pk!.raided };
      };
      const once = run(1);
      assert.deepEqual(run(96), once);
      seen += once.raids.length;
    }
    assert.ok(seen > 0);
  }
});

test('only bots within two of their brackets raid you', () => {
  const s = sampleShade('Veteran', 100, 'blade', 7);
  const cl = combatLevel(s.stats);
  const raids = awayFor(s, 20, true).flat();
  assert.ok(raids.length > 0);
  for (const r of raids) assert.ok(r.cl <= cl && cl - r.cl <= 2 * bracket(r.cl), `CL ${r.cl} raided CL ${cl}`);
});

test('with nobody within two brackets, the nearest ones below raid instead', () => {
  const s = sampleShade('Summit', 100, 'blade', 7);
  s.stats = { a: 99, s: 99, d: 99, r: 99, m: 99 };
  const raids = awayFor(s, 20, true).flat();
  assert.ok(raids.length > 0);
  const bots = makeBots(s.seed, s.created);
  for (const r of raids) {
    const stronger = bots.map(b => botAt(b, r.at)).filter(v => v && v.cl > r.cl).length;
    assert.ok(stronger < BOT_BRACKET + 5, `${r.bot} (CL ${r.cl}) has ${stronger} stronger shades between you`);
  }
});

test('GIVEN a middle day away WHEN raids are counted THEN one comes unmarked and two or three while Bloodmarked', () => {
  for (const row of [...ROWS, { level: 40, name: 'blade', path: 'blade' as const, purse: 4000 }]) {
    const unmarked = summary(raidDays(row, false, 60)), bloody = summary(raidDays(row, true, 60));
    assert.equal(unmarked.median, 1, `L${row.level} ${row.name}: ${unmarked.median} unmarked`);
    assert.ok(unmarked.most! <= RAID_CAP);
    assert.ok(bloody.median >= 2 && bloody.median <= 3, `L${row.level} ${row.name}: ${bloody.median} marked`);
    assert.ok(bloody.most! <= MARKED_RAID_CAP);
  }
});
