// The plain scripts engine/render.js is made of, at the edges no bout reaches, and the one part that
// also loads in Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { RENDER, renderPage } from './render-harness.ts';

const load = createRequire(import.meta.url);

test('GIVEN the blow rules required in Node WHEN a hammer spikes and a number is sized THEN no page is needed', () => {
  const blows = load('../public/engine/render-blows.js');
  const duel = { fighters: [{ weapon: 'hammer', action: { kind: 'alt', weapon: 'hammer', alt: true, shape: 'arc' } }] };
  assert.equal(blows.blowKind({ by: 0, style: 'melee' }, duel), 'point');
  assert.equal(blows.damageSize(1), .5);
  assert.equal(blows.damageSize(80, true), 3);
  assert.equal(blows.thrills.death, 1.6);
});

/** What one call draws, on a page that has a canvas. */
function drawn(call: (parts: any) => void) {
  const page = renderPage();
  const parts = page.scope.HadesDraw;
  page.trace.log = [];
  call(parts);
  return page.trace.log.map(entry => entry.replace(/^c\d+\./, ''));
}

test('GIVEN no butterfly sheet yet WHEN butterflies are drawn THEN the sheet is painted once and stamped nine times', () => {
  const first = drawn(parts => parts.drawButterflies());
  assert.equal(first.filter(e => e.startsWith('drawImage(')).length, 9);
  assert.ok(first.some(e => e.startsWith('fillRect(')));
});

test('GIVEN a thick limb WHEN it is drawn with its shine THEN a third pale stroke lies on it', () => {
  const limb = (shine: boolean) => drawn(parts => parts.limb([[0, 0, 0], [1, 0, 0]], .2, '#fff', shine));
  assert.equal(limb(true).filter(e => e === 'stroke()').length, 3);
  assert.equal(limb(false).filter(e => e === 'stroke()').length, 2);
});

test('GIVEN a brazier with only its light WHEN it burns THEN its flame is that light and not a painted body', () => {
  const log = drawn(parts => parts.brazier(0, 0, '10,20,30'));
  assert.ok(log.some(e => e.startsWith('fillStyle=rgba(10,20,30,.8)')));
  assert.ok(!log.some(e => e.startsWith('fillStyle=rgb(')));
});

test('GIVEN a stone with no size WHEN it is cut THEN it is painted without dividing by nothing', () => {
  const log = drawn(parts => {
    parts.state.tones = { lit: '#fff', dark: '#000', chipDark: '#111', chipLit: '#eee', crack: '#222' };
    parts.stone(parts.state.canvas.getContext('2d'), [[1, 1], [1, 1], [1, 1]], '#333', () => .5);
  });
  assert.ok(log.length > 0);
  assert.ok(!log.some(e => e.includes('NaN')));
});

test('GIVEN a callout with no height of its own WHEN a frame is drawn THEN it floats at a person\'s height', () => {
  const page = renderPage();
  const duel = page.sim.createBattle([{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }], 1, 'temple');
  page.render.draw(duel, 0);
  const at = (high: number | undefined) => {
    page.scope.HadesDraw.state.floaters = [{ x: 0, y: 0, high, text: 'HI', tag: '', color: '#fff', size: 1, age: .2, life: 1 }];
    page.trace.log = [];
    page.render.draw(duel, 0);
    return page.trace.log.find(e => e.includes('.fillText(HI,'));
  };
  assert.ok(at(undefined));
  assert.equal(at(undefined), at(3.7));
});

test('GIVEN each page and tool that draws the arena WHEN its scripts are listed THEN the renderer parts come in load order', () => {
  for (const page of ['public/fight.html', 'public/sprite-preview.html', 'tools/rooms.html', 'tools/pack-camera.html']) {
    const html = readFileSync(new URL('../' + page, import.meta.url), 'utf8');
    assert.deepEqual([...html.matchAll(/engine\/(render[a-z-]*)\.js"/g)].map(m => m[1]), RENDER, page);
  }
});
