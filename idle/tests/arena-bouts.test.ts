// Rated bouts recorded before any arena code is extracted (issue 239). A changed digest means the same
// seed no longer replays the same fight. Re-record only for an intended rules or engine change, by
// writing record(request) from bouts.ts into the fixture's "expected". The unrated Fight Sim hash is
// sim-identity.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, record, type Duel } from './bouts.ts';
import { BOUT_STEP, type BoutRequest } from '../src/rules/arena/index.ts';
import { boutResult, BOUT_LIMIT } from '../src/rules/pit.ts';
import { finishRoom, practiceChampion, roomBattle, ROOM_LIMIT, type ChampionId, type Run } from '../src/rules/catacombs.ts';
import { planBout } from '../src/rules/huntBout.ts';
import { findDemo, type DemoSim } from '../src/rules/techniqueDemo.ts';
import { findSignatureDemo } from '../src/rules/signatureDemo.ts';
import type { LineupSlot } from '../src/rules/build.ts';

interface Fixture { request: BoutRequest; expected: ReturnType<typeof record> }
interface RoomFixture extends Fixture { champion: ChampionId; level: number; run: Run }
const read = <T = Fixture>(name: string): T => JSON.parse(readFileSync(new URL(`./fixtures/bouts/${name}.json`, import.meta.url), 'utf8'));
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Records the request twice, so a fixture can't pass on state left behind by a bout. */
function replay({ request, expected }: Fixture) {
  const first = record(request);
  assert.deepEqual(record(request), first);
  assert.deepEqual(first, expected);
  assert.equal(first.draws, first.sourceDraws);
  return first;
}

/** The production headless loop for a wager ends on the recorded step with the recorded winner. */
function settlesAsPit(name: string) {
  const { request, expected } = read(name);
  let steps = 0;
  const counting = { createBattle: engine.createBattle, step: (duel: unknown, dt: number) => { steps++; engine.step(duel, dt); } };
  const side = expected.fighters.filter(f => f.team === expected.winner);
  const margin = side.reduce((sum, f) => sum + Math.max(0, f.hp), 0) / side.reduce((sum, f) => sum + f.maxHP, 0);
  assert.deepEqual(boutResult(counting, request.slots, request.seed, request.map), { winner: expected.winner, margin });
  assert.equal(steps, expected.steps);
}

test('GIVEN a rated bout with a second weapon WHEN it is replayed THEN each swap, draw, death and HP total matches', () => {
  const result = replay(read('weapon-swap'));
  assert.equal(result.marks.filter(m => m.includes(' swap ')).length, 4);
  settlesAsPit('weapon-swap');
});

test('GIVEN a rated 2v2 with a boon a side WHEN it is replayed THEN boons, events, draws, deaths and HP match', () => {
  const result = replay(read('pairs-boons'));
  assert.equal(result.marks.filter(m => m.startsWith('0 boon ')).length, 4);
  settlesAsPit('pairs-boons');
});

/** Builds the room's request from its run, replays it and settles the room through the rules. */
function settlesAsRoom(name: string, marks: string[], carried: number) {
  const fixture = read<RoomFixture>(name);
  const champion = practiceChampion(fixture.champion, fixture.level);
  const { dress: _, ...request } = roomBattle(fixture.run, champion);
  assert.deepEqual(JSON.parse(JSON.stringify(request)), fixture.request);
  const result = replay(fixture);
  for (const mark of marks) assert.ok(result.marks.some(m => m.includes(mark)), mark);
  const run = structuredClone(fixture.run);
  const settled = finishRoom(run, champion, engine);
  assert.ok(settled);
  assert.equal(settled.won, result.winner === 0);
  assert.equal(settled.time, result.time);
  assert.equal(settled.kills, result.fighters.filter(f => f.team === 1 && f.dead).length);
  // The life carried on: an ordinary room heals after the bout, the boss room ends the run.
  assert.equal(run.hp, carried);
}

test('GIVEN a boss that calls reinforcements WHEN the room is replayed and settled THEN events, draws, deaths, HP and the result match', () => {
  settlesAsRoom('boss-reinforcements', [' phase ', ' spawn '], 106);
});

test('GIVEN a trapped room WHEN it is replayed and settled THEN events, draws, deaths, HP and the result match', () => {
  settlesAsRoom('trapped-room', [' trap ', ' trapHit '], 240);
});

/** An engine in which nobody ever wins, counting what each consumer asks of it. */
function stalemate() {
  const bouts: { seed: number; steps: number; duel: Duel }[] = [];
  const createBattle = (_: unknown, seed: number): Duel => {
    const duel: Duel = { time: 0, winner: null, events: [], fighters: [], random: () => 0 };
    bouts.push({ seed, steps: 0, duel });
    return duel;
  };
  const step = (duel: unknown, dt: number) => {
    assert.equal(dt, BOUT_STEP);
    const bout = bouts.at(-1)!;
    assert.equal(duel, bout.duel);
    bout.steps++;
    bout.duel.time += dt;
  };
  return { bouts, createBattle, step };
}
// 150 and 45 seconds of summed 1/60 steps; float error decides the last one.
const stepsTo = (limit: number) => { let steps = 0; for (let t = 0; t < limit; t += BOUT_STEP) steps++; return steps; };

test('GIVEN a bout nobody wins WHEN the Pit and a room run it THEN both stop at 150 seconds, as a draw and as a fall', () => {
  assert.deepEqual([BOUT_LIMIT, ROOM_LIMIT, stepsTo(150)], [150, 150, 9000]);
  const pit = stalemate();
  const { request } = read('weapon-swap');
  assert.deepEqual(boutResult(pit, request.slots, request.seed), { winner: null, margin: 0 });
  assert.deepEqual(pit.bouts.map(b => b.steps), [9000]);
  const room = stalemate();
  const fixture = read<RoomFixture>('trapped-room');
  const run = structuredClone(fixture.run);
  // finishRoom reads the champion's life even from a draw, so give the substitute two fighters.
  const sim = {
    step: room.step,
    createBattle: (slots: LineupSlot[], seed: number) => Object.assign(room.createBattle(slots, seed),
      { fighters: [0, 1].map(team => ({ name: '', team, hp: 1, maxHP: 1, weapon: '' })) })
  };
  assert.equal(finishRoom(run, practiceChampion(fixture.champion, fixture.level), sim)?.won, false);
  assert.deepEqual([run.end, run.hp, room.bouts[0]!.steps], ['fell', 0, 9000]);
});

test('GIVEN a hunt bout nobody wins WHEN it is planned THEN it takes the first try after four weakening rounds of eight', () => {
  const sim = stalemate();
  const { request } = read('weapon-swap');
  const plan = planBout(sim, request.slots, 100, 'forge');
  assert.equal(sim.bouts.length, 33);
  assert.ok(sim.bouts.every(b => b.steps === 9000));
  assert.equal(plan.seed, 132);
  assert.equal(plan.kill, sim.bouts.at(-1)!.duel.time);
  assert.equal(plan.slots[1]!.entry.stats!.hp, Math.ceil(request.slots[1]!.entry.stats!.hp! / 16));
});

test('GIVEN techniques that never fire WHEN the demos search THEN each gives up after 120 bouts of 45 seconds', () => {
  assert.equal(stepsTo(45), 2701);
  for (const search of [(sim: DemoSim) => findDemo(sim, 'bash'), (sim: DemoSim) => findSignatureDemo(sim, 'bonesaw@1')]) {
    const sim = stalemate();
    const clip = search(sim);
    assert.deepEqual([clip.found, clip.at, clip.start, clip.end], [false, 2, 0, 4.2]);
    assert.equal(clip.seed, sim.bouts[0]!.seed);
    assert.equal(sim.bouts.length, 120);
    assert.ok(sim.bouts.every(b => b.steps === 2701));
  }
});

// Neither runs without a DOM, so their clocks are pinned in the source.
test('GIVEN the watched arena and the Fight Sim WHEN their clocks are read THEN only the arena has a draw limit', () => {
  const view = source('../src/fight/FightView.tsx');
  assert.match(view, /^const STEP = 1 \/ 60;$/m);
  assert.match(view, /^const LIMIT = 150;$/m);
  assert.match(view, /duel\.winner === null && duel\.time >= LIMIT && settle < 0/);
  const fightSim = source('../public/engine/main.js');
  assert.match(fightSim, /const step = 1 \/ 60;/);
  assert.match(fightSim, /const speeds = \[1, 2, \.5\];/);
  assert.doesNotMatch(fightSim, /duel\.time\s*[<>]/);
});
