// A struck body gives way along the blow in every pose, also in the middle of its own swing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, type Duel, type Page } from './render-harness.ts';

const slots = [{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }];
const swing = { id: 1, kind: 'attack', shape: 'arc', weapon: 'sword', windup: .4, active: .1, recover: .3, t: .2, reach: 2 };

/** A duel in which A has just been hit. */
function struck(blow: object = {}, state: object = {}): { page: Page; duel: Duel; lean: (after?: number) => any } {
  const page = renderPage();
  const duel = page.sim.createBattle(slots, 1, 'temple');
  duel.time = 5;
  Object.assign(duel.fighters[0]!, { lastHurt: 5 }, state);
  page.render.onEvent({ type: 'hit', who: 0, by: 1, damage: 12, style: 'melee', dirX: 1, dirY: 0, ...blow }, duel);
  return { page, duel, lean: (after = 0) => { duel.time = 5 + after; return page.scope.HadesDraw.recoil(duel, duel.fighters[0]); } };
}

test('GIVEN a fighter in mid-swing WHEN a blow lands THEN the body is thrown along it at once and comes back up', () => {
  const { lean } = struck({}, { action: swing });
  const first = lean(), full = lean(.06), late = lean(.25);
  assert.ok(first.x > .1, 'the frame a hit-stop holds already shows it');
  assert.equal(first.y, 0);
  assert.ok(first.sink > 0);
  assert.ok(full.x > first.x && late.x < first.x && late.x > 0);
  assert.equal(lean(.4), null);
});

test('GIVEN blows of different weight WHEN they land THEN the heavier one throws the body further and for longer', () => {
  const [heavy, light, glance] = [{ heavy: true }, {}, { glance: true }].map(blow => struck(blow, { action: swing }).lean());
  assert.ok(heavy.x > light.x && light.x > glance.x);
  assert.ok(struck({ heavy: true }, { action: swing }).lean(.32));
  assert.equal(struck({}, { action: swing }).lean(.32), null);
});

test('GIVEN a big creature and a boss WHEN the same blow lands THEN each gives less than a person', () => {
  const person = struck({}, { action: swing }).lean().x;
  const big = struck({}, { action: swing, size: 1.5 }).lean().x;
  const { duel, lean } = struck({}, { action: swing, size: 1.5 });
  duel.fighters[0]!.kit = { ...duel.fighters[0]!.kit, casts: [] };
  const boss = lean().x;
  assert.ok(person > big && big > boss && boss > 0);
});

test('GIVEN the hurt pose already bends WHEN a blow lands on an idle fighter THEN the body leans half as far on top', () => {
  const ratio = struck({}, { action: null }).lean().x / struck({}, { action: swing }).lean().x;
  assert.ok(Math.abs(ratio - .5) < 1e-9);
});

test('GIVEN a fighter who is dead, dashing, leaping or frozen WHEN a blow lands THEN the body does not lean', () => {
  for (const state of [{ dead: true }, { dash: { kind: 'dash', until: 6 } }, { leap: {} }, { frozenUntil: 9 }]) {
    assert.equal(struck({}, state).lean(), null, JSON.stringify(state));
  }
});

test('GIVEN a heavy blow WHEN an echo and a spark land in the same instant THEN the heavy blow still decides the lean', () => {
  const { page, duel, lean } = struck({ heavy: true }, { action: swing });
  const before = lean();
  page.render.onEvent({ type: 'hit', who: 0, by: 1, damage: 3, style: 'magic' }, duel);
  page.render.onEvent({ type: 'hit', who: 0, by: 1, damage: 3, style: 'magic', dirX: -1, dirY: 0 }, duel);
  assert.deepEqual({ ...lean() }, { ...before });
});

test('GIVEN blows toward and away from the camera WHEN the body is drawn THEN it shortens or tips back and its feet stay put', () => {
  /** The matrix the struck fighter is drawn through. */
  const matrix = (blow: object) => {
    const { page, duel } = struck(blow, { action: swing });
    page.trace.log = [];
    page.render.draw(duel, 0);
    const leans = page.trace.log.map(e => /\.transform\(1,0,([^,]+),([^,]+),0,0\)$/.exec(e)).filter(m => m !== null).map(m => [Number(m[1]), Number(m[2])]);
    return leans.find(([, tall]) => tall! > .7)!;
  };
  assert.ok(matrix({ dirX: 1, dirY: 0 })[0]! < 0, 'the top goes right');
  assert.ok(matrix({ dirX: 0, dirY: 1 })[1]! < 1);
  const away = matrix({ dirX: 0, dirY: -1 })[1]!;
  assert.ok(away > 1 && away < 1.1);
});

test('GIVEN a swinger struck in the blow WHEN the smear is drawn THEN it leans with the blade', () => {
  const { page, duel } = struck({}, { action: { ...swing, t: .42 } });
  page.render.onEvent({ type: 'swing', who: 0, shape: 'arc', angle: 0, reach: 2, spread: 1, weapon: 'sword' }, duel);
  const leans = () => {
    page.trace.log = [];
    page.render.draw(duel, 0);
    return page.trace.log.filter(e => /\.transform\(1,0,/.test(e)).length;
  };
  const during = leans();
  duel.time = 5.4;
  // Without the recoil the body, the smear and its line over the bodies each lose their lean; the shadows keep theirs.
  assert.equal(during - leans(), 3);
});

test('GIVEN a champion behind a creature WHEN struck THEN the outline over the creature leans with the body', () => {
  const page = renderPage();
  const duel = page.sim.createBattle([slots[0], { entry: 'ash-hound', team: 1, name: 'H' }], 1, 'temple');
  const [hero, hound] = duel.fighters;
  Object.assign(hero!, { x: 0, y: 0, action: swing });
  Object.assign(hound!, { x: 0, y: .5, spawnUntil: 0 });
  const leans = () => {
    page.trace.log = [];
    page.render.draw(duel, 0);
    return page.trace.log.filter(e => /\.transform\(1,0,/.test(e)).length;
  };
  const still = leans();
  page.render.onEvent({ type: 'hit', who: 0, by: 1, damage: 9, style: 'melee', dirX: 1, dirY: 0 }, duel);
  assert.equal(leans() - still, 2);
});
