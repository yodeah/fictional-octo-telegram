import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleShade } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { QUICK_KILLS, shadeHunt } from '../src/rules/farm.ts';
import { gainKey, gainText, huntComparison, killsGain, suggestions, worthShowing } from '../src/rules/gearGain.ts';
import type { LocationId } from '../src/rules/enemies.ts';
import { equip, type Shade } from '../src/rules/shade.ts';
import { restock } from '../src/rules/shop.ts';

const T0 = Date.UTC(2026, 11, 24, 12);

function hunter(level: number, hunt: string | null, zone: LocationId = 'temple'): Shade {
  const s = sampleShade('Test', level, 'blade', 7);
  s.location = zone; s.hunt = hunt; s.kills = 100; s.purse = 1e7;
  restock(s, T0);
  return s;
}

/** The odds against `enemy` before and after putting `key` on, straight from shadeHunt. */
function expected(shade: Shade, key: string, enemy: string) {
  const trial = structuredClone(shade);
  trial.pack[key] = (trial.pack[key] ?? 0) + 1;
  assert.equal(equip(trial, key), null);
  const at = (s: Shade) => shadeHunt({ ...s, kills: Math.max(s.kills, QUICK_KILLS) }, enemyById(enemy)!);
  const now = at(shade), next = at(trial);
  return { now, next, gain: Math.round((next.killsPerHour / now.killsPerHour - 1) * 100) };
}

test('safe to safe shows the real change in kills an hour', () => {
  const s = hunter(5, 'reaver');
  const { now, next, gain } = expected(s, 'falx@1', 'reaver');
  assert.ok(!now.dangerous && !next.dangerous && gain > 0 && gain < 100);
  const swap = killsGain(s, ['falx@1'])['falx@1']!;
  assert.deepEqual(swap, { gain, madeSafe: false, madeRisky: false });
  assert.equal(gainText(swap), `+${gain}% kills/hr`);
});

test('risky to safe says so first, then the real gain, and never a flat 100', () => {
  const s = hunter(20, 'legionary');
  const { now, next, gain } = expected(s, 'sunscale@1', 'legionary');
  assert.ok(now.dangerous && !next.dangerous && gain !== 100);
  const swap = killsGain(s, ['sunscale@1'])['sunscale@1']!;
  assert.deepEqual(swap, { gain, madeSafe: true, madeRisky: false });
  assert.equal(gainText(swap), `Makes this hunt safe · +${gain}% kills/hr`);
  assert.equal(gainText({ gain: -3, madeSafe: true, madeRisky: false }), 'Makes this hunt safe · −3% kills/hr');
  assert.equal(gainText({ gain: 0, madeSafe: true, madeRisky: false }), 'Makes this hunt safe · same kills/hr');
});

test('risky to risky keeps the real gain and claims no safety', () => {
  const s = hunter(5, 'archer');
  const { now, next, gain } = expected(s, 'falx@1', 'archer');
  assert.ok(now.dangerous && next.dangerous && gain > 0);
  const swap = killsGain(s, ['falx@1'])['falx@1']!;
  assert.deepEqual(swap, { gain, madeSafe: false, madeRisky: false });
  assert.equal(gainText(swap), `+${gain}% kills/hr`);
});

test('a swap that turns a safe hunt risky is named so and is never offered', () => {
  const s = hunter(12, 'archer');
  const { now, next, gain } = expected(s, 'codex@1', 'archer');
  assert.ok(!now.dangerous && next.dangerous);
  const swap = killsGain(s, ['codex@1'])['codex@1']!;
  assert.deepEqual(swap, { gain, madeSafe: false, madeRisky: true });
  assert.equal(worthShowing({ ...swap, gain: 4 }), false);
  assert.match(gainText(swap), /^Makes this hunt risky · /);
});

test('with no hunt, the gain is measured against the first enemy here, by name', () => {
  const s = hunter(5, null);
  const comparison = huntComparison(s);
  assert.equal(comparison.unhunted, 'Restless Shade');
  const { gain } = expected(s, 'falx@1', 'shade');
  const swap = killsGain(s, ['falx@1'])['falx@1']!;
  assert.equal(swap.gain, gain);
  assert.equal(gainText({ gain: 7, madeSafe: true, madeRisky: false }, comparison.unhunted), 'Makes the Restless Shade safe · +7% kills/hr');
  assert.equal(suggestions(s, ['falx@1'], 'sutler').unhunted, 'Restless Shade');
  assert.equal(huntComparison(hunter(5, 'reaver')).unhunted, undefined);
});

test('suggestions lead with what makes the hunt safe and agree with the shop rows', () => {
  const s = hunter(20, 'legionary');
  const stock = ['sunscale@1', 'falx@1', 'greatsword@1', 'kite@1', 'plate@1', 'maul@1'];
  const rows = killsGain(s, stock);
  const { offers } = suggestions(s, stock, 'sutler');
  assert.ok(offers.length);
  assert.equal(offers[0]!.swap.madeSafe, true);
  for (const { key, swap } of offers) assert.deepEqual(swap, rows[key]);
  const order = offers.map(o => Number(o.swap.madeSafe));
  assert.deepEqual(order, [...order].sort((a, b) => b - a));
});

test('suggestions on a hunt that stays risky still offer the faster swap', () => {
  const s = hunter(5, 'archer');
  const { offers } = suggestions(s, ['falx@1'], 'sutler');
  assert.deepEqual(offers.map(o => [o.key, o.swap.madeSafe]), [['falx@1', false]]);
});

test('the memo key changes with the hunt and its meal', () => {
  const s = hunter(20, 'legionary');
  const key = gainKey(s);
  assert.notEqual(gainKey({ ...s, hunt: 'reaver' }), key);
  assert.notEqual(gainKey({ ...s, fed: 3 }), key);
  assert.notEqual(gainKey({ ...s, rations: 2, hunt: null, pack: { 'food.2': 1 } }), gainKey({ ...s, rations: 2, hunt: null, pack: {} }));
});
