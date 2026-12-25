// The catacombs run rules (docs/catacombs.md). Most walk a run with a sim that only says who won;
// the bouts themselves are covered by packs.test.ts and catacombs-balance.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { sampleShade, shadeFighter } from '../src/rules/build.ts';
import { xpToNext } from '../src/rules/curve.ts';
import { goldPerKill } from '../src/rules/enemies.ts';
import {
  boonOffers, BOONS, BOON_IDS, boonValue, doorsFor, DUNGEONS, enterDoor, finishRoom, leave, roomBattle,
  startRun, takeBoon, type CatacombSim, type DungeonId, type Run
} from '../src/rules/catacombs.ts';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js') as CatacombSim;
const blade = shadeFighter(sampleShade('Varro', 30, 'blade'));
const staff = shadeFighter(sampleShade('Livia', 30, 'staff'));

/** A sim in which every bout ends at once: the champion wins, or with `fall` the creatures do. */
const fake = (fall = false): CatacombSim => ({
  createBattle: (slots, _seed, _map, { waves }) => ({
    winner: null, time: 0, events: [],
    fighters: [...slots, ...waves.flatMap(w => w.slots)].map((s, i) => ({
      team: s.team, hp: i ? 25 : fall ? 0 : slots[0]!.entry.stats.hp, maxHP: 100, dead: i > 0 ? !fall : fall
    }))
  }),
  step(duel) { const d = duel as ReturnType<CatacombSim['createBattle']>; d.time = 1; d.winner = fall ? 1 : 0; }
});

const start = (dungeon: DungeonId, seed: number, practice = false) => startRun(dungeon, 30, blade.entry.stats.hp, seed, practice);

/** Walks a run to its end, taking a door and a boon by the seed, and shows every step to see. */
function walk(run: Run, see: { doors?: (run: Run) => void; offers?: (run: Run) => void } = {}) {
  let turn = run.seed;
  while (run.phase !== 'over') {
    turn = (turn * 31 + 7) % 1009;
    if (run.phase === 'doors') { see.doors?.(run); assert.equal(enterDoor(run, turn % doorsFor(run).length), null); }
    else if (run.phase === 'boon') { see.offers?.(run); assert.equal(takeBoon(run, turn % boonOffers(run).length), null); }
    else assert.ok(finishRoom(run, blade, fake()));
  }
  return run;
}

test('every run keeps the room table', () => {
  for (const dungeon of [1, 2, 3] as DungeonId[]) {
    const [min, max] = DUNGEONS[dungeon].rooms;
    const lengths = new Set<number>(), counts = new Set<number>(), kinds = new Set<string>();
    for (let seed = 1; seed <= 500; seed++) {
      const seen: string[] = [];
      const run = start(dungeon, seed);
      assert.ok(run.length >= min && run.length <= max, `length ${run.length}`);
      lengths.add(run.length);
      walk(run, {
        doors: r => {
          const n = r.room + 1, doors = doorsFor(r), where = `dungeon ${dungeon} seed ${seed} room ${n}`;
          assert.deepEqual(doorsFor(r), doors, where);
          assert.ok(doors.length >= 1 && doors.length <= 3, where);
          if (n < run.length - 1) counts.add(doors.length);
          const kindsHere = doors.map(d => d.kind);
          kindsHere.forEach(k => kinds.add(k));
          if (n === 1) assert.ok(kindsHere.every(k => k === 'fight'), where);
          if (n === run.length) assert.deepEqual(kindsHere, ['boss'], where);
          else assert.ok(!kindsHere.includes('boss'), where);
          if (n === run.length - 1) assert.deepEqual(kindsHere, ['font'], where);
          if (n <= run.length / 3) assert.ok(!kindsHere.includes('elite') && !kindsHere.includes('hoard'), where);
          const last = r.door?.kind;
          if (last === 'elite') assert.ok(!kindsHere.includes('elite'), where);
          if (last === 'font') assert.ok(!kindsHere.includes('font'), where);
          const offered = doors.map(d => d.kind === 'fight' ? `fight ${[...d.creatures].sort()}` : d.kind);
          assert.equal(new Set(offered).size, offered.length, where);
          for (const d of doors) {
            if (d.kind === 'fight') assert.equal(d.waves.length, n > run.length / 2 ? 3 : 2, where);
            if (d.kind === 'elite') assert.ok(d.creatures.includes(d.elite!.creature), where);
          }
        }
      });
      // Walk the kinds actually taken: no font or elite twice running.
      const replay = start(dungeon, seed);
      walk(replay, { doors: r => { if (r.door) seen.push(r.door.kind); } });
      assert.ok(!seen.some((k, i) => i && (k === 'font' || k === 'elite') && seen[i - 1] === k), `${seed}: ${seen}`);
      assert.equal(run.end, 'cleared');
      assert.equal(run.room, run.length);
    }
    assert.equal(lengths.size, max - min + 1);
    assert.deepEqual([...counts].sort(), [1, 2, 3]);
    assert.deepEqual([...kinds].sort(), ['boss', 'elite', 'fight', 'font', 'hoard']);
  }
});

test('the three offers differ and an Epic boon is not offered again', () => {
  const offered = new Set<string>(), ranks = new Set<number>();
  let upgrades = 0;
  for (const dungeon of [1, 2, 3] as DungeonId[]) for (let seed = 1; seed <= 500; seed++) {
    walk(start(dungeon, seed), {
      offers: r => {
        const offers = boonOffers(r);
        assert.deepEqual(boonOffers(r), offers);
        assert.equal(offers.length, 3);
        assert.equal(new Set(offers.map(o => o.id)).size, 3);
        for (const o of offers) {
          const held = r.boons.find(b => b.id === o.id);
          if (held) { assert.ok(held.rank < 2); assert.equal(o.rank, held.rank + 1); assert.equal(o.from, held.rank); upgrades++; }
          offered.add(o.id);
          ranks.add(o.rank);
        }
      }
    });
  }
  assert.equal(offered.size, BOON_IDS.length);
  assert.equal(ranks.size, 3);
  assert.ok(upgrades > 0);
});

test('a practice run is never offered obols', () => {
  for (let seed = 1; seed <= 300; seed++) {
    walk(start(3, seed, true), { offers: r => assert.ok(boonOffers(r).every(o => o.id !== 'favor')) });
  }
});

/** A run stood in the first fight of the given kind, or the boss room. */
function roomOf(kind: string, dungeon: DungeonId = 2): Run {
  for (let seed = 1; seed < 500; seed++) {
    const run = start(dungeon, seed);
    while (run.phase !== 'over') {
      if (run.phase === 'doors') {
        const i = doorsFor(run).findIndex(d => d.kind === kind);
        enterDoor(run, Math.max(0, i));
        if (i >= 0) return run;
      } else if (run.phase === 'boon') takeBoon(run, 0);
      else finishRoom(run, blade, fake());
    }
  }
  throw new Error(`no ${kind} room`);
}

test('finishRoom gives the same result twice, on the real sim', () => {
  for (const kind of ['fight', 'elite', 'hoard', 'boss']) {
    const run = roomOf(kind), copy = structuredClone(run);
    assert.deepEqual(finishRoom(run, blade, sim), finishRoom(copy, blade, sim), kind);
    assert.deepEqual(run, copy, kind);
    assert.equal(finishRoom(run, blade, sim), null, 'the room is done');
  }
});

test('GIVEN a run with boons WHEN the room bout is built THEN rule boons move numbers and the rest become blessings', () => {
  const run = roomOf('boss');
  const plain = roomBattle(run, blade);
  run.boons = [
    { id: 'heavy', rank: 2 }, { id: 'stone', rank: 1 }, { id: 'bane', rank: 2 }, { id: 'ember', rank: 0 },
    { id: 'swift', rank: 1 }, { id: 'ward', rank: 2 }
  ];
  const boosted = roomBattle(run, blade);
  const [hero, boss] = boosted.slots, [plainHero, plainBoss] = plain.slots;
  assert.equal(hero!.entry.stats.power.melee, plainHero!.entry.stats.power.melee * 1.26);
  assert.equal(boss!.entry.stats.power.melee, plainBoss!.entry.stats.power.melee * .85);
  assert.ok(Math.abs(boss!.entry.stats.hp - plainBoss!.entry.stats.hp * .75) <= 1);
  assert.deepEqual((hero!.entry as any).blessings, { ember: { burnShare: .4 }, ward: { share: .17 }, swift: { charges: 1, recharge: .85 } });
  assert.equal((hero!.entry as any).startHp, run.hp);
  const duel = sim.createBattle(boosted.slots, boosted.seed, boosted.map, { waves: boosted.waves }) as any;
  assert.equal(duel.fighters[0].maxCharges, duel.fighters[0].kit.charges + 1);
  assert.ok(duel.fighters[0].ward > 0);
  // The staff takes the full blow; blades and bows are spared some.
  assert.ok(roomBattle(run, staff).slots[1]!.entry.stats.power.melee > boss!.entry.stats.power.melee);
});

test('elites carry their trait into the bout', () => {
  const traits = new Set<string>();
  for (let seed = 1; seed < 400 && traits.size < 3; seed++) {
    const run = start(2, seed);
    while (run.phase !== 'over' && run.door?.kind !== 'elite') {
      if (run.phase === 'doors') enterDoor(run, Math.max(0, doorsFor(run).findIndex(d => d.kind === 'elite')));
      else if (run.phase === 'boon') takeBoon(run, 0);
      else finishRoom(run, blade, fake());
    }
    if (run.door?.kind !== 'elite' || run.phase !== 'fight') continue;
    const { slots, waves, seed: bout, map } = roomBattle(run, blade);
    const elites = slots.filter(s => (s.entry as any).elite);
    assert.equal(elites.length, 1);
    const duel = sim.createBattle(slots, bout, map, { waves }) as any;
    sim.step(duel, 1 / 60);
    const elite = duel.fighters.find((f: any) => f.kit.elite);
    assert.equal(elite.size, 1.35);
    const trait = run.door.elite!.trait;
    if (trait === 'shielded') assert.equal(elite.ward, Math.round(elite.maxHP * .25));
    if (trait === 'frenzied') assert.equal(elite.haste, 1.2);
    if (trait === 'burning') assert.equal(elite.stats.sig.kind, 'burn');
    traits.add(trait);
  }
  assert.equal(traits.size, 3);
});

test('GIVEN a run between rooms WHEN life carries over THEN rooms heal and Long Breath raises the maximum', () => {
  const run = start(1, 4);
  run.hp = Math.round(run.maxHp * .4);
  enterDoor(run, 0);
  const before = run.hp;
  const hurt: CatacombSim = {
    createBattle: fake().createBattle,
    step(duel) { const d = duel as any; d.time = 1; d.winner = 0; d.fighters[0].hp = before - 10; }
  };
  finishRoom(run, blade, hurt);
  assert.equal(run.hp, before - 10 + Math.round(run.maxHp * .15));

  run.phase = 'boon';
  const max = run.maxHp;
  // Find a seed whose first offer is Long Breath.
  for (run.seed = 1; boonOffers(run)[0]!.id !== 'breath'; run.seed++);
  const hp = run.hp;
  takeBoon(run, 0);
  const gained = run.maxHp - max;
  assert.equal(run.maxHp, Math.round(max * (1 + boonValue(run, 'breath'))));
  assert.equal(run.hp, hp + gained);
  assert.ok(BOONS.breath.values.includes(boonValue(run, 'breath')));
});

test('a font heals at the door and leaves you at the next doors', () => {
  for (let seed = 1; seed < 100; seed++) {
    const run = start(1, seed);
    while (run.phase !== 'over' && run.room < run.length - 2) {
      if (run.phase === 'doors') enterDoor(run, 0);
      else if (run.phase === 'boon') takeBoon(run, 0);
      else finishRoom(run, blade, fake());
    }
    if (run.phase === 'boon') takeBoon(run, 0);
    if (run.phase === 'fight') finishRoom(run, blade, fake());
    if (run.phase === 'boon') takeBoon(run, 0);
    assert.equal(run.room, run.length - 2);
    run.hp = 10;
    enterDoor(run, 0);
    assert.equal(run.phase, 'doors');
    assert.equal(run.door!.kind, 'font');
    assert.equal(run.hp, 10 + Math.round(run.maxHp * .35));
  }
});

test('a cleared run pays its share, a fall halves the obols and walking out keeps them', () => {
  const cleared = walk(start(2, 8));
  assert.equal(cleared.end, 'cleared');
  // The dungeon's share of the level's XP, to within the rounding of each room; obols a hoard can only add to.
  assert.ok(Math.abs(cleared.xp - xpToNext(30) * DUNGEONS[2].xp) <= cleared.length, `${cleared.xp}`);
  assert.ok(cleared.gold >= goldPerKill(30) * 25 * .95, `${cleared.gold}`);

  const run = start(2, 8);
  enterDoor(run, 0);
  finishRoom(run, blade, fake());
  if (run.phase === 'boon') takeBoon(run, 0);
  const { xp, gold } = run, left = structuredClone(run);
  leave(left);
  assert.deepEqual([left.phase, left.end, left.xp, left.gold], ['over', 'left', xp, gold]);
  enterDoor(run, 0);
  while (run.phase !== 'fight') { if (run.phase === 'boon') takeBoon(run, 0); else enterDoor(run, 0); }
  const banked = run.gold;
  const result = finishRoom(run, blade, fake(true))!;
  assert.equal(result.won, false);
  assert.deepEqual([run.phase, run.end, run.hp, run.gold], ['over', 'fell', 0, Math.floor(banked / 2)]);
  assert.equal(enterDoor(run, 0), 'There is no door to take now.');
  assert.deepEqual(doorsFor(run), []);
});

test('a fall in the boss room says how much life the hound had left', () => {
  const run = roomOf('boss');
  assert.equal(finishRoom(run, blade, fake(true))!.bossLeft, .25);
});
