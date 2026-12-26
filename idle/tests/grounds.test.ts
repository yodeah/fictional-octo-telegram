// The ground of each arena: its own paving and what lies over it (engine/render-scenery.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from './render-harness.ts';

// The color only that ground is painted in, and how many areas of it an arena has.
const WATERLINE = 'strokeStyle=rgba(175,245,232,.4)', GRATE = 'fillStyle=#3a3235', TURF = 'fillStyle=#667546';
const CINDERS = 'fillStyle=rgba(10,5,6,.34)';
const FIGHTERS = [{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }];

/** Every canvas call it takes to paint a map for the first time. */
function painted(map: string) {
  const page = renderPage();
  const duel = page.sim.createBattle(FIGHTERS, 1, map);
  // The page opens on the temple; forget that, so the temple is painted afresh too.
  Object.assign(page.scope.HadesDraw.state, { mapKey: '', painted: '' });
  page.trace.log = [];
  page.render.draw(duel, 0);
  return page.trace.log.map(entry => entry.replace(/^c\d+\./, ''));
}
const count = (log: string[], entry: string) => log.filter(e => e === entry).length;

test('GIVEN the three arenas WHEN their floors are painted THEN each has its own ground and none of the others', () => {
  const grounds = ['temple', 'forge', 'garden'].map(painted).map(log => [WATERLINE, GRATE, CINDERS, TURF].map(color => count(log, color)));
  assert.deepEqual(grounds, [[4, 0, 0, 0], [0, 4, 4, 0], [0, 0, 0, 6]]);
});

test('GIVEN a catacomb room of the forge WHEN its floor is painted THEN cinders lie on it but no grate a vent could be taken for', () => {
  const log = painted('forge-open');
  assert.equal(count(log, CINDERS), 4);
  assert.equal(count(log, GRATE), 0);
});

test('GIVEN a narrow hall WHEN its floor is painted THEN the second ground is drawn in to the size of that floor', () => {
  const { a, b } = renderPage().data.maps['garden-hall'];
  assert.ok(a < 10.2 && b < 6.9);
  const log = painted('garden-hall');
  assert.equal(count(log, `scale(${a / 10.2},${b / 6.9})`), 1);
  assert.equal(count(painted('garden'), 'scale(1,1)'), 1);
});

test('GIVEN the same arena twice WHEN its floor is painted THEN every stone lies where it lay', () => {
  const log = painted('temple');
  assert.ok(count(log, WATERLINE) > 0);
  assert.deepEqual(painted('temple'), log);
});

for (const ground of ['floodwater', 'ironAndCinders', 'turf']) {
  test(`GIVEN the ${ground} of an arena WHEN it is laid THEN it leaves the middle of the floor clear`, () => {
    const page = renderPage(), parts = page.scope.HadesDraw;
    page.trace.log = [];
    parts[ground](parts.state.canvas.getContext('2d'), parts.noise(4021));
    const points = page.trace.log.flatMap(entry => {
      const [, x, y] = /quadraticCurveTo\(([^,]+),([^,]+),/.exec(entry) ?? [];
      return x === undefined ? [] : [Math.hypot(Number(x), Number(y))];
    });
    assert.ok(points.length > 100);
    // The course of curved stones round the middle ends at 3.75.
    assert.ok(Math.min(...points) > 3.75, `reaches in to ${Math.min(...points)}`);
  });
}
