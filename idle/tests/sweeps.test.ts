// The smear of a swing and the copies left by a dash lie behind the bodies, so fighters stay readable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, type Duel, type Page } from './render-harness.ts';

interface Item { y: number; draw: () => void }

const slots = [{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }];

/** A swings at B, who stands farther from the camera. */
function swung(shape: string, far = { x: 1, y: -1 }): { page: Page; duel: Duel; draw: any } {
  const page = renderPage();
  const duel = page.sim.createBattle(slots, 1, 'temple');
  Object.assign(duel.fighters[0]!, { x: 0, y: 0, vx: 0, vy: 0 });
  Object.assign(duel.fighters[1]!, { ...far, vx: 0, vy: 0 });
  page.render.draw(duel, 0);
  page.render.onEvent({ type: 'swing', who: 0, shape, angle: 0, reach: 2, spread: 1, weapon: 'sword' }, duel);
  return { page, duel, draw: page.scope.HadesDraw };
}

/** What a piece of drawing writes to the canvas. */
function traced(page: Page, paint: () => void): string[] {
  page.trace.log = [];
  paint();
  return page.trace.log;
}

const fills = (log: string[]) => log.filter(e => /\.fill\(\)$/.test(e)).length;
/** The stamped crescent: a painted canvas laid square around the swinger. */
const crescentAt = (log: string[]) => log.findIndex(e => /\.drawImage\(c\d+,(-[\d.]+),\1,/.test(e));
const bodies = (log: string[]) => log.flatMap((e, i) => /\.drawImage\(s\d+,/.test(e) ? [i] : []);

test('GIVEN a rival behind the swinger WHEN a cut sweeps THEN its smear lies behind both and only one thin line crosses them', () => {
  const { page, duel, draw } = swung('arc');
  const items: Item[] = [];
  draw.laySweeps(duel, items);
  assert.equal(items.length, 1);
  assert.ok(items[0]!.y < -1, 'behind the farther fighter');
  assert.equal(fills(traced(page, items[0]!.draw)), 3);
  assert.equal(fills(traced(page, () => draw.drawTrails(duel))), 1);
});

test('GIVEN a rival out of the blade’s reach WHEN a cut sweeps THEN its smear stays just behind the swinger', () => {
  const { duel, draw } = swung('arc', { x: 1, y: -5 });
  const items: Item[] = [];
  draw.laySweeps(duel, items);
  assert.ok(items[0]!.y < 0 && items[0]!.y > -.1);
});

test('GIVEN a whirlwind WHEN the frame is drawn THEN its crescent is painted once and before every body', () => {
  const { page, duel, draw } = swung('spin');
  const log = traced(page, () => page.render.draw(duel, 0));
  const at = crescentAt(log);
  assert.ok(at >= 0);
  assert.equal(bodies(log).length, 2);
  assert.ok(bodies(log).every(body => at < body));
  assert.equal(crescentAt(traced(page, () => draw.drawTrails(duel))), -1, 'nothing of it goes on top');
});

test('GIVEN a backhand without a blade path WHEN it is drawn THEN its crescent turns the other way', () => {
  const crescentOf = (shape: string) => {
    const { page, duel, draw } = swung(shape);
    for (const trail of draw.state.trails) trail.path = null;
    const items: Item[] = [];
    draw.laySweeps(duel, items);
    return traced(page, items[0]!.draw).filter(e => /\.(scale|rotate)\(/.test(e)).slice(1);
  };
  assert.deepEqual(crescentOf('hook').map(e => e.replace(/^c\d+/, '')), ['.rotate(-0.75)', '.scale(1,1)']);
  assert.deepEqual(crescentOf('arc').map(e => e.replace(/^c\d+/, '')), ['.rotate(0.75)', '.scale(1,-1)']);
});

test('GIVEN a thrust, a slam and a kick WHEN they are drawn THEN they lay no sweep behind the bodies', () => {
  for (const shape of ['thrust', 'slam', 'kick']) {
    const { duel, draw } = swung(shape);
    const items: Item[] = [];
    draw.laySweeps(duel, items);
    assert.equal(items.length, 0, shape);
  }
});

/** Draws a duel in which the first fighter, at the origin, has left copies at these distances toward the camera. */
function dashed(rival: string, copies: number[]): string[] {
  const page = renderPage();
  const duel = page.sim.createBattle([slots[0], { entry: rival, team: 1, name: 'B' }], 1, 'temple');
  Object.assign(duel.fighters[0]!, { x: 0, y: 0 });
  Object.assign(duel.fighters[1]!, { x: 5, y: -3, spawnUntil: 0 });
  page.render.draw(duel, 0);
  page.scope.HadesDraw.state.ghosts = [{
    who: 0, left: 0, next: 0,
    shots: copies.map(y => ({ x: 0, y, age: 0, sprite: { image: { traceId: `copy${y}` }, x: -1, y: -2, w: 2, h: 3 } }))
  }];
  return traced(page, () => page.render.draw(duel, 0));
}
const copiesIn = (log: string[]) => log.flatMap(e => /\.drawImage\((copy[\d.]+),/.exec(e)?.[1] ?? []);

test('GIVEN a duel WHEN a fighter dashes away from the camera THEN every copy is drawn before the body', () => {
  const log = dashed('duelist', [2, 1.5, 1, .3]);
  assert.equal(copiesIn(log).length, 4);
  const copies = log.flatMap((e, i) => /drawImage\(copy/.test(e) ? [i] : []);
  assert.ok(copies.at(-1)! < bodies(log).at(-1)!);
});

test('GIVEN a pack of creatures WHEN the champion dashes THEN only the last three copies clear of the body are drawn', () => {
  assert.deepEqual(copiesIn(dashed('ash-hound', [2.5, 2, 1.5, 1, .3])).sort(), ['copy1', 'copy1.5', 'copy2']);
});
