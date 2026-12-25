import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fighterFrom, lineup } from '../src/rules/build.ts';
import type { Loadout } from '../src/rules/combat.ts';
import { pointsAt } from '../src/rules/curve.ts';
import { newShade, refundTraining, restoreTraining, stowUnqualified } from '../src/rules/shade.ts';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');
const step = 1 / 60;

const stats = { a: 10, s: 10, d: 10, r: 1, m: 1 };
const gear: Loadout = { weapon: 'gladius@1', shield: 'scutum@1', armor: 'leather@1', charm: null };
const fighter = (s = stats, equipment = gear) =>
  fighterFrom('Shade', 40, s, equipment);

test('legacy training converts once, preserves gear and returns an open Pit stake', () => {
  const shade = newShade('Shade', 'blade', 0, 1);
  delete shade.pointBudget;
  shade.level = 21;
  shade.stats = { a: 21, s: 25, d: 25, r: 1, m: 1 };
  shade.unspent = 0;
  shade.equip.weapon = 'sword@3+2';
  shade.wager = { n: 1, around: 21, side: 0, stake: 40, payout: 90 };
  assert.equal(restoreTraining(shade), true);
  stowUnqualified(shade);
  assert.deepEqual(shade.stats, { a: 9, s: 11, d: 11, r: 1, m: 1 });
  assert.equal(shade.pack['sword@3+2'], 1);
  assert.equal(shade.equip.weapon, null);
  assert.equal(shade.unspent, 0);
  assert.equal(shade.purse, 65);
  assert.equal(shade.wager, null);
  assert.equal(shade.freeRebuild, true);
  refundTraining(shade);
  shade.freeRebuild = null;
  assert.equal(restoreTraining(shade), false);
  assert.equal(shade.unspent, pointsAt(21));
  assert.equal(shade.purse, 65);
  assert.equal(shade.freeRebuild, null);
});

test('charms cannot qualify a shade for Dash or Shield Bash', () => {
  const { entry } = fighter({ ...stats, a: 9, s: 9 }, { ...gear, charm: 'charm.a2' });
  assert.equal(entry.charges, 0);
  assert.equal(fighter({ ...stats, s: 9 }, { ...gear, charm: 'charm.s2' }).entry.stats.milestones?.bash, undefined);
  assert.equal(fighter({ ...stats, d: 9 }, { ...gear, charm: 'charm.d2' }).entry.stats.milestones?.bash, undefined);
  assert.equal(fighter().entry.stats.milestones?.bash, 'Shield Bash');
});

function eventsFrom(a: ReturnType<typeof fighter>, b: ReturnType<typeof fighter>, seed: number) {
  const duel = sim.createBattle(lineup(a, b), seed, 'forge');
  const events: { type: string; who: number; time: number; name?: string; damage?: number; by?: number }[] = [];
  while (duel.winner === null && duel.time < 60) {
    sim.step(duel, step);
    events.push(...duel.events);
    duel.events.length = 0;
  }
  return events;
}

test('GIVEN trained Shield Bash WHEN a close block lands THEN it obeys its cooldown and shield gate', () => {
  const rival = fighter({ ...stats, s: 20, d: 12 }, { ...gear, weapon: 'greatsword@1', shield: null });
  // Over a few seeds, so one bout's random sequence (parries, ripostes) cannot hide the bash.
  let total = 0;
  for (const seed of [1, 3, 5, 19]) {
    const events = eventsFrom(fighter(), rival, seed).filter(e => e.who === 0);
    const bashes = events.filter(e => e.type === 'bash');
    total += bashes.length;
    for (const [i, bash] of bashes.entries()) {
      assert.ok(events.some(e => e.type === 'block' && e.time <= bash.time && bash.time - e.time <= .9));
      if (i > 0) assert.ok(bash.time - bashes[i - 1]!.time >= 6);
    }
  }
  assert.ok(total >= 4);
  const untrained = eventsFrom(fighter({ ...stats, s: 9 }), rival, 3).filter(e => e.who === 0);
  assert.ok(untrained.some(e => e.type === 'block'));
  assert.ok(!untrained.some(e => e.type === 'bash'));
  const codex = fighter(stats, { ...gear, shield: 'codex@1' });
  assert.ok(!eventsFrom(codex, rival, 3).some(e => e.who === 0 && e.type === 'bash'));
});

test('GIVEN arena specialists WHEN they fight THEN ranged and magic milestone effects trigger', () => {
  const rival = fighter({ ...stats, s: 32, d: 12 }, { ...gear, weapon: 'greatsword@1', shield: null });
  const caster = fighter({ a: 15, s: 1, d: 13, r: 1, m: 70 }, { ...gear, weapon: 'staff@1', shield: null });
  const magic = eventsFrom(caster, rival, 5);
  const echo = magic.filter(e => e.who === 0 && e.name === 'Echo');
  assert.equal(echo.length, 1);
  const hits = magic.filter(e => e.type === 'hit' && e.by === 0 && e.time === echo[0]!.time);
  assert.equal(hits.length, 2);
  assert.equal(hits[1]!.damage, Math.round(hits[0]!.damage! * .3));
  for (const name of ['Ash Step', 'Ward']) assert.ok(magic.some(e => e.who === 0 && e.name === name));
  const archer = fighter({ a: 12, s: 1, d: 10, r: 70, m: 1 }, { ...gear, weapon: 'recurve@1', shield: null });
  const ranged = eventsFrom(archer, rival, 5);
  for (const name of ['Pinning Shot', 'Snap Draw', 'Deadeye']) assert.ok(ranged.some(e => e.who === 0 && e.name === name));
});
