import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { loadHades } from '../src/adapters/arena.ts';
import { boutResult, runToEnd, BOUT_STEP, type BoutRequest, type SimApi } from '../src/rules/arena/index.ts';
import { roomBattle, finishRoom, type CatacombSim } from '../src/rules/catacombs.ts';
import { pitCard, PIT_MAP } from '../src/rules/pit.ts';
import { findDemo, type DemoSim } from '../src/rules/techniqueDemo.ts';
import { readShade } from '../src/rules/saveSafe.ts';

type Engine = Awaited<ReturnType<typeof loadHades>>['Sim'];
const engine: Engine = createRequire(import.meta.url)('../public/engine/sim.js');
const fixture = readFileSync(new URL('./fixtures/saves/v1-current.json', import.meta.url), 'utf8');

test('GIVEN a saved shade WHEN the Pit sends a rated request THEN the engine resolves the seeded card and reports the margin', () => {
  const shade = readShade(fixture);
  assert.ok(shade);
  const card = pitCard(shade);
  const request: BoutRequest = { slots: card.slots, map: PIT_MAP, seed: card.seed };
  assert.equal(request.seed, 2103074349);
  assert.deepEqual(request.slots.map(slot => slot.entry.boon), ['leech', 'storm']);
  const sim: SimApi = engine;
  const result = boutResult(sim, request.slots, request.seed, request.map);
  assert.equal(result.winner, 1);
  assert.equal(result.margin, 0.06926406926406926);
});

test('GIVEN the saved room WHEN the arena resolves the request THEN the wave and terminal fighter state reach the room rules', () => {
  const run = readShade(fixture)?.delve;
  assert.ok(run);
  const request: BoutRequest = roomBattle(run, run.champion);
  assert.equal(request.seed, 2539674830);
  assert.equal(request.map, 'temple-split~');
  assert.deepEqual(request.slots.map(slot => slot.entry.kit), ['murmillo', 'ash-hound', 'grave-wisp']);
  assert.equal(request.waves?.length, 1);
  assert.deepEqual(request.traps, []);
  const sim: CatacombSim = engine;
  const result = finishRoom(run, run.champion, sim);
  assert.ok(result?.won);
  assert.equal(result.kills, 4);
  assert.equal(Math.round(result.time * 60), 1134);
  assert.equal(run.hp, 240);
});

test('GIVEN the arena engine WHEN the demo searches for Shield Bash THEN it finds the first matching event', () => {
  const sim: DemoSim = engine;
  const clip = findDemo(sim, 'bash');
  assert.ok(clip.found);
  assert.equal(clip.seed, 2093588724);
  assert.equal(Math.round(clip.at * 60), 359);
});

test('GIVEN a substitute that never declares a winner WHEN both consumers reach the limit THEN the Pit draws and the room fails', () => {
  const shade = readShade(fixture);
  assert.ok(shade?.delve);
  const run = shade.delve;
  const sim = {
    createBattle: () => ({ winner: null, time: 0, events: [], fighters: [] }),
    step: (duel: unknown, dt: number) => {
      assert.ok(duel && typeof duel === 'object' && 'time' in duel && typeof duel.time === 'number');
      duel.time += dt;
    }
  } satisfies SimApi & CatacombSim;
  const card = pitCard(shade);
  assert.deepEqual(boutResult(sim, card.slots, card.seed, PIT_MAP), { winner: null, margin: 0 });
  assert.equal(finishRoom(run, run.champion, sim)?.won, false);
  assert.equal(run.end, 'fell');
});

test('GIVEN a bout that ends on its third step WHEN the arena runs it THEN it stops there with each event batch dropped', () => {
  const duel = { winner: null as number | null, time: 0, events: ['created'] as string[] };
  const seen: number[] = [];
  const sim = {
    step: (bout: typeof duel, dt: number) => {
      seen.push(bout.events.length);
      bout.time += dt;
      bout.events.push('hit');
      if (seen.length === 3) bout.winner = 1;
    }
  };
  assert.equal(runToEnd(sim, duel), duel);
  assert.deepEqual(seen, [1, 0, 0]);
  assert.deepEqual([duel.winner, duel.time, duel.events], [1, 3 * BOUT_STEP, []]);
  runToEnd(sim, duel);
  assert.equal(seen.length, 3);
});

test('GIVEN a shorter time limit WHEN nobody wins THEN the arena stops at that limit', () => {
  const duel = { winner: null, time: 0, events: [] };
  runToEnd({ step: (bout: typeof duel, dt: number) => { bout.time += dt; } }, duel, 1);
  assert.equal(Math.round(duel.time / BOUT_STEP), 60);
  assert.equal(duel.winner, null);
});
