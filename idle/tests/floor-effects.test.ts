// Rings and dust that lie on the floor go under the bodies, so a heavy blow never buries the one it struck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, type Page } from './render-harness.ts';

const slots = [{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }];

/** A fresh duel with nothing on screen but the two fighters. */
function standing() {
  const page = renderPage();
  const duel = page.sim.createBattle(slots, 1, 'temple');
  page.render.draw(duel, 0);
  return { page, duel, draw: page.scope.HadesDraw };
}

/** What a piece of drawing writes to the canvas. */
function traced(page: Page, paint: () => void): string[] {
  page.trace.log = [];
  paint();
  return page.trace.log;
}

/** Where the fighters are painted. The copy taken of a new pose for its shadow is stamped at 0,0. */
const bodies = (log: string[]) => log.flatMap((e, i) => /\.drawImage\(s\d+,(?!0,0,)/.test(e) ? [i] : []);
const colored = (log: string[], color: string) => log.flatMap((e, i) => e.endsWith(`Style=${color}`) ? [i] : []);
const ring = (z: number, color: string, age = .1) => ({ x: 0, y: 0, z, r: .3, to: 1.5, age, life: .4, color });
const mote = (more: object) => ({ x: 0, y: 0, z: .1, vx: 1, vy: 0, vz: 0, gravity: 0, size: .1, life: 1, age: 0, glowing: false, stain: false, low: false, ...more });

test('GIVEN a ring on the floor and one at chest height WHEN a frame is drawn THEN the first is flat and under both bodies and the second is round and over them', () => {
  const { page, duel, draw } = standing();
  draw.state.rings = [ring(1.15, 'high'), ring(.6, 'flat')];
  const log = traced(page, () => page.render.draw(duel, 0));
  const [flat] = colored(log, 'flat'), [high] = colored(log, 'high');
  assert.equal(bodies(log).length, 2);
  assert.ok(bodies(log).every(body => flat! < body && body < high!));
  const radii = (from: number) => {
    const ellipse = log.slice(from).find(e => e.includes('.ellipse('));
    assert.ok(ellipse);
    const [, , width, height] = ellipse.split(',').map(Number);
    return height! / width!;
  };
  assert.ok(Math.abs(radii(flat!) - draw.K) < 1e-9);
  assert.equal(radii(high!), 1);
});

test('GIVEN a ring that has not started yet WHEN both passes are drawn THEN neither paints it', () => {
  const { page, draw } = standing();
  draw.state.rings = [ring(.05, 'later', -.1)];
  assert.equal(colored(traced(page, () => { draw.drawRings(true); draw.drawRings(false); }), 'later').length, 0);
});

test('GIVEN dust at the feet and blood at the wound WHEN a frame is drawn THEN the dust is under both bodies and the blood over them', () => {
  const { page, duel, draw } = standing();
  draw.state.particles = [mote({ color: 'blood', stain: true, z: 1.2 }), mote({ color: 'dust', low: true })];
  const log = traced(page, () => page.render.draw(duel, 0));
  const [dust, ...moreDust] = colored(log, 'dust'), [blood, ...moreBlood] = colored(log, 'blood');
  assert.deepEqual([moreDust, moreBlood], [[], []]);
  assert.ok(bodies(log).every(body => dust! < body && body < blood!));
});

test('GIVEN a maul WHEN its blow lands THEN the chips and dust are low and the blood is not', () => {
  const { page, duel, draw } = standing();
  page.render.onEvent({ type: 'swing', who: 0, shape: 'slam', angle: 0, reach: 1.7, radius: 1.4, weapon: 'maul', heavy: true }, duel);
  const chips: number = draw.state.particles.length;
  assert.ok(chips > 0 && draw.state.particles.every((p: { low: boolean }) => p.low));
  duel.fighters[0]!['weapon'] = 'maul';
  page.render.onEvent({ type: 'hit', who: 1, by: 0, damage: 40, style: 'melee', heavy: true, dirX: 1, dirY: 0, x: 1, y: 0 }, duel);
  const landed: { stain: boolean; low: boolean }[] = draw.state.particles.slice(chips);
  assert.ok(landed.some(p => p.stain) && landed.some(p => p.low));
  assert.ok(landed.every(p => p.stain !== p.low));
});

test('GIVEN molten iron WHEN it splashes up from the floor THEN it still glows over the bodies', () => {
  const { page, duel, draw } = standing();
  page.render.onEvent({ type: 'burst', who: 0, cast: 'slag', spots: [{ x: 0, y: 0 }] }, duel);
  assert.ok(draw.state.particles.length > 0);
  assert.ok(draw.state.particles.every((p: { glowing: boolean; low: boolean }) => p.glowing && !p.low));
  const log = traced(page, () => page.render.draw(duel, 0));
  const fire = colored(log, '#ffb02e');
  assert.ok(fire.length > 0 && bodies(log).length === 2);
  assert.ok(Math.min(...fire) > Math.max(...bodies(log)));
});

test('GIVEN a Dash-strike and a block WHEN both rings expand THEN the dash stays under the fighters and the block stays above them', () => {
  const { page, duel, draw } = standing();
  page.render.onEvent({ type: 'dashstrike', who: 0 }, duel);
  page.render.onEvent({ type: 'block', who: 1, by: 0, x: 0, y: 0, dirX: 1, dirY: 0 }, duel);
  const log = traced(page, () => page.render.draw(duel, .1));
  const rings = (color: string) => colored(log, color).filter(i => log.slice(i, i + 6).some(e => e.includes('.ellipse(')));
  const [dash] = rings(draw.looks[0].trim);
  const [block] = rings('#ffe2a0');
  assert.equal(bodies(log).length, 2);
  assert.ok(bodies(log).every(body => dash! < body && body < block!));
});

test('GIVEN a boss being introduced WHEN it howls THEN its ring is on the floor under it in that same frame', () => {
  const page = renderPage();
  const duel = page.sim.createBattle([slots[0], { entry: 'gate-hound', team: 1, name: 'Hound' }], 1, 'temple-gate');
  page.render.draw(duel, 0, { intro: .5 });
  const log = traced(page, () => page.render.draw(duel, 0, { intro: .6 }));
  const [howl] = colored(log, '#c88aff').filter(i => log.slice(i, i + 6).some(e => e.includes('.ellipse(')));
  assert.ok(howl !== undefined && bodies(log).every(body => howl < body));
});
