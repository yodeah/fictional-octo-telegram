import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { fakeCanvas, renderPage, type FakeCanvas } from './render-harness.ts';

class Control {
  value = '';
  textContent = '';
  checked = true;
  pressed = '';
  listeners = new Map<string, () => void>();
  addEventListener(name: string, handler: () => void) { this.listeners.set(name, handler); }
  fire(name: string) { this.listeners.get(name)!(); }
  setAttribute(name: string, value: string) {
    assert.equal(name, 'aria-pressed');
    this.pressed = value;
  }
}
class Input extends Control {}
class Select extends Control {}
class Canvas {}

// Run the actual Fight Sim and renderer with the same seeded scene in both layouts.
function fight(query: string) {
  const page = renderPage({ width: 640, height: 384, ratio: 1 });
  const pixels = fakeCanvas(page.trace);
  const size = new Input(), method = new Select(), contrast = new Input(), color = new Input(), value = new Control();
  size.value = '2.5';
  method.value = 'average';
  const html = readFileSync(new URL('../public/fight.html', import.meta.url), 'utf8');
  const presets = new Map([...html.matchAll(/data-preset="([^"]+)"/g)].map(match => [`[data-preset="${match[1]}"]`, new Control()]));
  const shown: string[] = [];
  const element = () => ({
    style: { setProperty() {} }, classList: { toggle() {}, add: (name: string) => shown.push(name) },
    children: [], append() {}, replaceChildren() {}, addEventListener() {}, add() {},
    closest: element, querySelectorAll: () => []
  });
  const ids = new Map<string, object>([
    ['arena', page.canvas], ['pixels', pixels], ['pixel-size', size], ['pixel-method', method],
    ['pixel-contrast', contrast], ['pixel-color', color], ['pixel-value', value]
  ]);
  const layers: FakeCanvas[] = [];
  const document = {
    body: element(), querySelector: (selector: string) => selector === 'header' ? element() : presets.get(selector),
    createElement(tag: string) {
      if (tag !== 'canvas') return element();
      const canvas = fakeCanvas(page.trace);
      layers.push(canvas);
      Object.assign(canvas.getContext() as object, { canvas });
      return canvas;
    },
    querySelectorAll: () => [{ removeAttribute: (name: string) => shown.push(name) }],
    getElementById(id: string) {
      if (!ids.has(id)) ids.set(id, element());
      return ids.get(id);
    }
  };
  Object.setPrototypeOf(pixels, Canvas.prototype);
  Object.assign(page.canvas.getContext() as object, { canvas: page.canvas });
  Object.assign(page.scope, {
    window: page.scope, document, location: { search: '?preset=sun-tide&seed=36' + query },
    HTMLCanvasElement: Canvas, HTMLInputElement: Input, HTMLSelectElement: Select, URLSearchParams, Option: class {},
    requestAnimationFrame() {}, performance: { now: () => 0 }
  });
  const load = (name: string) => {
    const file = new URL('../public/engine/' + name + '.js', import.meta.url);
    runInContext(readFileSync(file, 'utf8'), page.scope, { filename: file.href });
  };
  load('pixel-view');
  const preset = (name: string) => presets.get(`[data-preset="${name}"]`)!;
  const frame = () => {
    page.trace.log = [];
    page.scope.hadesTest.play(1 / 60);
    return page.trace.log;
  };
  const start = () => {
    load('main');
    // The renderer makes its scenery before the comparison creates its two layers.
    layers.splice(0, layers.length - 2);
  };
  return { page, pixels, size, method, contrast, color, value, shown, ids, layers, presets, preset, frame, start };
}

test('GIVEN a combat callout WHEN comparison is enabled THEN both arenas share one full-resolution HUD over the sampled scene', () => {
  const normal = fight(''), comparison = fight('&pixels');
  for (const view of [normal, comparison]) {
    view.start();
    view.page.scope.HadesDraw.state.floaters = [{ x: 0, y: 0, text: '12', tag: 'HIT', color: '#fff', size: 1, age: .2, life: 1 }];
  }
  assert.deepEqual(normal.shown, []);
  assert.deepEqual(comparison.shown, ['compare', 'hidden']);
  const { page, pixels } = comparison;
  const [sample, overlay] = comparison.layers;
  const original = normal.frame(), log = comparison.frame();
  const copy = `${sample!.traceId}.drawImage(${page.canvas.traceId},0,0,256,154)`;
  // The extra canvases shift the IDs of subsequently baked artwork.
  const scene = (calls: string[]) => calls.filter(call => call.startsWith(page.canvas.traceId + '.'))
    .map(call => call.replace(/\b([cs])\d+/g, '$1'));
  const before = log.findIndex(call => call.startsWith(pixels.traceId + '.'));
  const painted = scene(log.slice(0, before));
  assert.deepEqual(painted, scene(original).slice(0, painted.length));
  assert.ok(log.includes(copy));
  assert.ok(log.includes(`${pixels.traceId}.drawImage(${sample!.traceId},0,0,640,384)`));
  assert.deepEqual([overlay!.width, overlay!.height, pixels.width, pixels.height], [640, 384, 640, 384]);
  const text = log.filter(call => call.includes('.fillText('));
  assert.equal(text.length, 2);
  assert.ok(text.every(call => call.startsWith(overlay!.traceId + '.')));
  assert.ok(log.indexOf(copy) < log.indexOf(text[0]!));
  for (const canvas of [page.canvas, pixels]) {
    assert.ok(log.includes(`${canvas.traceId}.drawImage(${overlay!.traceId},0,0)`));
  }
  assert.equal(page.scope.HadesDraw.state.ctx, page.canvas.getContext());
});

test('GIVEN a comparison WHEN the slider or orientation changes THEN the sampling grid tracks pixel size and the lettering stays sharp', () => {
  const { page, pixels, layers, size, value, frame, start, preset } = fight('&pixels');
  start();
  frame();
  const sample = layers[0]!;
  assert.equal(preset('arcade').pressed, 'true');
  const next = frame();
  assert.ok(!next.some(call => call.includes('.width=')));
  size.value = '8';
  size.fire('input');
  assert.equal(value.textContent, '8 px');
  assert.equal(preset('arcade').pressed, 'false');
  frame();
  assert.deepEqual([sample.width, sample.height, pixels.width], [80, 48, 640]);
  page.resize(360, 250);
  frame();
  assert.deepEqual([sample.width, sample.height, pixels.width, pixels.height], [45, 31, 360, 250]);
  size.value = '1';
  size.fire('input');
  frame();
  assert.deepEqual([sample.width, sample.height], [360, 250]);
});

test('GIVEN ten presets WHEN a player picks one or changes its controls THEN the filter and pressed state follow the settings', () => {
  const { start, presets, preset, method, contrast, color, size, frame, layers } = fight('&pixels');
  start();
  assert.equal(presets.size, 10);
  const sample = layers[0]!;
  let written: Uint8ClampedArray | undefined;
  Object.assign(sample.getContext() as object, {
    getImageData: () => ({ width: 2, height: 1, data: new Uint8ClampedArray([8, 26, 255, 255, 8, 26, 255, 255]) }),
    putImageData: (image: ImageData) => { written = image.data; }
  });
  for (const [name, px, algorithm, high, vivid] of [
    ['fine', '1.5', 'average', false, false], ['chunky', '5', 'nearest', false, true],
    ['ink', '2', 'ink', true, false], ['enamel', '2.25', 'bands', false, true],
    ['cinder', '2.5', 'cinder', true, true], ['copper', '2.75', 'copper', false, false],
    ['neon', '2', 'glow', true, true], ['pocket', '2.5', 'pocket', true, false],
    ['retro', '3', 'dither', true, false], ['arcade', '2.5', 'average', true, true]
  ] as const) {
    preset(name).fire('click');
    assert.deepEqual([size.value, method.value, contrast.checked, color.checked], [px, algorithm, high, vivid]);
    assert.equal(preset(name).pressed, 'true');
    assert.equal([...presets.values()].filter(button => button.pressed === 'true').length, 1);
    const log = frame();
    assert.ok(log.includes(`${sample.traceId}.imageSmoothingEnabled=${algorithm !== 'nearest'}`));
    assert.ok(log.includes(`${sample.traceId}.filter=contrast(${high ? 1.12 : 1}) saturate(${vivid ? 1.15 : 1})`));
  }
  assert.deepEqual(Array.from(written!), [0, 17, 255, 255, 17, 34, 255, 255]);
  for (const toggle of [color, contrast]) {
    toggle.checked = false;
    toggle.fire('change');
    assert.equal(preset('arcade').pressed, 'false');
    toggle.checked = true;
    toggle.fire('change');
    assert.equal(preset('arcade').pressed, 'true');
  }
  method.value = 'nearest';
  method.fire('change');
  assert.equal(preset('arcade').pressed, 'false');
});

test('GIVEN a bright block and a dark edge WHEN the six new treatments are applied THEN each changes the sampled colors and preserves opacity', () => {
  const { start, preset, frame, layers } = fight('&pixels');
  start();
  const source = new Uint8ClampedArray(4 * 3 * 4);
  for (let i = 0; i < source.length; i += 4) source.set([63, 24, 34, 255], i);
  source.set([255, 240, 150, 255], 4);
  source.set([255, 240, 150, 255], 24);
  const sample = layers[0]!;
  const outputs = new Map<string, number[]>();
  const paint = (name: string) => {
    let result: number[] = [];
    Object.assign(sample.getContext() as object, {
      getImageData: () => ({ width: 4, height: 3, data: source.slice() }),
      putImageData: (image: ImageData) => { result = Array.from(image.data); }
    });
    preset(name).fire('click');
    frame();
    assert.deepEqual(result.filter((_, i) => i % 4 === 3), Array(12).fill(255));
    if (name === 'ink') assert.ok(result[25]! > source[25]!);
    outputs.set(name, result.slice(20, 23));
  };
  for (const name of ['ink', 'enamel', 'cinder', 'copper', 'neon', 'pocket']) paint(name);
  assert.equal(new Set([...outputs.values()].map(rgb => rgb.join())).size, 6);
  assert.deepEqual(outputs.get('ink'), [0, 0, 0]);
  assert.deepEqual(outputs.get('enamel'), [42, 16, 23]);
  assert.ok(outputs.get('neon')![0]! > 100);
  assert.deepEqual(outputs.get('pocket'), [46, 82, 64]);
  assert.ok(outputs.get('cinder')![2]! > outputs.get('copper')![2]!);
});

test('GIVEN the alternate Varro rig WHEN a comparison frame is drawn THEN its baked sprite appears in the source picture', async () => {
  const { page, start, frame, layers } = fight('&pixels');
  page.scope.location.search = '?pixels&preset=varro-blender&seed=7';
  const sprite = { image: { traceId: 'baked' }, x: -1, y: -2, w: 2, h: 3 };
  page.scope.HadesVarroFrames = { load: async () => ({ get: () => sprite }) };
  start();
  await Promise.resolve();
  const log = frame();
  const baked = log.findIndex(call => call.includes('.drawImage(baked,'));
  const copied = log.findIndex(call => call.startsWith(`${layers[0]!.traceId}.drawImage(${page.canvas.traceId},`));
  assert.ok(baked >= 0 && baked < copied);
});

test('GIVEN a broken comparison page WHEN the Fight Sim starts THEN it reports missing controls or an unavailable canvas', () => {
  const missing = fight('&pixels');
  missing.ids.delete('pixel-size');
  assert.throws(missing.start, /Missing pixel comparison controls/);
  const preset = fight('&pixels');
  preset.presets.clear();
  assert.throws(preset.start, /Missing pixel preset/);
  const absent = fight('&pixels');
  absent.ids.delete('pixels');
  assert.throws(absent.start, /Missing pixel comparison canvas/);
  const unavailable = fight('&pixels');
  unavailable.pixels.getContext = () => null;
  assert.throws(unavailable.start, /needs a 2D canvas/);
});
