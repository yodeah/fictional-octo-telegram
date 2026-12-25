// Watched fights: RPG builds in the arena engine (plan §3.9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { loadHades } from '../src/adapters/arena.ts';
import { enemyFighter, lineup, sampleShade, shadeFighter, spellbooks, type LineupSlot } from '../src/rules/build.ts';
import { combatant, hitChance } from '../src/rules/combat.ts';
import { enemies, enemyCombatant } from '../src/rules/enemies.ts';
import type { Path } from '../src/rules/shade.ts';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');
const data = load('../public/engine/data.js');
const STEP = 1 / 60, LIMIT = 150;

// TypeScript checks callers against the loader's interface. Exercise the plain JS
// implementation too, since its exports aren't checked by tsc.
test('GIVEN the arena script WHEN the app watches a duel THEN it reads the fighter state it expects', () => {
  const engine: Awaited<ReturnType<typeof loadHades>>['Sim'] = sim;
  const hero = shadeFighter(sampleShade('Test', 30, 'blade'));
  const duel = engine.createBattle(lineup(hero, enemyFighter(enemies[0]!)), 7, 'temple');
  assert.equal(duel.map, 'temple');
  assert.equal(duel.winner, null);
  assert.equal(duel.fighters.length, 2);
  for (const f of duel.fighters) {
    assert.equal(typeof f.name, 'string');
    assert.equal(typeof f.dead, 'boolean');
    for (const key of ['team', 'hp', 'maxHP', 'mana', 'maxMana', 'dealt', 'glances'] as const) {
      assert.ok(Number.isFinite(f[key]), key);
    }
  }
  engine.step(duel, STEP);
  assert.equal(duel.time, STEP);
  while (duel.winner === null && duel.time < LIMIT) engine.step(duel, STEP);
  assert.ok(duel.winner === 0 || duel.winner === 1);
  assert.ok(duel.events.some(e => e.type === 'death' && typeof e.who === 'number'));
});

function bout(slots: LineupSlot[], seed: number) {
  const duel = sim.createBattle(slots, seed, 'temple');
  let glances = 0, hits = 0;
  while (duel.winner === null && duel.time < LIMIT) {
    sim.step(duel, STEP);
    for (const e of duel.events) if (e.type === 'hit') { hits++; if (e.glance) glances++; }
    duel.events.length = 0;
  }
  return { duel, glances, hits };
}

test('GIVEN an idle build WHEN it enters the sim THEN its numbers carry over', () => {
  const shade = sampleShade('Test', 30, 'blade');
  const f = shadeFighter(shade);
  const c = combatant(shade.level, shade.stats, shade.equip);
  assert.equal(f.entry.stats.hp, c.hp);
  assert.equal(f.entry.stats.ar, c.ar);
  assert.equal(f.entry.stats.dr, c.dr);
  assert.ok(Math.abs(f.entry.stats.armor + f.entry.stats.shield - c.armor) < 1e-9);
  assert.equal(f.entry.kit, 'murmillo');
  for (const e of enemies) {
    const ef = enemyFighter(e), ec = enemyCombatant(e);
    assert.equal(ef.entry.stats.hp, ec.hp, e.id);
    assert.ok(Math.abs(ef.entry.stats.armor + ef.entry.stats.shield - ec.armor) < 1e-9, e.id);
    for (const slot of ['weapon', 'shield', 'armor'] as const) {
      const key = ef.entry[slot];
      assert.ok(key === 'none' || data[slot === 'weapon' ? 'weapons' : slot === 'shield' ? 'shields' : 'armors'][key], `${e.id} ${key}`);
    }
  }
  // The sim's hit roll is the idle rules' hit chance, and the spellbooks are the sim's own.
  for (const [ar, dr] of [[40, 40], [43.68, 44.85], [10, 90], [137, 107]]) assert.equal(sim.hitChance(ar, dr), hitChance(ar!, dr!));
  for (const [kit, spells] of Object.entries(spellbooks)) assert.deepEqual(spells, data.kits[kit].spells, kit);
});

test('GIVEN a shade WHEN its sim build is made THEN the shade is unchanged', () => {
  const shade = sampleShade('Test', 40, 'staff');
  const before = JSON.stringify(shade);
  const f = shadeFighter(shade);
  bout(lineup(f, enemyFighter(enemies[5]!)), 3);
  assert.equal(JSON.stringify(shade), before);
});

test('GIVEN 200 seeded bouts WHEN they run THEN all end and level L+10 beats level L at least 75% of the time', () => {
  const paths: Path[] = ['blade', 'bow', 'staff'];
  let played = 0, higher = 0, glances = 0, hits = 0, longest = 0;
  for (const level of [1, 20, 40, 60, 80]) {
    for (let i = 0; i < 40; i++) {
      const path = paths[i % 3];
      const hi = shadeFighter(sampleShade('High', level + 10, path!, i));
      const lo = shadeFighter(sampleShade('Low', level, path!, i));
      const flip = i % 2 === 1;
      const result = bout(flip ? lineup(lo, hi) : lineup(hi, lo), 1000 * level + i + 1);
      assert.notEqual(result.duel.winner, null, `level ${level} ${path} seed ${i} stalled`);
      played++;
      if (result.duel.winner === (flip ? 1 : 0)) higher++;
      glances += result.glances;
      hits += result.hits;
      longest = Math.max(longest, result.duel.time);
    }
  }
  assert.equal(played, 200);
  assert.ok(higher / played >= .75, `L+10 won ${higher} of ${played}`);
  // Glances happen, but most blows land cleanly.
  assert.ok(glances > 0 && glances / hits < .5, `${glances} glances of ${hits} hits`);
  assert.ok(longest < LIMIT, `longest bout ${longest.toFixed(1)} s`);
});

test('every hunt can be watched to a kill by an on-level shade', () => {
  for (const e of enemies) {
    const shade = sampleShade('Hunter', e.level, 'blade');
    const result = bout(lineup(shadeFighter(shade), enemyFighter(e)), e.level);
    assert.notEqual(result.duel.winner, null, e.id);
  }
});

test('GIVEN Magic training WHEN casts and mana are read THEN they rise independently of character level', () => {
  const s = sampleShade('Caster', 1, 'staff');
  const seen = new Set<string>();
  for (const [book, expected] of [['ember', 'emberpriest'], ['frost', 'frostmage'], ['storm', 'stormmage']] as const) {
    s.book = book;
    s.stats.m = 1;
    const low = shadeFighter(s).entry;
    assert.deepEqual(low.spells, spellbooks.emberpriest);
    s.stats.m = 9;
    const caster = shadeFighter(s);
    assert.deepEqual(caster.entry.spells, spellbooks[expected]);
    assert.equal(caster.entry.stats.mana - low.stats.mana, 16);
    const duel = sim.createBattle(lineup(caster, enemyFighter(enemies[1]!)), 7, 'temple');
    assert.equal(duel.fighters[0].maxMana, 88);
    while (duel.winner === null && duel.time < LIMIT) {
      sim.step(duel, STEP);
      for (const e of duel.events) if (e.type === 'cast' && e.who === 0 && e.spell !== 'spark') {
        assert.ok(spellbooks[expected]!.includes(e.spell));
        seen.add(book);
      }
      duel.events.length = 0;
    }
  }
  assert.equal(seen.size, 3);
});

test('magic weapon bonuses agree between idle and arena builds', () => {
  const shade = sampleShade('Caster', 9, 'staff');
  shade.equip.weapon = 'staff@1';
  const staff = shadeFighter(shade).entry.stats;
  for (const [weapon, accuracy, damage] of [['reedwand@1', 8, 1], ['cinderstaff@1', 2, 1.1]] as const) {
    shade.equip.weapon = weapon;
    const idle = combatant(shade.level, shade.stats, shade.equip);
    const arena = shadeFighter(shade).entry;
    assert.equal(arena.stats.ar, staff.ar + accuracy);
    assert.equal(idle.ar, arena.stats.ar);
    assert.equal(arena.stats.power.magic, staff.power.magic * damage);
    assert.equal(arena.weapon, 'staff');
  }
});
