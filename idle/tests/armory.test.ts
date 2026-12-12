import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fighterFrom, lineup } from '../src/rules/build.ts';
import { combatant } from '../src/rules/combat.ts';
import { describe, MAX_TIER, requirement, shieldAllowed } from '../src/rules/gear.ts';
import { equip, newShade } from '../src/rules/shade.ts';
import { sutlers } from '../src/rules/shop.ts';
import { recipes } from '../src/rules/trades.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js');
const T0 = Date.UTC(2026, 10, 30, 12);
const arms = ['rapier', 'longbow', 'heavycrossbow', 'kite', 'codex', 'khopesh', 'tidelance', 'sunscale', 'tideguard'];
const stats = { a: 40, s: 40, d: 40, r: 40, m: 40 };

test('the Sutler sells and the Workshop forges the new arms', () => {
  const patterns = recipes(newShade('Test', 'blade', T0, 1), 1).map(r => r.type);
  for (const type of arms) {
    assert.ok(sutlers.temple.items.includes(`${type}@1`), type);
    assert.ok(patterns.includes(type), type);
  }
});

test('each offhand fits only the weapons it can be carried beside', () => {
  for (const bow of ['longbow@1', 'heavycrossbow@1']) {
    for (const off of ['buckler@1', 'kite@1', 'codex@1']) assert.equal(shieldAllowed(bow, off), false, `${bow} ${off}`);
  }
  assert.equal(shieldAllowed('rapier@1', 'kite@1'), true);
  assert.equal(shieldAllowed('rapier@1', 'codex@1'), true);
  assert.equal(shieldAllowed('reedwand@1', 'codex@1'), true);
  assert.equal(shieldAllowed('reedwand@1', 'kite@1'), false);
  assert.equal(shieldAllowed('bow@1', 'codex@1'), false);
});

test('the codex asks for Magic and goes in the offhand', () => {
  assert.equal(requirement('codex@2')!.stat, 'm');
  assert.equal(requirement('kite@2')!.stat, 'd');
  const shade = newShade('Test', 'staff', T0, 1);
  shade.pack['codex@1'] = 1;
  assert.equal(equip(shade, 'codex@1'), null);
  assert.equal(shade.equip.shield, 'codex@1');
});

test('the codex adds 15% spell damage and no armor, and never blocks', () => {
  const loadout = { weapon: 'reedwand@1', shield: null, armor: null, charm: null };
  const book = { ...loadout, shield: 'codex@1' };
  const bare = fighterFrom('A', 40, stats, loadout), read = fighterFrom('B', 40, stats, book);
  assert.ok(Math.abs(read.entry.stats.power.magic / bare.entry.stats.power.magic - 1.15) < 1e-9);
  assert.equal(read.entry.stats.power.melee, bare.entry.stats.power.melee);
  assert.equal(read.entry.stats.armor, bare.entry.stats.armor);
  assert.equal(read.entry.stats.shield, 0);
  assert.ok(combatant(40, stats, book).maxHit > combatant(40, stats, loadout).maxHit);
  const duel = sim.createBattle(lineup(read, bare), 7);
  assert.equal(duel.fighters[0].shieldHits, 0);
});

test('a codex of a higher metal adds more spell damage', () => {
  const loadout = { weapon: 'reedwand@1', shield: null, armor: null, charm: null };
  const bare = fighterFrom('A', 40, stats, loadout).entry.stats.power.magic;
  const bonus = (tier: number) => fighterFrom('B', 40, stats, { ...loadout, shield: `codex@${tier}` }).entry.stats.power.magic / bare - 1;
  for (let tier = 1; tier <= MAX_TIER; tier++) {
    assert.ok(Math.abs(bonus(tier) - (.15 + .02 * (tier - 1))) < 1e-9, `tier ${tier}`);
    assert.match(describe(`codex@${tier}`), new RegExp(`^\\+${15 + 2 * (tier - 1)}% spell damage`));
  }
  assert.ok(combatant(40, stats, { ...loadout, shield: 'codex@8' }).maxHit > combatant(40, stats, { ...loadout, shield: 'codex@1' }).maxHit);
});

test('every new weapon finishes a rated bout', () => {
  for (const weapon of ['rapier@1', 'longbow@4', 'heavycrossbow@4', 'khopesh@1', 'tidelance@4']) {
    const mine = fighterFrom('A', 40, stats, { weapon, shield: weapon === 'rapier@1' ? 'kite@1' : null, armor: null, charm: null });
    const foe = fighterFrom('B', 40, stats, { weapon: 'sword@1', shield: 'round@1', armor: null, charm: null });
    const duel = sim.createBattle(lineup(mine, foe), 7);
    for (let i = 0; i < 60 * 600 && duel.winner === null; i++) sim.step(duel, 1 / 60);
    assert.notEqual(duel.winner, null, weapon);
  }
});

test('Sun & Tide showcases both distance moves in a single duel', () => {
  const slots = ['khopesh', 'tidelance'].map((weapon, team) => ({
    team, name: team ? 'Cassian' : 'Varro',
    entry: { kit: team ? 'sagittarius' : 'murmillo', weapon, reserve: weapon,
      armor: team ? 'tideguard' : 'sunscale', shield: 'none' }
  }));
  const duel = sim.createBattle(slots, 36, 'temple');
  const moves = new Set<string>();
  for (let i = 0; i < 60 * 90 && duel.winner === null; i++) {
    sim.step(duel, 1 / 60);
    for (const e of duel.events) if (e.type === 'technique') moves.add(e.name);
    duel.events.length = 0;
  }
  assert.ok(moves.has('Undertow') && moves.has('Sun snare'));
  assert.notEqual(duel.winner, null);
});
