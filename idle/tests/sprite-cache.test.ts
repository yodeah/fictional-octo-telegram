// The sprite cache: what is painted once, what is painted again and what is dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frame, spritePage } from './sprite-harness.ts';

const varro = { team: 0, kit: 'murmillo', armor: 'leather', weapon: 'gladius', spare: 'pilum', shield: 'scutum', cracks: 0, frozen: false };

test('GIVEN a painted frame WHEN it is asked for again THEN the same picture is returned without painting', () => {
  const page = spritePage();
  const cold = frame(page, varro, 0, 'idle', null, 0);
  const canvases = page.canvases;
  page.trace.log = [];
  const warm = page.sprites.get(varro, Math.PI * 2, 'idle', null, 1);
  assert.equal(warm, cold);
  assert.deepEqual(page.trace.log, []);
  assert.equal(page.canvases, canvases);
  assert.deepEqual([page.sprites.stats().cached, page.sprites.stats().baked], [1, 1]);
  assert.equal(page.sprites.stats().averageMs, .5);
});

test('GIVEN a cold page WHEN the same frames are painted again THEN each picture is identical', () => {
  const paint = () => {
    const page = spritePage();
    for (let i = 0; i < 4; i++) frame(page, varro, i, 'windup', 'arc', i / 3);
    return [page.trace.digest(), page.trace.ops];
  };
  assert.deepEqual(paint(), paint());
});

test('GIVEN nothing painted WHEN the stats are read THEN the average is zero', () => {
  const { sprites } = spritePage();
  assert.deepEqual({ ...sprites.stats() }, { cached: 0, baked: 0, averageMs: 0 });
});

test('GIVEN a two-handed weapon with a shield WHEN it is painted THEN it shares the frame without one', () => {
  const page = spritePage();
  const spec = { ...varro, weapon: 'greatsword' };
  assert.equal(page.sprites.get(spec, 0, 'idle', null, 0), page.sprites.get({ ...spec, shield: null }, 0, 'idle', null, 0));
});

test('GIVEN a creature WHEN it is asked for with gear and a shape of no spell THEN only its kit picks the frame', () => {
  const page = spritePage();
  const plain = page.sprites.get({ monster: 'ash-hound', frozen: false }, 0, 'run', null, .5);
  assert.equal(page.sprites.get({ ...varro, monster: 'ash-hound' }, 0, 'run', 'arc', .5), plain);
});

test('GIVEN painted frames WHEN the resolution is set THEN only a new size empties the cache', () => {
  const page = spritePage();
  const first = page.sprites.get(varro, 0, 'idle', null, 0);
  page.sprites.setResolution(80.2);
  assert.equal(page.sprites.get(varro, 0, 'idle', null, 0), first);
  page.sprites.setResolution(500);
  assert.equal(page.sprites.stats().cached, 0);
  const large = page.sprites.get(varro, 0, 'idle', null, 0);
  assert.ok(large.image.width > first.image.width);
  page.sprites.setResolution(1);
  assert.ok(page.sprites.get(varro, 0, 'idle', null, 0).image.width < first.image.width);
});

test('GIVEN a full cache WHEN one more frame is painted THEN the least recently used is dropped', () => {
  const page = spritePage();
  page.sprites.setResolution(40);
  // Distinct frames: a creature, its look, one of sixteen facings and one of ten strides.
  const creature = (i: number) => page.sprites.get(
    { monster: ['grave-wisp', 'ash-hound', 'tomb-brute'][Math.floor(i / 640)], frozen: i % 2 === 1, elite: i % 4 > 1 },
    (i >> 2) % 16 / 16 * Math.PI * 2, 'run', null, (Math.floor(i / 64) % 10 + .5) / 10);
  const fighter = page.sprites.get(varro, 0, 'idle', null, 0);
  const oldest = creature(0);
  for (let i = 1; i < 1399; i++) creature(i);
  assert.equal(page.sprites.stats().cached, 1400);
  // Asking again keeps the fighter; the first creature frame is now the least recent.
  assert.equal(page.sprites.get(varro, 0, 'idle', null, 0), fighter);
  creature(1399);
  assert.equal(page.sprites.stats().cached, 1400);
  assert.equal(page.sprites.get(varro, 0, 'idle', null, 0), fighter);
  assert.notEqual(creature(0), oldest);
});

test('GIVEN no resolution from the arena WHEN creatures are warmed THEN nothing is painted', () => {
  const page = spritePage();
  assert.equal(page.sprites.warm([{ monster: 'ash-hound', elite: false }])(1000), false);
  assert.equal(page.sprites.stats().baked, 0);
});

test('GIVEN a sized arena WHEN a creature is warmed in slices THEN its common frames are all painted once', () => {
  const page = spritePage();
  page.sprites.setResolution(40);
  const work = page.sprites.warm([{ monster: 'ash-hound', elite: false }]);
  // The page's clock moves half a millisecond a reading.
  assert.equal(work(1), true);
  const early = page.sprites.stats().baked;
  assert.ok(early > 0 && early < 10);
  assert.equal(work(1e6), false);
  // Two of the ten strides round down onto their neighbors, so eight are painted for each facing.
  assert.equal(page.sprites.stats().baked, 8 * (8 + 4 + 4 + 3));
});
