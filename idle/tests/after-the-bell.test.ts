// What is still in the air when a bout is decided must not change who is standing at the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');
const { stepProjectiles } = load('../public/engine/sim-actions.js');
const STEP = 1 / 60, LIMIT = 150, AFTER = 3 / STEP;

interface Fighter { index: number; team: number; hp: number; dead?: boolean; x: number; y: number }
interface Duel {
  time: number; winner: number | null; fighters: Fighter[];
  events: { type: string; who: number }[];
  projectiles: Record<string, unknown>[];
}

const battle = (kits: string[], seed: number): Duel =>
  sim.createBattle(kits.map((entry, i) => ({ entry, team: i % 2, name: 'F' + i })), seed, 'temple');

const step = (duel: Duel, times: number) => { for (let i = 0; i < times; i++) sim.step(duel, STEP); };

for (const [kit, label] of [['stormmage', 'Stormcaller’s rod'], ['huntress', 'bow']] as const) {
  test(`GIVEN 60 seeded ${label} mirrors WHEN each runs 3 s past its end THEN exactly one fighter has died`, () => {
    for (let seed = 1; seed <= 60; seed++) {
      const duel = battle([kit, kit], seed);
      while (duel.winner === null && duel.time < LIMIT) sim.step(duel, STEP);
      assert.notEqual(duel.winner, null, `seed ${seed} never ended`);
      step(duel, AFTER);
      assert.equal(duel.events.filter(e => e.type === 'death').length, 1, `seed ${seed}`);
    }
  });
}

// An arrow from the second fighter, who has fallen, about to reach the first.
function arrowFromTheDead(duel: Duel) {
  const [target, shooter] = duel.fighters as [Fighter, Fighter];
  shooter.dead = true;
  Object.assign(target, { x: 0, y: 0 });
  duel.projectiles.push({
    id: 999, owner: shooter.index, target: target.index, x: -.8, y: 0, vx: 15, vy: 0, life: 2, flight: 2,
    weapon: 'bow', fatigue: 1, rating: null, passed: true, homing: 0
  });
  return target;
}

test('GIVEN a 2v2 still being fought WHEN a fallen shooter’s arrow reaches an enemy THEN it hits', () => {
  const duel = battle(['huntress', 'huntress', 'huntress', 'huntress'], 1);
  arrowFromTheDead(duel);
  stepProjectiles(duel, 4 * STEP);
  assert.equal(duel.events.filter(e => e.type === 'hit' || e.type === 'block').length, 1);
  assert.equal(duel.projectiles.length, 0);
});

test('GIVEN a decided bout WHEN a fallen shooter’s arrow reaches the winner THEN it flies on to the wall and hurts no one', () => {
  const duel = battle(['huntress', 'huntress', 'huntress', 'huntress'], 1);
  const target = arrowFromTheDead(duel), hp = target.hp;
  duel.winner = target.team;
  stepProjectiles(duel, 4 * STEP);
  assert.equal(duel.projectiles.length, 1);
  assert.equal(target.hp, hp);
  for (let i = 0; i < AFTER && duel.projectiles.length; i++) stepProjectiles(duel, STEP);
  assert.equal(target.hp, hp);
  assert.deepEqual(duel.events.map(e => e.type), ['fizzle']);
});
