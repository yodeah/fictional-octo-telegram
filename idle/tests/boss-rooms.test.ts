// The bosses of dungeons II and III (docs/catacombs-build.md C6d): their spells, burning pools, roots,
// pulls and what each phase changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { BOSSES, DUNGEONS, roomBattle, startRun, practiceChampion } from '../src/rules/catacombs.ts';

const load = createRequire(import.meta.url);
const { kits } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');

const make = (boss: string, seed: number, kit = 'murmillo', entry: object = {}, champion: object = {}) => sim.createBattle([
  { name: 'Champion', team: 0, entry: { kit, hp: 3000, ...champion } },
  { name: 'Boss', team: 1, entry: { kit: boss, hp: 3000, size: 1.85, ...entry } }
], seed, `${boss === 'pale-warden' ? 'garden' : 'forge'}-gate`, {});
function play(duel: any, seconds: number, see: (e: any) => void = () => {}) {
  const until = duel.time + seconds;
  while (duel.winner === null && duel.time < until) {
    sim.step(duel, 1 / 60);
    for (const e of duel.events) see(e);
    duel.events.length = 0;
  }
}
const spell = (boss: string, key: string) => kits[boss].casts.find((c: any) => c.key === key);
/** A duel where the boss has just marked the floor for this spell, with the champion standing d away. */
function cast(boss: string, key: string, d: number) {
  const duel = make(boss, 1, 'murmillo', { casts: [spell(boss, key)] });
  const [hero, foe] = duel.fighters;
  duel.time = 3;
  Object.assign(hero, { x: -2, y: 0, readyAt: 99, charges: 0, rechargeAt: 999 });
  Object.assign(foe, { x: -2 + d, y: 0, readyAt: 0, nextCast: 0 });
  while (!duel.warnings?.length && duel.time < 4) sim.step(duel, 1 / 60);
  assert.equal(duel.warnings?.length, 1, `${key} was not cast`);
  // Nobody notices, so it lands.
  duel.warnings[0].seen[0] = false;
  duel.events.length = 0;
  return { duel, hero, foe };
}

for (const boss of ['bellows-keeper', 'pale-warden']) {
  test(`${boss}: every spell is cast and goes off, and the same seed gives the same bout`, () => {
    const keys = kits[boss].casts.map((c: any) => c.key).sort();
    for (const kit of ['murmillo', 'sagittarius']) {
      const warned = new Set<string>(), burst = new Set<string>();
      for (let seed = 1; seed <= 12; seed++) play(make(boss, seed, kit), 60, e => {
        if (e.type === 'warn') warned.add(e.cast);
        if (e.type === 'burst') burst.add(e.cast);
      });
      assert.deepEqual([...warned].sort(), keys, kit);
      assert.deepEqual([...burst].sort(), keys, kit);
    }
    const log = () => {
      const events: string[] = [];
      play(make(boss, 5), 45, e => events.push(JSON.stringify(e)));
      return events;
    };
    assert.deepEqual(log(), log());
  });
}

test('Slag Toss leaves a pool that burns the champion, spares the boss and cools', () => {
  const { duel, hero, foe } = cast('bellows-keeper', 'slag', 5);
  foe.castReady.slag = 999;
  play(duel, 1.3);
  const pool = duel.traps.find((t: any) => t.kind === 'pool');
  assert.equal(pool.state, 'striking');
  let burns = 0;
  while (pool.state === 'striking') {
    Object.assign(hero, { x: pool.x, y: pool.y, action: null, readyAt: 999 });
    Object.assign(foe, { x: pool.x, y: pool.y });
    for (const w of duel.warnings) w.seen[0] = false;
    play(duel, 1 / 60, e => {
      if (e.type !== 'trapHit') return;
      assert.equal(e.who, 0);
      burns++;
    });
    foe.action = null;
  }
  assert.ok(burns >= 6, `${burns} burns`);
  assert.equal(duel.warnings.filter((w: any) => w.lasting).length, 0);
});

test('a champion who notices a pool gets out and does not walk back in', () => {
  const { duel, hero, foe } = cast('bellows-keeper', 'slag', 5);
  foe.castReady.slag = 999;
  delete duel.warnings[0].seen[0];
  play(duel, 1.3);
  const warning = duel.warnings.find((w: any) => w.lasting);
  // The boss stands behind the pool from them.
  Object.assign(hero, { x: warning.x - warning.r - 1, y: warning.y, readyAt: 0 });
  Object.assign(foe, { x: warning.x + warning.r + 1.5, y: warning.y, action: null, readyAt: 999 });
  warning.seen[0] = true;
  let burns = 0;
  play(duel, 3, e => { if (e.type === 'trapHit') burns++; });
  assert.equal(burns, 0);
});

test('Hot Chain drags the champion to the boss', () => {
  const { duel, hero, foe } = cast('bellows-keeper', 'chain', 7);
  const seen: string[] = [];
  play(duel, 1.5, e => seen.push(e.type));
  assert.ok(seen.includes('pull'), seen.join());
  assert.ok(Math.hypot(hero.x - foe.x, hero.y - foe.y) < 3);
});

test('Cold Gaze roots for its second, with no dash out, and cannot chain', () => {
  const { duel, hero } = cast('pale-warden', 'gaze', 3);
  // Held in place so the cone catches them.
  hero.stunnedUntil = duel.time + 1.02;
  play(duel, 1.05);
  assert.ok(hero.rootUntil > duel.time);
  assert.ok(hero.fearSafeUntil >= hero.rootUntil + 8 - 1e-9);
  hero.vx = hero.vy = 0;
  const at = [hero.x, hero.y];
  hero.charges = 3;
  play(duel, .6);
  assert.ok(Math.hypot(hero.x - at[0], hero.y - at[1]) < .05);
});

test('each phase changes its boss as named', () => {
  // The Keeper: vents that spare him, then three pools to a throw.
  const keeper = make('bellows-keeper', 2, 'murmillo', { phases: BOSSES['bellows-keeper'].phases, casts: [spell('bellows-keeper', 'slag')] });
  keeper.fighters[1].hp = 1700;
  play(keeper, .1);
  assert.deepEqual(keeper.traps.map((t: any) => [t.kind, t.team]), [['vent', 1], ['vent', 1]]);
  keeper.fighters[1].hp = 800;
  play(keeper, .1);
  keeper.warnings = [];
  Object.assign(keeper.fighters[1], { action: null, nextCast: 0, castReady: {}, readyAt: 0 });
  while (!keeper.warnings?.some((w: any) => w.cast === 'slag')) sim.step(keeper, 1 / 60);
  assert.equal(keeper.warnings.find((w: any) => w.cast === 'slag').spots.length, 3);

  // The Warden: vanishes from a champion on top of him.
  const warden = make('pale-warden', 3, 'murmillo', { phases: BOSSES['pale-warden'].phases });
  const [hero, boss] = warden.fighters;
  boss.hp = 800;
  play(warden, .1);
  Object.assign(hero, { x: 0, y: 0 });
  Object.assign(boss, { x: 1.2, y: 0, action: null, stunnedUntil: 0 });
  let gone = false;
  play(warden, .2, e => { if (e.type === 'vanish') gone = true; });
  assert.ok(gone);
  assert.ok(Math.hypot(hero.x - boss.x, hero.y - boss.y) > 2.4);
});

test('GIVEN the three dungeons WHEN their boss rooms are built THEN each ends with its own boss', () => {
  for (const d of [1, 2, 3] as const) {
    const run = startRun(d, 30, 500, 7);
    const { boss } = DUNGEONS[d];
    run.room = run.length;
    run.phase = 'fight';
    run.door = { kind: 'boss', creatures: [boss], waves: [[boss], ...(BOSSES[boss].call.length ? [BOSSES[boss].call] : [])], layout: `${DUNGEONS[d].map}-gate` };
    const { slots } = roomBattle(run, practiceChampion('varro', 30));
    assert.equal((slots[1]!.entry as unknown as { kit: string }).kit, boss);
  }
});
