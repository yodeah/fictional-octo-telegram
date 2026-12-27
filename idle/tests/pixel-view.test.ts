import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { fakeCanvas, renderPage } from './render-harness.ts';

// Run the actual Fight Sim and renderer with the same seeded scene in both layouts.
function fight(query: string) {
  const page = renderPage({ width: 640, height: 384, ratio: 1 });
  const pixels = fakeCanvas(page.trace);
  class Canvas {}
  class Select { value = '256' }
  const size = new Select();
  const shown: string[] = [];
  const element = () => ({
    style: { setProperty() {} }, classList: { toggle() {}, add: (name: string) => shown.push(name) },
    children: [], append() {}, replaceChildren() {}, addEventListener() {}, add() {},
    closest: element, querySelectorAll: () => []
  });
  const ids = new Map<string, object>([['arena', page.canvas], ['pixels', pixels], ['pixel-size', size]]);
  const document = {
    body: element(), querySelector: element,
    createElement: (tag: string) => tag === 'canvas' ? fakeCanvas(page.trace) : element(),
    querySelectorAll: () => [{ removeAttribute: (name: string) => shown.push(name) }],
    getElementById(id: string) {
      if (!ids.has(id)) ids.set(id, element());
      return ids.get(id);
    }
  };
  for (const canvas of [page.canvas, pixels]) Object.setPrototypeOf(canvas, Canvas.prototype);
  Object.assign(page.scope, {
    window: page.scope, document, location: { search: '?preset=sun-tide&seed=36' + query },
    HTMLCanvasElement: Canvas, HTMLSelectElement: Select, URLSearchParams, Option: class {},
    requestAnimationFrame() {}, performance: { now: () => 0 }
  });
  const load = (name: string) => {
    const file = new URL('../public/engine/' + name + '.js', import.meta.url);
    runInContext(readFileSync(file, 'utf8'), page.scope, { filename: file.href });
  };
  load('pixel-view');
  page.trace.log = [];
  return { page, pixels, size, shown, ids, start: () => load('main') };
}

test('GIVEN a Fight Sim bout WHEN comparison is enabled THEN one unchanged arena draw feeds the pixel canvas', () => {
  const normal = fight(''), comparison = fight('&pixels');
  for (const view of [normal, comparison]) {
    view.start();
    view.page.scope.hadesTest.play(1 / 60);
  }
  assert.deepEqual(normal.shown, []);
  assert.deepEqual(comparison.shown, ['compare', 'hidden']);
  const { page, pixels } = comparison;
  const copies = page.trace.log!.filter(call => call.startsWith(pixels.traceId + '.'));
  assert.deepEqual(page.trace.log!.slice(0, -copies.length), normal.page.trace.log);
  assert.equal(copies.at(-1), `${pixels.traceId}.drawImage(${page.canvas.traceId},0,0,256,154)`);
  assert.equal(pixels.width, 256);
  assert.equal(pixels.height, 154);
});

test('GIVEN a comparison WHEN the pixel size or orientation changes THEN only the copy resizes to match', () => {
  const { page, pixels, size, start } = fight('&pixels');
  start();
  const frame = () => page.scope.hadesTest.play(1 / 60);
  frame();
  page.trace.log = [];
  frame();
  assert.ok(!page.trace.log.some(call => call.startsWith(pixels.traceId + '.width=')));
  size.value = '192';
  frame();
  assert.deepEqual([pixels.width, pixels.height, page.canvas.width], [192, 115, 640]);
  page.resize(360, 250);
  frame();
  assert.deepEqual([pixels.width, pixels.height], [192, 133]);
  size.value = '384';
  frame();
  assert.deepEqual([pixels.width, pixels.height], [384, 267]);
  page.canvas.width = 0;
  page.trace.log = [];
  frame();
  assert.ok(!page.trace.log.some(call => call.startsWith(pixels.traceId + '.drawImage')));
});

test('GIVEN a broken comparison page WHEN the Fight Sim starts THEN it reports the missing controls or canvas', () => {
  const missing = fight('&pixels');
  missing.ids.delete('pixel-size');
  assert.throws(missing.start, /Missing pixel comparison controls/);
  const unavailable = fight('&pixels');
  unavailable.pixels.getContext = () => null;
  assert.throws(unavailable.start, /needs a 2D canvas/);
});
