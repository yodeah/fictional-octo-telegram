import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dps, SWAP_SECONDS } from '../src/rules/combat.ts';
import { enemyById, enemyCombatant } from '../src/rules/enemies.ts';
import { huntInfo } from '../src/rules/farm.ts';
import { enemyFighter, fighterFrom, lineup, shadeFighter } from '../src/rules/build.ts';
import { combatOf, equip, newShade, swapWeapons, unequip, type Shade } from '../src/rules/shade.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js');
const T0 = Date.UTC(2026, 10, 30, 12);

function archer(): Shade {
  const s = newShade('Test', 'blade', T0, 3);
  s.level = 20; s.unspent = 0;
  s.stats = { a: 25, s: 1, d: 20, r: 30, m: 1 };
  s.pack = { 'sword@1': 1, 'bow@1': 1, 'round@1': 1, 'buckler@1': 1 };
  return s;
}

test('a weapon can be carried as the secondary, and the two can be swapped', () => {
  const s = archer();
  assert.equal(equip(s, 'sword@1'), null);
  assert.equal(equip(s, 'round@1', 'reserve'), 'Only a weapon can be your secondary.');
  assert.equal(equip(s, 'bow@1', 'reserve'), null);
  assert.deepEqual([s.equip.weapon, s.equip.reserve, s.pack['bow@1']], ['sword@1', 'bow@1', undefined]);
  // A round shield fits the sword but not beside the bow on the back.
  assert.match(equip(s, 'round@1')!, /buckler/);
  assert.equal(equip(s, 'buckler@1'), null);
  assert.equal(swapWeapons(s), null);
  assert.deepEqual([s.equip.weapon, s.equip.reserve], ['bow@1', 'sword@1']);
  assert.equal(unequip(s, 'reserve'), null);
  assert.equal(s.pack['sword@1'], 1);
  assert.equal(swapWeapons(s), 'You carry no secondary weapon.');
});

test('idle hunts fight with the stronger weapon and pay a moment to draw it', () => {
  const s = archer();
  equip(s, 'sword@1');
  const enemy = enemyById('reaver')!, foe = enemyCombatant(enemy);
  const swordOnly = huntInfo(combatOf(s), enemy, foe);
  equip(s, 'bow@1', 'reserve');
  const me = combatOf(s);
  assert.ok(me.alt && me.alt.style === 'ranged');
  assert.ok(dps(me.alt, foe) > dps(me, foe), 'Ranged 30 shoots harder than Strength 1 swings');
  const both = huntInfo(me, enemy, foe);
  assert.equal(both.swapped, true);
  assert.ok(both.ttk < swordOnly.ttk);
  assert.ok(Math.abs(both.ttk - (foe.hp / dps(me.alt, foe) + SWAP_SECONDS)) < 1e-9);
  // A weaker secondary stays on the back.
  swapWeapons(s);
  const bowFirst = huntInfo(combatOf(s), enemy, foe);
  assert.equal(bowFirst.swapped, false);
  assert.ok(bowFirst.ttk < both.ttk, 'opening with the stronger weapon skips the swap');
});

test('a secondary reaches the arena with its own power, and a plain loadout never swaps', () => {
  const s = archer();
  equip(s, 'sword@1');
  assert.equal(shadeFighter(s).entry.reserve, 'sword');
  assert.equal(shadeFighter(s).entry.stats.reserve, undefined);
  equip(s, 'bow@1', 'reserve');
  const { entry } = shadeFighter(s);
  assert.deepEqual([entry.weapon, entry.reserve], ['sword', 'bow']);
  assert.ok(entry.stats.reserve!.power.ranged > entry.stats.power.melee);
  const plain = fighterFrom('x', 10, { a: 10, s: 10, d: 10, r: 10, m: 10 }, { weapon: 'axe@1', shield: null, armor: null, charm: null });
  assert.equal(plain.entry.weapon, plain.entry.reserve);
});

test('in the arena a fighter switches to the style it is stronger in', () => {
  const s = archer();
  equip(s, 'sword@1');
  equip(s, 'bow@1', 'reserve');
  let shooting = 0, bouts = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const duel = sim.createBattle(lineup(shadeFighter(s), enemyFighter(enemyById('reaver')!)), seed, 'temple');
    let swappedTo: string | null = null;
    while (duel.winner === null && duel.time < 20) {
      sim.step(duel, 1 / 60);
      for (const e of duel.events) if (e.type === 'swap' && e.who === 0 && !swappedTo) swappedTo = e.weapon;
      duel.events.length = 0;
    }
    bouts++;
    if (swappedTo === 'bow') shooting++;
  }
  assert.equal(shooting, bouts, 'a Strength-1 swordsman with Ranged 30 draws the bow every bout');
  // An equal-stat fighter with the same pair keeps leading with the main weapon.
  const even = fighterFrom('even', 20, { a: 20, s: 20, d: 20, r: 20, m: 1 }, { weapon: 'sword@1', reserve: 'bow@1', shield: null, armor: null, charm: null });
  const duel = sim.createBattle(lineup(even, enemyFighter(enemyById('reaver')!)), 1, 'temple');
  let drewBow = false;
  while (duel.time < 3) {
    sim.step(duel, 1 / 60);
    if (duel.events.some((e: { type: string; who: number; weapon: string }) => e.type === 'swap' && e.who === 0 && e.weapon === 'bow') && duel.time < 2.5) drewBow = true;
    duel.events.length = 0;
  }
  assert.equal(drewBow, false, 'it does not open by switching to the bow');
});

test('a secondary of the same model but a higher tier is still drawn in the arena', () => {
  const f = fighterFrom('smith', 60, { a: 60, s: 60, d: 60, r: 1, m: 1 }, { weapon: 'sword@1', reserve: 'sword@6', shield: null, armor: null, charm: null });
  assert.deepEqual([f.entry.weapon, f.entry.reserve], ['sword', 'sword']);
  const duel = sim.createBattle(lineup(f, enemyFighter(enemyById('reaver')!)), 2, 'temple');
  let swaps = 0;
  while (duel.winner === null && duel.time < 20) {
    sim.step(duel, 1 / 60);
    swaps += duel.events.filter((e: { type: string; who: number }) => e.type === 'swap' && e.who === 0).length;
    duel.events.length = 0;
    if (duel.time > 3) assert.equal(duel.fighters[0].holding, 'reserve');
  }
  assert.equal(swaps, 1, 'one swap to the better blade, then it stays in hand');
});
