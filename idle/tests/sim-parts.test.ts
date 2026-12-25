// The plain scripts engine/sim.js is made of, at the edges the bout suites seldom reach. Each case sets
// up one state and calls the part that owns the rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');
const core = load('../public/engine/sim-core.js');
const damage = load('../public/engine/sim-damage.js');
const hazards = load('../public/engine/sim-hazards.js');
const actions = load('../public/engine/sim-actions.js');
const decisions = load('../public/engine/sim-decisions.js');

/** Rated numbers in which every blow lands. */
const stats = (more: object = {}) => ({
  hp: 200, mana: 70, ar: 1e6, dr: 1, d: 0, armor: 0, shield: 0,
  power: { melee: 1, ranged: 1, magic: 1 }, stance: { melee: 1, ranged: 1, magic: 1 }, ...more
});
/** A bout of one fighter against the rest. */
const bout = (entries: unknown[], seed = 3, map = 'temple') =>
  sim.createBattle(entries.map((entry, i) => ({ entry, team: i ? 1 : 0, name: 'F' + i })), seed, map);
const types = (duel: { events: { type: string }[] }) => duel.events.map(e => e.type);
const blow = { damage: 20, style: 'melee', stance: 5, block: 0, unblockable: true, sure: true, dirX: 1, dirY: 0 };

test('GIVEN an unknown map WHEN a duel is created THEN it is the temple bout createBattle makes', () => {
  const duel = sim.createDuel('murmillo', 'duelist', 3, ['A', 'B'], 'nowhere');
  const same = sim.createBattle([{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }], 3);
  assert.equal(duel.map, 'temple');
  assert.equal(duel.arena, same.arena);
  for (let i = 0; i < 120; i++) {
    sim.step(duel, 1 / 60);
    sim.step(same, 1 / 60);
  }
  assert.deepEqual(duel.events, same.events);
});

test('GIVEN a boon that is also a blessing WHEN the fighter is built THEN it is held once with its own numbers', () => {
  const duel = bout([{ kit: 'murmillo', boon: 'fury', blessings: { fury: { bonus: .9 } } }, 'duelist']);
  assert.equal(duel.fighters[0].blessings.fury.bonus, .9);
  assert.equal(duel.events.filter((e: { type: string }) => e.type === 'boon').length, 1);
});

test('GIVEN a teammate on the very spot WHEN the line of fire has no length THEN nobody blocks it', () => {
  const duel = sim.createBattle([0, 0, 1].map((team, i) => ({ entry: 'sagittarius', team, name: 'F' + i })), 3);
  const [f, ally] = duel.fighters;
  Object.assign(ally, { x: f.x, y: f.y });
  assert.equal(core.blockingAlly(duel, f, { x: f.x, y: f.y }), undefined);
});

test('GIVEN a slowed, chilled and hastened fighter WHEN its pace is read THEN each change applies', () => {
  const duel = bout(['murmillo', 'duelist']);
  const f = duel.fighters[0];
  const pace = core.mobility(duel, f);
  Object.assign(f, { hastedUntil: 9, pinnedUntil: 9, chilledUntil: 9, haste: 1.5 });
  assert.ok(Math.abs(core.mobility(duel, f) - pace * 1.18 * .62 * .66 * 1.5) < 1e-9);
});

test('GIVEN a pillar that hides the rival but leaves a narrow walk clear WHEN a small fighter steers THEN it heads straight on', () => {
  const duel = bout(['duelist', 'duelist']);
  const [f, rival] = duel.fighters;
  const pillar = duel.arena.obstacles[0];
  const y = pillar.y + pillar.r + .35;
  Object.assign(f, { x: pillar.x - 2, y, size: .5, detour: 1, kit: { ...f.kit, champion: false } });
  Object.assign(rival, { x: pillar.x + 2, y });
  assert.deepEqual(decisions.steer(duel, f, rival), [1, 0]);
  assert.equal(f.detour, 0);
});

test('GIVEN a staff with no spellbook WHEN it attacks THEN it casts sparks', () => {
  const duel = bout(['emberpriest', 'duelist']);
  const [f, rival] = duel.fighters;
  f.kit.spells = undefined;
  actions.startAttack(duel, f, rival);
  assert.equal(f.action.spellKey, 'spark');
});

test('GIVEN tired arms and a much weaker backup blade WHEN weapons are weighed THEN only a worthy backup is drawn', () => {
  const swaps = (power: number) => {
    const reserve = { ar: 1, power: { melee: power, ranged: 1, magic: 1 } };
    const duel = bout([{ kit: 'murmillo', weapon: 'sword', reserve: 'gladius', stats: stats({ reserve }) }, 'duelist']);
    const [f, rival] = duel.fighters;
    Object.assign(f, { energy: 12 });
    duel.time = 5;
    return actions.swapWeapon(duel, f, rival);
  };
  assert.equal(swaps(.3), false);
  assert.equal(swaps(1), true);
});

test('GIVEN a fallen or still rising fighter WHEN a blow reaches it THEN nothing happens', () => {
  for (const state of [{ dead: true }, { spawnUntil: 9 }]) {
    const duel = bout(['murmillo', 'duelist']);
    const [f, rival] = duel.fighters;
    Object.assign(rival, state);
    duel.events.length = 0;
    assert.equal(damage.strike(duel, f, rival, { ...blow }), 'none');
    assert.equal(rival.hp, rival.maxHP);
    assert.deepEqual(duel.events, []);
  }
});

/** A rated blow by the first fighter on the second of one against three, the others 1 and 5 units off. */
function crowdBlow(attacker: object, sig?: object, nearFirst = true) {
  const foe = { kit: 'duelist', stats: stats() };
  const duel = bout([{ kit: 'murmillo', ...attacker, stats: stats(sig ? { sig } : {}) }, foe, foe, foe]);
  const [f, first, ...others] = duel.fighters;
  const [near, far] = nearFirst ? others : others.reverse();
  Object.assign(first, { x: 0, y: 0 });
  Object.assign(near, { x: 1, y: 0 });
  Object.assign(far, { x: 5, y: 0 });
  duel.events.length = 0;
  damage.strike(duel, f, first, { ...blow });
  return { duel, f, first, near, far };
}

test('GIVEN chain lightning among three foes WHEN a blow lands THEN the bolt jumps to the nearest other one', () => {
  for (const nearFirst of [true, false]) {
    const { near, far } = crowdBlow({}, { kind: 'arc', name: 'Chain', chance: 1, bonus: .5, color: '#fff' }, nearFirst);
    assert.ok(near.hp < near.maxHP);
    assert.equal(far.hp, far.maxHP);
  }
});

test('GIVEN a storm boon among three foes WHEN its blow comes due THEN it arcs to the nearest other one', () => {
  for (const nearFirst of [true, false]) {
    const { near, far } = crowdBlow({ blessings: { storm: { every: 1 } } }, undefined, nearFirst);
    assert.ok(near.hp < near.maxHP);
    assert.equal(far.hp, far.maxHP);
  }
});

test('GIVEN a signature that has already killed WHEN the boon would follow THEN it has no one to strike', () => {
  const { first, near } = crowdBlow({ blessings: { storm: { every: 1 } } }, { kind: 'behead', name: 'Due', below: 1 });
  assert.equal(first.dead, true);
  assert.equal(near.hp, near.maxHP);
});

test('GIVEN a rapier facing a light blow WHEN the roll is just too high for anyone else THEN a champion still parries', () => {
  const result = (champion: boolean) => {
    const duel = bout(['murmillo', { kit: 'duelist', weapon: 'rapier', shield: 'none' }]);
    const [f, rival] = duel.fighters;
    Object.assign(rival, { facing: Math.PI, kit: { ...rival.kit, champion } });
    duel.random = () => .22;
    return damage.strike(duel, f, rival, { ...blow, unblockable: false });
  };
  assert.equal(result(true), 'parry');
  assert.equal(result(false), 'hit');
});

test('GIVEN a floor that is all about to burn WHEN a fighter looks for a way out THEN there is none', () => {
  const duel = bout(['murmillo', 'duelist']);
  duel.warnings = [{ team: 1, x: 0, y: 0, r: 100, at: 1, seen: { 0: true } }];
  assert.equal(hazards.heed(duel, duel.fighters[0]), null);
});

test('GIVEN a rival only just freed WHEN a rooting howl hits it THEN it is hurt but neither rooted nor scared', () => {
  const duel = bout(['murmillo', 'duelist']);
  const [boss, rival] = duel.fighters;
  Object.assign(rival, { x: 0, y: 0, fearSafeUntil: 10 });
  const cast = { key: 'howl', shape: 'ring', damage: 5, style: 'melee', stance: 0, root: 2, fear: 2 };
  duel.events.length = 0;
  hazards.releaseCast(duel, boss, { cast, mark: { x: 0, y: 0, r: 3 } });
  assert.ok(rival.hp < rival.maxHP);
  assert.equal(rival.rootUntil, undefined);
  assert.equal(rival.fearUntil, undefined);
  assert.deepEqual(types(duel).filter(t => t === 'root' || t === 'fear'), []);
});

test('GIVEN a crowded boss that can vanish WHEN it decides THEN it reappears out of reach', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const duel = bout(['murmillo', 'duelist'], seed);
    const [boss, rival] = duel.fighters;
    Object.assign(boss, { x: 0, y: 0, blinks: true });
    Object.assign(rival, { x: 1, y: 0 });
    duel.events.length = 0;
    decisions.decide(duel, boss, rival);
    assert.deepEqual(types(duel), ['vanish'], `seed ${seed}`);
    assert.ok(Math.hypot(boss.x - rival.x, boss.y - rival.y) > 2.4, `seed ${seed}`);
  }
});

/** A wave of one. Each draw is the same number, so every random spot is one point: the middle of the floor,
 *  where a foe stands, or, with the foes fallen, open floor off to one side. */
function arrival(fallen: boolean) {
  const duel = sim.createBattle([{ entry: 'duelist', team: 1, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' },
    { entry: 'murmillo', team: 0, name: 'C' }], 3, 'temple', { waves: [{ slots: [{ entry: 'duelist', team: 0, name: 'D' }] }] });
  const [a, b] = duel.fighters;
  Object.assign(a, { x: 0, y: 0, dead: fallen });
  Object.assign(b, { x: 2, y: 0, dead: fallen });
  duel.fighters[2].dead = true;
  duel.random = () => fallen ? .6 : .5;
  hazards.stepWaves(duel);
  return { duel, a, b, newcomer: duel.fighters[3] };
}

test('GIVEN no free spot by chance WHEN a wave arrives THEN it takes the open spot farthest from its foes', () => {
  const { a, b, newcomer } = arrival(false);
  assert.ok(Math.min(Math.hypot(newcomer.x - a.x, newcomer.y - a.y), Math.hypot(newcomer.x - b.x, newcomer.y - b.y)) > 8);
  const nearest = Math.hypot(a.x - newcomer.x, a.y - newcomer.y) < Math.hypot(b.x - newcomer.x, b.y - newcomer.y) ? a : b;
  assert.equal(newcomer.facing, Math.atan2(nearest.y - newcomer.y, nearest.x - newcomer.x));
});

test('GIVEN no foe left standing WHEN a wave arrives THEN it faces the middle of the floor', () => {
  const { newcomer } = arrival(true);
  assert.ok(newcomer.x > 1 && newcomer.y > 1);
  assert.equal(newcomer.facing, Math.atan2(-newcomer.y, -newcomer.x));
});

test('GIVEN a room without a pit or trap spots WHEN their traps are placed THEN neither is armed', () => {
  const duel = bout(['murmillo', 'duelist']);
  assert.equal(hazards.placeTrap(duel, { trigger: 'knock' }), null);
  duel.arena = { ...duel.arena, trapSpots: undefined };
  assert.equal(hazards.placeTrap(duel, { trigger: 'step', spot: 0 }), null);
});
