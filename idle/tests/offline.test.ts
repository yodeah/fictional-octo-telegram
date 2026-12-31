// The service worker of the built site: what every player downloads, and what is left on the server.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import config from '../vite.config.ts';

const folder = new URL('../public/', import.meta.url);

/** The worker the build writes, run with a stand-in for the browser's cache and network. */
function worker(bundle: Record<string, object> = {}) {
  const plugin = (config as any).plugins.flat().find((p: any) => p?.name === 'offline');
  let source = '';
  plugin.generateBundle.handler.call({ emitFile: (file: { source: string }) => { source = file.source; } }, {}, bundle);
  const listeners: Record<string, (event: any) => void> = {}, answered: string[] = [];
  const scope: Record<string, any> = {
    URL, location: { origin: 'https://ash.test' }, setTimeout: () => 0, Response,
    caches: { open: () => new Promise(() => {}), match: () => new Promise(() => {}) },
    fetch: () => new Promise(() => {}),
    self: { addEventListener: (name: string, listener: (event: any) => void) => { listeners[name] = listener; } }
  };
  const files: string[] = runInNewContext(`${source};FILES`, scope);
  return {
    source, files: [...files],
    answers(path: string) {
      const url = `https://ash.test/idle/${path}`;
      listeners['fetch']!({ request: { url, method: 'GET', mode: 'cors' }, respondWith: () => answered.push(url) });
      return answered.includes(url);
    }
  };
}

test('GIVEN the Blender experiments on the site WHEN the game is built THEN players download none of them', () => {
  const { files } = worker();
  assert.deepEqual(files.filter(name => /sprites\/|compare|team-fight|showcase|sculpted|models\/|live-/.test(name)), []);
  const total = files.filter(name => name !== './').reduce((sum, name) => sum + readFileSync(new URL(name, folder)).length, 0);
  assert.ok(total < 4e6, `the files beside the app take ${(total / 1e6).toFixed(1)} MB`);
});

test('GIVEN a page of the game WHEN its files are looked up THEN each one it loads works offline', () => {
  const { files } = worker({ 'assets/app.js': { type: 'chunk', code: 'app' }, 'assets/app.css': { type: 'asset', source: 'css' } });
  assert.ok(files.includes('./assets/app.js') && files.includes('./assets/app.css'));
  for (const page of ['fight.html', 'sprite-preview.html']) {
    assert.ok(files.includes(`./${page}`));
    const scripts = [...readFileSync(new URL(page, folder), 'utf8').matchAll(/"\.\/(engine\/[\w-]+\.\w+)"/g)].map(m => `./${m[1]}`);
    assert.deepEqual(scripts.filter(name => !files.includes(name)), [], page);
  }
  // Every other page is an experiment, so a new one has to be put on one side or the other.
  const pages = readdirSync(folder).filter(name => name.endsWith('.html') && !files.includes(`./${name}`));
  assert.ok(pages.every(name => /compare|team-fight|showcase/.test(name)), pages.join());
});

test('GIVEN a controlling worker WHEN an experiment asks for its files THEN it leaves them to the browser and keeps answering the game', () => {
  const { answers } = worker();
  for (const path of ['sprites/weighty-varro/0-scutum.webp', 'team-fight.html', 'engine/sculpted-frames.js', 'showcase.html', 'showcase-admin.html', 'engine/showcase-admin.js', 'models/blades.bin', 'engine/live-cast.js', 'engine/showcase-picker.css']) assert.equal(answers(path), false, path);
  for (const path of ['fight.html', 'engine/render.js', 'assets/app.js']) assert.equal(answers(path), true, path);
});
