// A page's own surroundings in place of the map's painted ones.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeCanvas, renderPage, type Duel, type Page } from './render-harness.ts';

interface View { x: number; y: number; scale: number; width: number; height: number; dpr: number; clock: number }
interface Piece { depth: number; x0: number; x1: number; tall: boolean; draw: (ctx: any, view: View) => void }
interface Stage { headroom?: number; sharpness?: number; far?: number; pieces: Piece[]; back: (ctx: any, view: View) => void; front?: (ctx: any, view: View) => void }

const duelOf = (page: Page): Duel => page.sim.createBattle(['red', 'blue'].map((name, team) => ({ entry: { kit: 'murmillo', weapon: 'gladius', reserve: 'gladius', shield: 'scutum' }, name, team })), 3, 'temple');

/** A page with a stage that writes down what is asked of it, and the renderer's calls after it was set up. */
function staged(stage: Partial<Stage> = {}, options = {}) {
  const page = renderPage(options), told: string[] = [], views: View[] = [];
  const own: Stage = { pieces: [], back: (_, view) => { told.push('back'); views.push({ ...view }); }, ...stage };
  const canvas = fakeCanvas(page.trace, 1180, 620), log: string[] = page.trace.log = [];
  page.render.init(canvas, { stage: own });
  return { page, canvas, told, views, own, log, duel: duelOf(page) };
}

for (const [name, size] of [['a desktop', { width: 1180, height: 620 }], ['a tall phone', { width: 375, height: 560 }]] as const) {
  test(`GIVEN a page with its own stage on ${name} WHEN it draws THEN the canvas is cleared and nothing of the map is painted`, () => {
    const page = renderPage(), log: string[] = page.trace.log = [], canvas = fakeCanvas(page.trace, size.width, size.height), art = page.scope.HadesDraw.state;
    art.vignette = art.apron = art.obstacleArt = undefined;
    page.render.init(canvas, { stage: { pieces: [], back: () => {} } });
    page.render.draw(duelOf(page), 1 / 30);
    const own = log.filter(entry => entry.startsWith(`${canvas.traceId}.`));
    assert.ok(own.some(entry => entry.includes(`.clearRect(0,0,${size.width},${size.height})`)));
    assert.ok(!own.some(entry => entry.includes(`.fillRect(0,0,${size.width},${size.height})`)), 'nothing covers what lies underneath');
    assert.deepEqual([art.vignette, art.apron, art.obstacleArt], [undefined, undefined, undefined]);
    assert.ok(own.some(entry => entry.includes(`.drawImage(${art.decals.traceId},`)), 'the blood is still drawn');
    assert.equal(log.filter(entry => entry.startsWith('sprites.get(')).length > 0, true, 'and so are the fighters');
  });
}

test('GIVEN a stage WHEN the camera moves and shakes THEN the stage hears where the ring is in that very frame', () => {
  const { page, duel, views } = staged();
  duel.fighters[0]!.x = -7;
  for (let i = 0; i < 20; i++) page.render.draw(duel, 1 / 30);
  page.scope.HadesDraw.state.shake = 1;
  page.render.draw(duel, 1 / 30);
  const view = views.at(-1)!, state = page.scope.HadesDraw.state, steady = page.render.screen(0, 0), aside = page.render.screen(2, 0);
  assert.ok(state.shakeX !== 0 && view.scale > 0);
  assert.ok(Math.abs(view.x - steady.x - state.shakeX * state.unit * .5) < 1e-6);
  assert.ok(Math.abs(view.y - steady.y - state.shakeY * state.unit * .5) < 1e-6);
  assert.ok(Math.abs(view.scale * 2 - (aside.x - steady.x)) < 1e-6);
  assert.deepEqual([view.width, view.height, view.dpr], [1180, 620, 2]);
  assert.ok(view.clock > .6);
});

test('GIVEN pieces before and behind a fighter WHEN they are drawn THEN they are sorted with him, a tall one fades and the front comes last', () => {
  const order: string[] = [], alphas: Record<string, number> = {};
  const piece = (name: string, depth: number, tall: boolean): Piece => ({ depth, x0: -20, x1: 20, tall, draw: ctx => { order.push(name); alphas[name] = ctx.globalAlpha; } });
  const { page, duel } = staged({ pieces: [piece('rail', 1.5, false), piece('column', 2, true), piece('gate', -5, true)], front: () => order.push('front') });
  for (const f of duel.fighters) f.y = 0;
  page.render.draw(duel, 1 / 30, { fighterSprite: () => { order.push('fighter'); return null; } });
  assert.deepEqual(order.slice(order.indexOf('gate')), ['gate', 'fighter', 'fighter', 'rail', 'column', 'front']);
  assert.deepEqual(alphas, { gate: 1, rail: 1, column: .5 });
});

for (const [name, size] of [['a desktop', { width: 1180, height: 620 }], ['a tall phone', { width: 375, height: 560 }]] as const) {
  test(`GIVEN a stage that wants more of itself seen on ${name} WHEN fighters stand close or far apart THEN the camera stays farther off, but never beyond what is painted`, () => {
    const zoomAt = (apart: number, far?: number) => {
      const page = renderPage(), canvas = fakeCanvas(page.trace, size.width, size.height), duel = duelOf(page);
      page.render.init(canvas, { stage: { pieces: [], back() {}, far } });
      duel.fighters.forEach((f, i) => Object.assign(f, { x: (i - .5) * apart, y: 0 }));
      for (let i = 0; i < 240; i++) page.render.draw(duel, 1 / 30);
      return page.scope.HadesDraw.camera.zoom;
    };
    assert.ok(Math.abs(zoomAt(2) / zoomAt(2, 1.1) - 1.1) < .01);
    assert.equal(zoomAt(2, 1), zoomAt(2));
    if (size.width > size.height) assert.ok(Math.abs(zoomAt(19, 1.3) - .85) < .001);
  });
}

test('GIVEN a stage that asks for a coarser canvas WHEN the page resizes THEN only the canvas has fewer pixels and the blood stays', () => {
  const { page, canvas, own, duel } = staged();
  page.render.draw(duel, 1 / 30);
  const { decals } = page.scope.HadesDraw.state;
  assert.equal(canvas.width, 2360);
  own.sharpness = .5;
  page.render.resize();
  assert.equal(canvas.width, 1180);
  assert.equal(page.scope.HadesDraw.state.decals, decals);
});

test('GIVEN a stage with extra headroom WHEN the fight is drawn THEN the floor and fighters move down together', () => {
  const { page, duel, views, own } = staged();
  page.render.draw(duel, 1 / 30);
  const before = page.render.screen(0, 0);
  own.headroom = 2;
  page.render.draw(duel, 0);
  const after = page.render.screen(0, 0);
  const view = views.at(-1)!;
  assert.ok(Math.abs(after.y - before.y - 2 * view.scale) < 1e-6);
  assert.equal(after.y, view.y);
});
