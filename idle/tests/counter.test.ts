// The counter window (engine/sim-core.js, COUNTER): between rated champions a dodge opens the next
// exchange, so a dash, roll or blink leads to action instead of a long walk back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import type { Book } from '../src/rules/magic.ts';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');
const { weapons } = load('../public/engine/data.js');
const DT = 1 / 60;

// Two level-30 champions stood `gap` apart who neither walk nor open with anything but a plain blow.
// Every roll of the dice comes up 0: a threat is always dodged and a blow is never a glance.
function stage(weapon: string, path: 'blade' | 'bow', gap: number) {
  const fighter = (name: string) => {
    const shade = sampleShade(name, 30, path);
    shade.equip = { ...shade.equip, weapon: `${weapon}@1`, reserve: null, shield: null };
    return shadeFighter(shade);
  };
  const duel = sim.createBattle(lineup(fighter('A'), fighter('B')), 1, 'temple');
  duel.random = () => 0;
  duel.fighters.forEach((f: any, i: number) => {
    Object.assign(f, { x: i ? gap / 2 : -gap / 2, y: 0, facing: i ? Math.PI : 0, altReady: Infinity, kickReady: Infinity });
    f.kit.speed = 0;
  });
  return duel;
}

function until(duel: any, seconds: number, done: (events: any[]) => boolean) {
  const seen: any[] = [];
  while (duel.time < seconds) {
    sim.step(duel, DT);
    seen.push(...duel.events.splice(0));
    if (done(seen)) return seen;
  }
  return seen;
}

test('GIVEN two rated champions with blades WHEN one dashes out of the other’s swing THEN it comes out on the flank and its Dash-strike lands', () => {
  const duel = stage('maul', 'blade', 1.9);
  const [a, b] = duel.fighters;
  b.readyAt = 100;
  const seen = until(duel, 3, events => events.some(e => e.type === 'hit' && e.who === 0));
  assert.deepEqual(seen.filter(e => ['dash', 'dashstrike', 'hit'].includes(e.type)).map(e => [e.type, e.who]), [['dash', 1], ['dashstrike', 1], ['hit', 0]]);
  assert.equal(a.charges, 1, 'the dodged champion had a dash ready and could not take it');
  assert.ok(a.openUntil > duel.time);
  assert.ok(Math.abs(b.y) > 1, 'round the side, not straight back');
});

test('GIVEN two rated shooters WHEN one rolls clear of a shot THEN the other is left open and the answering shot draws faster', () => {
  const duel = stage('bow', 'bow', 4.5);
  const [a, b] = duel.fighters;
  b.readyAt = .9;
  until(duel, 3, events => events.some(e => e.type === 'roll' && e.who === 1));
  assert.ok(a.openUntil > duel.time);
  until(duel, duel.time + 1, () => b.action?.kind === 'attack');
  assert.ok(b.action.windup < weapons.bow.windup * .9, `windup ${b.action.windup}`);
});

test('GIVEN a blade crowding a rated shooter WHEN the shooter rolls away THEN the blade is left open and hurries after', () => {
  const duel = stage('bow', 'bow', 2.2);
  const [shooter, blade] = duel.fighters;
  blade.weapon = blade.kit.weapon = blade.kit.reserve = 'sword';
  blade.readyAt = 100;
  until(duel, 1, events => events.some(e => e.type === 'roll' && e.who === 0));
  assert.ok(shooter.escapes === 1 && blade.openUntil > duel.time);
  assert.ok(blade.fleetUntil > duel.time);
});

test('GIVEN a shooter who has just rolled away from a blade WHEN it shoots as it lands THEN the draw takes half the time', () => {
  const duel = stage('bow', 'bow', 2.2);
  const [shooter, blade] = duel.fighters;
  blade.weapon = blade.kit.weapon = blade.kit.reserve = 'sword';
  blade.readyAt = 100;
  until(duel, 1, events => events.some(e => e.type === 'roll' && e.who === 0));
  until(duel, duel.time + 1, () => shooter.action?.kind === 'attack');
  assert.ok(shooter.action.windup <= weapons.bow.windup * .5 + 1e-9, `windup ${shooter.action.windup}`);
});

test('GIVEN a shackle weapon WHEN its clean blow lands THEN the foe cannot dodge while the shackle holds', () => {
  const duel = stage('maul', 'blade', 1.9);
  const [a, b] = duel.fighters;
  a.stats.sig = { kind: 'toll', name: 'Locked in', secs: .9 };
  b.readyAt = 100;
  b.rootUntil = 100; // It stands and takes the blow.
  until(duel, 3, events => events.some(e => e.type === 'signature'));
  assert.ok(b.openUntil > duel.time && b.openUntil === b.pinnedUntil);
});

// A level's sample shade on the path that fits the weapon, as tools/arena-balance.ts builds them.
function sample(spec: string, level: number, name: string) {
  const [weapon = '', book] = spec.split(':');
  const { style, twoHanded } = weapons[weapon];
  const shade = sampleShade(name, level, style === 'melee' ? 'blade' : style === 'ranged' ? 'bow' : 'staff');
  if (book) shade.book = book as Book;
  const tier = /@(\d)/.exec(shade.equip.weapon ?? '')?.[1] ?? '1';
  shade.equip = { ...shade.equip, weapon: `${weapon}@${tier}`, reserve: null, shield: twoHanded ? null : shade.equip.shield };
  return shadeFighter(shade);
}

// Dead time: the share of a bout spent in gaps over 2.5 s with no blow meeting anyone.
function deadShare(weapon: string, foe: string, level: number) {
  let dead = 0, time = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const duel = sim.createBattle(lineup(sample(weapon, level, 'A'), sample(foe, level, 'B')), seed * 37, 'temple');
    let last = 0;
    const gap = (now: number) => { if (now - last > 2.5) dead += now - last; last = now; };
    while (duel.winner === null && duel.time < 150) {
      sim.step(duel, DT);
      for (const e of duel.events.splice(0)) if (['hit', 'block', 'parry'].includes(e.type)) gap(e.time);
    }
    gap(duel.time);
    time += duel.time;
  }
  return dead / time;
}

test('GIVEN fighters who have learned to dash WHEN they fight THEN greatswords spend under 15% and other weapons under 10% of a bout in gaps over 2.5 s', () => {
  for (const level of [20, 50]) {
    for (const [weapon, foe, limit] of [['greatsword', 'greatsword', .15], ['greatsword', 'sword', .15], ['sword', 'sword', .1], ['sword', 'bow', .1], ['spear', 'staff:ember', .1]] as const) {
      const share = deadShare(weapon, foe, level);
      assert.ok(share < limit, `level ${level} ${weapon} against ${foe}: ${(100 * share).toFixed(1)}%`);
    }
  }
});
