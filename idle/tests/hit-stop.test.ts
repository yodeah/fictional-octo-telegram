// The hit stops of the live hunt (fight/hitStop.ts): the picture holds on a heavy blow, catches up,
// and still shows the fall when the hunt makes the kill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { loadHades } from '../src/adapters/arena.ts';
import { flatPicture, hitStop, huntClock, MOST_BEHIND, playHunt } from '../src/fight/hitStop.ts';
import { enemyFighter, lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { shadeHunt } from '../src/rules/farm.ts';
import { planBout } from '../src/rules/huntBout.ts';
import { hash } from '../src/rules/rng.ts';

const sim: Awaited<ReturnType<typeof loadHades>>['Sim'] = createRequire(import.meta.url)('../public/engine/sim.js');
const FRAME = 1 / 60;

const bouts = (level: number, id: string, kills: number) => {
  const shade = sampleShade('Shade', level, 'blade'), enemy = enemyById(id)!;
  const { ttk, cycle } = shadeHunt(shade, enemy);
  return Array.from({ length: kills }, (_, i) => {
    const bout = planBout(sim, lineup(shadeFighter(shade), enemyFighter(enemy)), hash(`${shade.seed}:hunt:${id}:${i}`) >>> 0, enemy.zone);
    return { ...bout, ttk, cycle, duel: () => sim.createBattle(bout.slots, bout.seed, enemy.zone) };
  });
};
const firstBout = (level: number, id: string) => bouts(level, id, 1)[0]!;

/** Plays one hunt cycle frame by frame from `from` seconds into it. */
function watch(bout: ReturnType<typeof firstBout>, stops: boolean, { from = 0, ttk = bout.ttk } = {}) {
  const duel = bout.duel(), clock = huntClock();
  const seen = { fall: NaN, held: 0, behind: 0, longest: 0, blows: 0 };
  let still = 0, at = 0;
  for (let t = from; t < bout.cycle; t += FRAME) {
    const picture = flatPicture(sim, duel, e => {
      if (e.type === 'death' && Number.isNaN(seen.fall)) seen.fall = t;
      if (e.type === 'hit' && (e.heavy || e.critical) && clock.at < ttk) seen.blows++;
    });
    playHunt(picture, bout.kill, clock, t, ttk, stops);
    assert.ok(clock.at >= at - 1e-9 && clock.at <= t + 1e-9, 'the picture runs forward, never ahead of the save');
    at = clock.at;
    seen.behind = Math.max(seen.behind, t - clock.at);
    still = clock.stop > 0 ? still + 1 : 0;
    if (still === 1) seen.held++;
    seen.longest = Math.max(seen.longest, still);
  }
  return seen;
}

test('GIVEN the hit stop rules WHEN each kind of event happens THEN it holds as long as in a watched bout', () => {
  assert.equal(hitStop({ type: 'hit' }, false, false), .02);
  assert.equal(hitStop({ type: 'hit', critical: true }, false, false), .055);
  assert.equal(hitStop({ type: 'hit', heavy: true }, false, false), .08);
  assert.equal(hitStop({ type: 'block', perfect: true }, false, false), .07);
  assert.equal(hitStop({ type: 'block' }, false, false), 0);
  assert.equal(hitStop({ type: 'parry' }, false, false), .05);
  assert.equal(hitStop({ type: 'death' }, false, true), .14);
  assert.equal(hitStop({ type: 'death' }, false, false), 0);
  assert.equal(hitStop({ type: 'swing' }, false, false), 0);
});

test('GIVEN a pack of creatures WHEN blows land and one falls THEN only the fall holds the picture', () => {
  assert.equal(hitStop({ type: 'hit', heavy: true }, true, false), 0);
  assert.equal(hitStop({ type: 'death' }, true, false), .07);
});

test('GIVEN shades at levels 6, 45 and 85 WHEN ten kills each play THEN every fall is on time and stops never pile up', () => {
  let held = 0, blows = 0;
  for (const [level, id] of [[6, 'reaver'], [45, 'duelist'], [85, 'reaper']] as const) {
    for (const bout of bouts(level, id, 10)) {
      const seen = watch(bout, true);
      assert.ok(seen.fall >= bout.ttk - 1e-9 && seen.fall < bout.ttk + 2 * FRAME, `level ${level}: fell at ${seen.fall}, due ${bout.ttk}`);
      assert.ok(seen.behind <= MOST_BEHIND + FRAME, `level ${level}: trailed by ${seen.behind}`);
      assert.ok(seen.longest <= Math.ceil(MOST_BEHIND / FRAME), `level ${level}: held ${seen.longest} frames`);
      held += seen.held;
      blows += seen.blows;
    }
  }
  assert.ok(blows > 0 && held > 30, `${held} stops for ${blows} heavy or critical blows`);
});

test('GIVEN a hunt with stops WHEN the picture runs between them THEN it gains on the save and is home at the kill', () => {
  const bout = firstBout(45, 'duelist'), duel = bout.duel(), clock = huntClock();
  let behind = 0, stops = 0;
  for (let t = 0; t < bout.ttk; t += FRAME) {
    const before = clock.stop;
    playHunt(flatPicture(sim, duel, () => {}), bout.kill, clock, t, bout.ttk, true);
    const now = t - clock.at;
    if (before === 0 && clock.stop === 0 && behind > .02) assert.ok(now < behind, 'gains on the save between stops');
    if (before === 0 && clock.stop > 0) stops++;
    behind = now;
  }
  assert.ok(stops > 3);
  assert.ok(behind < 1e-9, 'home at the kill');
});

test('GIVEN stops turned off WHEN the hunt plays a kill THEN the picture never holds or trails', () => {
  const calm = watch(firstBout(6, 'reaver'), false);
  assert.equal(calm.held, 0);
  assert.equal(calm.behind, 0);
});

test('GIVEN a hunt opened after its kill WHEN it first plays THEN it shows the fall at once without a stop', () => {
  const bout = firstBout(6, 'reaver'), late = watch(bout, true, { from: bout.ttk + 2 });
  assert.equal(late.held, 0);
  assert.equal(late.fall, bout.ttk + 2);
});

test('GIVEN a hunt in a hidden tab WHEN it comes back seconds later THEN the picture is at the present with no stop', () => {
  const bout = firstBout(6, 'reaver'), duel = bout.duel(), clock = huntClock();
  playHunt(flatPicture(sim, duel, () => {}), bout.kill, clock, 1, bout.ttk, true);
  playHunt(flatPicture(sim, duel, () => {}), bout.kill, clock, 7, bout.ttk, true);
  assert.deepEqual([clock.at, clock.stop], [7, 0]);
});

test('GIVEN a picture held mid stop WHEN the time to kill shortens past it THEN the stop ends and the kill is not late', () => {
  const bout = firstBout(6, 'reaver'), duel = bout.duel(), clock = huntClock();
  playHunt(flatPicture(sim, duel, () => {}), bout.kill, clock, 7, bout.ttk, true);
  clock.stop = .1;
  clock.at = 6.9;
  playHunt(flatPicture(sim, duel, () => {}), bout.kill, clock, 7 + FRAME, 7, true);
  assert.equal(clock.stop, 0);
  assert.ok(clock.at >= 7);
});

test('GIVEN a kill too quick for its bout WHEN the hurried picture plays THEN the fall is still on time', () => {
  for (const bout of bouts(45, 'duelist', 3)) {
    const ttk = bout.kill / 2.5, seen = watch(bout, true, { ttk });
    assert.ok(seen.fall >= ttk - 1e-9 && seen.fall < ttk + 2 * FRAME, `fell at ${seen.fall}, due ${ttk}`);
    assert.ok(seen.behind <= MOST_BEHIND + FRAME);
  }
});
