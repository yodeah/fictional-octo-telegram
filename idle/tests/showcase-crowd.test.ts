// The dead in the stands of the showcase's arena: where their pictures lie and what makes them move.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { seeded } from './render-harness.ts';

type Pose = [x: number, y: number, w: number, h: number, footX: number, footY: number];
interface Crowd {
  quads: Float32Array; count: number; changed: boolean; poses: Uint8Array;
  step: (dt: number) => void; stir: (x: number, y: number, share: number) => void;
  leap: (x: number, y: number) => void; cheer: (x: number, y: number) => void;
  draw: (ctx: object, sheet: object, dots: number) => void;
}

/** Two kinds whose sheets are easy to tell apart: the pose is the column, the kind the row. */
const dead: Pose[][] = [0, 1].map(kind => [0, 1, 2].map((pose): Pose => [pose * 100, kind * 200, 80, 130, 40, 120]));
const row = Array.from({ length: 20 }, (_, i) => [i * 1.5 - 14, -8, 1.3, i < 10 ? .5 : -.5]);

function gather(seats = row, random = seeded(4)): Crowd {
  const scope: any = createContext({ Math: Object.assign(Object.create(Math), { random }) });
  scope.window = scope;
  const file = new URL('../public/engine/showcase-crowd.js', import.meta.url);
  runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  return scope.HadesShowcaseCrowd.gather(seats, dead);
}

const near = (a: ArrayLike<number>, b: number[]) => assert.ok(a.length === b.length && b.every((v, i) => Math.abs(v - a[i]!) < 1e-4), `${[...Array.from(a)]} is not ${b}`);
/** Steps for some seconds and calls `each` after every one of them. */
function pass(crowd: Crowd, seconds: number, each: (time: number) => void = () => {}) {
  for (let i = 1; i <= Math.round(seconds * 60); i++) { crowd.step(1 / 60); each(i / 60); }
}
const quiet = () => 1 - 1e-9;

test('GIVEN a seat on each side WHEN the dead sit down THEN their feet are on it, their size is its own and both look into the ring', () => {
  const crowd = gather([[-8, -9, 1.3, .5], [8, -9, 2.6, -.5]]), corner = (i: number) => crowd.quads.slice(i * 4, i * 4 + 4);
  assert.deepEqual([crowd.count, crowd.quads.length, crowd.changed], [12, 48, true]);
  near(corner(0), [-8.4, -10.2, 0, 0]);
  near(corner(5), [-7.6, -8.9, 80, 130]);
  near(corner(6), [8.8, -11.4, 0, 200]);
  near(corner(11), [7.2, -8.8, 80, 330]);
});

test('GIVEN fewer kinds than seats WHEN the dead sit down THEN nobody sits beside his own like', () => {
  const crowd = gather(), kinds = row.map((_, i) => crowd.quads[i * 24 + 3]! < 200);
  assert.ok(kinds.every((kind, i) => !i || kind !== kinds[i - 1]), `${kinds}`);
});

test('GIVEN nothing to see WHEN time passes THEN only a few stir, about ten pictures change a second and nobody cheers', () => {
  const crowd = gather();
  let changes = 0, before = [...crowd.poses], most = 0;
  pass(crowd, 20, () => {
    changes += before.filter((pose, i) => pose !== crowd.poses[i]).length;
    before = [...crowd.poses];
    most = Math.max(most, before.filter(Boolean).length);
    assert.ok(!before.includes(2));
  });
  assert.ok(changes > 80 && changes <= 200, `${changes} changes`);
  assert.ok(most > 1 && most < 15, `${most} at once`);
});

test('GIVEN a death at the left WHEN the dead leap THEN the wave starts at the nearest seats, they hop, and all sit again', () => {
  const crowd = gather(row, quiet), rose = new Map<number, number>();
  let highest = 0;
  crowd.leap(-14, 0);
  pass(crowd, 6, time => {
    crowd.poses.forEach((pose, i) => { if (pose === 2 && !rose.has(i)) rose.set(i, time); });
    highest = Math.min(highest, crowd.quads[1]!);
  });
  assert.equal(rose.size, row.length);
  assert.ok(rose.get(0)! < .2 && rose.get(19)! > 1.5 && rose.get(9)! < rose.get(19)!);
  assert.ok(highest < -9.3 && highest > -9.4, `his picture's top got to ${highest}`);
  pass(crowd, 6);
  // The dice of this test always name the last one as restless.
  assert.ok(crowd.poses.subarray(0, 19).every(pose => !pose));
  crowd.changed = false;
  crowd.step(.001);
  assert.equal(crowd.changed, false, 'who sits still costs nothing');
});

test('GIVEN the end of a bout WHEN a hard hit or a dull moment comes in between THEN those who cheer go on cheering, longer than for one death', () => {
  const crowd = gather(row, quiet);
  crowd.cheer(0, 0);
  crowd.stir(0, 0, 2);
  pass(crowd, 1.5);
  assert.ok(crowd.poses.every(pose => pose === 2));
  crowd.stir(0, 0, 2);
  pass(crowd, 2);
  assert.ok(crowd.poses.every(pose => pose === 2));
});

test('GIVEN a hard hit WHEN a part of the crowd stirs THEN it is a part of those near it', () => {
  const crowd = gather(), stirred = new Set<number>();
  crowd.stir(-14, -8, .5);
  pass(crowd, .5, () => crowd.poses.forEach((pose, i) => { if (pose) stirred.add(i); }));
  const close = [...stirred].filter(i => i < 9).length;
  assert.ok(close > 2 && close < 9, `${close} of the nine nearest`);
  assert.ok(stirred.size - close <= 3, 'the others sit, but for the restless');
});

test('GIVEN no graphics chip WHEN the crowd is drawn THEN each is cut from the sheet at its scale and turned to the ring', () => {
  const crowd = gather([[-8, -9, 1.3, .5], [8, -9, 1.3, -.5]]), drawn: number[][] = [];
  let side = 1;
  crowd.draw({ scale(x: number) { side *= x; }, drawImage(_: unknown, ...at: number[]) { drawn.push([side, ...at]); } }, {}, .6);
  near(drawn[0]!, [1, 0, 0, 48, 78, -8.4, -10.2, .8, 1.3]);
  near(drawn[1]!, [-1, 0, 120, 48, 78, -8.4, -10.2, .8, 1.3]);
  assert.equal(side, 1);
});
