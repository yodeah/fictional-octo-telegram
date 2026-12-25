// Floor traps (docs/catacombs-build.md C6b): they hurt whoever stands in them, and the champion mostly doesn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  practiceChampion, roomBattle, startRun, doorsFor, enterDoor, roomPool, PIT_ROOMS, TRAPS, DUNGEONS,
  type ChampionId, type DungeonId, type Run, type Trap, type TrapKind
} from '../src/rules/catacombs.ts';

const load = createRequire(import.meta.url);
const { maps } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');

const trap = (kind: TrapKind, spot = 0, own: object = {}): Trap => ({ kind, spot, ...TRAPS[kind], ...own });
const make = (traps: Trap[] | undefined, seed = 1, map = 'temple') => sim.createBattle([
  { name: 'Champion', team: 0, entry: { kit: 'murmillo', hp: 1000 } },
  { name: 'Brute', team: 1, entry: { kit: 'tomb-brute', hp: 1000 } }
], seed, map, traps ? { traps } : {});
function play(duel: any, seconds: number, see: (e: any) => void = () => {}) {
  const until = duel.time + seconds;
  while (duel.winner === null && duel.time < until - 1e-9) {
    sim.step(duel, 1 / 60);
    for (const e of duel.events) see(e);
    duel.events.length = 0;
  }
}
/** Stands both fighters on the trap, unable to move or act. */
function pin(duel: any) {
  const { x, y } = duel.traps[0];
  for (const f of duel.fighters) Object.assign(f, { x: x + (f.index ? .1 : -.1), y, vx: 0, vy: 0, stunnedUntil: 99, action: null });
}

test('a trap goes idle, warning, striking, resting and hurts both sides by their share', () => {
  const duel = make([trap('spike')]);
  pin(duel);
  const states: string[] = [], hurt: Record<number, number> = {};
  play(duel, 1.5, e => {
    if (e.type === 'trap') states.push(e.state);
    if (e.type === 'trapHit') hurt[e.who] = e.damage;
  });
  assert.deepEqual(states, ['warning', 'striking', 'resting']);
  assert.deepEqual(hurt, { 0: 80, 1: 250 });
  play(duel, 3, e => { if (e.type === 'trap') states.push(e.state); });
  assert.equal(states[3], 'idle');
});

test('a dodge takes no damage', () => {
  const duel = make([trap('spike')]);
  pin(duel);
  const [hero, brute] = duel.fighters;
  hero.stunnedUntil = 0;
  hero.charges = 2;
  play(duel, .05);
  duel.warnings[0].seen[0] = true;
  play(duel, 1);
  assert.equal(hero.hp, hero.maxHP);
  assert.ok(brute.hp < brute.maxHP);
});

test('a trap kill ends the bout, and a strike on both falls on the champion', () => {
  for (const [hero, brute, winner] of [[1000, 10, 0], [10, 10, 1]]) {
    const duel = make([trap('spike')]);
    pin(duel);
    duel.fighters[0].hp = hero;
    duel.fighters[1].hp = brute;
    play(duel, 1);
    assert.equal(duel.winner, winner);
    assert.ok(duel.fighters[1].dead);
  }
});

test('a heavy blow into the forge pit burns', () => {
  const duel = make([trap('pit')], 1, 'forge');
  const [hero, brute] = duel.fighters;
  Object.assign(brute, { x: 2.1, y: 0, vx: -8, stunnedUntil: 99, slamming: 9 });
  Object.assign(hero, { x: -6, y: 0, stunnedUntil: 99 });
  let damage = 0;
  play(duel, .2, e => { if (e.type === 'trapHit') damage = e.damage; });
  assert.equal(damage, 150);
});

test('timed, falling and lane traps all go off, and a lane stops at stone', () => {
  for (const kind of ['vent', 'masonry', 'bolt'] as const) {
    let struck = 0;
    const duel = make([trap(kind)]);
    for (const f of duel.fighters) f.stunnedUntil = 99;
    play(duel, 16, e => { if (e.type === 'trap' && e.state === 'striking') struck++; });
    assert.ok(struck >= 2, `${kind} struck ${struck} times`);
  }
  for (const map of ['garden', 'garden-colonnade']) for (let spot = 0; spot < 4; spot++) {
    const [bolt] = make([trap('bolt', spot)], 3, map).traps;
    assert.ok(bolt.reach > 3, `${map} spot ${spot}: reach ${bolt.reach}`);
  }
});

test('the same seed gives the same bout, and there is no trap without traps', () => {
  const log = (traps?: Trap[]) => {
    const out: string[] = [];
    play(make(traps, 7, 'forge'), 30, e => out.push(JSON.stringify(e)));
    return out;
  };
  const traps = () => [trap('spike'), trap('vent', 1)];
  assert.deepEqual(log(traps()), log(traps()));
  assert.ok(log(traps()).some(e => e.includes('"trap"')));
  assert.ok(!log().some(e => e.includes('"trap')));
  assert.equal(make(undefined).traps, undefined);
});

/** A run standing in room n with its first door taken, or null if it can't be. */
function roomRun(dungeon: DungeonId, seed: number, n: number): Run | null {
  const run = startRun(dungeon, 30, 1000, seed);
  run.room = n - 1;
  if (!doorsFor(run).length) return null;
  enterDoor(run, 0);
  return run.phase === 'fight' ? run : null;
}

test('rooms are armed by seed: none first or before the boss, at most two, only the setting\'s own', () => {
  const champion = practiceChampion('varro', 30);
  for (const dungeon of [1, 2, 3] as DungeonId[]) {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const run = roomRun(dungeon, seed, 1 + seed % 5);
      if (!run) continue;
      const { traps, map } = roomBattle(run, champion);
      assert.deepEqual(roomBattle(run, champion).traps, traps);
      assert.ok(run.room === 1 || run.door!.kind === 'boss' ? !traps.length : traps.length >= 1 && traps.length <= 2);
      assert.equal(new Set(traps.map(t => t.spot)).size, traps.length);
      for (const t of traps) {
        seen.add(t.kind);
        assert.ok(DUNGEONS[dungeon].traps.includes(t.kind));
        if (t.kind === 'pit') assert.ok(PIT_ROOMS.includes(map.replace('~', '')));
      }
    }
    assert.deepEqual([...seen].sort(), [...DUNGEONS[dungeon].traps].sort());
    for (const key of roomPool(dungeon)) for (const map of [key, `${key}~`]) {
      assert.equal(maps[map].obstacles.some((o: any) => o.kind === 'pit'), PIT_ROOMS.includes(key), map);
      assert.equal(maps[map].trapSpots.length, 4, map);
    }
  }
});

test('GIVEN 500 trapped rooms WHEN they are fought THEN the champion gets out of most marks', () => {
  const ids: ChampionId[] = ['varro', 'cassian', 'livia'];
  const champions = ids.map(id => practiceChampion(id, 30));
  let rooms = 0, stood = 0, hit = 0, creatureStood = 0, creatureHit = 0;
  for (let seed = 1; rooms < 500; seed++) {
    const run = roomRun((1 + seed % 3) as DungeonId, seed, 2 + seed % 3);
    if (!run) continue;
    rooms++;
    const { slots, waves, traps, seed: bout, map } = roomBattle(run, champions[seed % 3]!);
    const duel = sim.createBattle(slots, bout, map, { waves, traps });
    const inside = new Map<number, Set<number>>();
    while (duel.winner === null && duel.time < 90) {
      sim.step(duel, 1 / 60);
      for (const w of duel.warnings ?? []) {
        if (w.trap === undefined) continue;
        if (!inside.has(w.id)) inside.set(w.id, new Set());
        for (const f of duel.fighters) if (!f.dead && sim.inWarning(w, f.x, f.y)) inside.get(w.id)!.add(f.index);
      }
      for (const e of duel.events) if (e.type === 'trapHit' && duel.traps[e.trap].trigger !== 'knock') {
        if (e.who === 0) hit++; else creatureHit++;
      }
      duel.events.length = 0;
    }
    for (const set of inside.values()) for (const who of set) if (who === 0) stood++; else creatureStood++;
  }
  const escaped = 1 - hit / stood, creatures = 1 - creatureHit / creatureStood;
  console.log(`champion ${stood} marks, out of ${(escaped * 100).toFixed(1)}%; creatures ${creatureStood}, out of ${(creatures * 100).toFixed(1)}%`);
  assert.ok(escaped >= .7 && escaped <= .9, `champion escaped ${(escaped * 100).toFixed(1)}% of ${stood}`);
  assert.ok(creatures < escaped - .15, `creatures escaped ${(creatures * 100).toFixed(1)}%`);
});
