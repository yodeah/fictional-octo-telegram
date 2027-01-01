// The service worker of the built site: what every player downloads, and what is left on the server.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import config from '../vite.config.ts';

const folder = new URL('../public/', import.meta.url);

/** The worker the build writes, run with a stand-in for the browser's cache and network. */
function worker(bundle: Record<string, object> = {}, browser: object = {}) {
  const plugin = (config as any).plugins.flat().find((p: any) => p?.name === 'offline');
  let source = '';
  plugin.generateBundle.handler.call({ emitFile: (file: { source: string }) => { source = file.source; } }, {}, bundle);
  const listeners: Record<string, (event: any) => void> = {}, answered: string[] = [];
  const scope: Record<string, any> = {
    URL, location: { origin: 'https://ash.test' }, setTimeout: () => 0, Response,
    caches: { open: () => new Promise(() => {}), match: () => new Promise(() => {}) },
    fetch: () => new Promise(() => {}),
    self: { addEventListener: (name: string, listener: (event: any) => void) => { listeners[name] = listener; } },
    ...browser
  };
  const files: string[] = runInNewContext(`${source};FILES`, scope);
  return {
    source, files: [...files],
    /** What the worker answers a page with. */
    fetch(path: string, referrer: string) {
      return new Promise<any>((resolve, reject) => listeners['fetch']!({ request: { url: `https://ash.test/idle/${path}`, method: 'GET', mode: 'cors', referrer }, respondWith: (answer: Promise<any>) => answer.then(resolve, reject) }));
    },
    answers(path: string, referrer = 'https://ash.test/idle/') {
      const url = `https://ash.test/idle/${path}`;
      listeners['fetch']!({ request: { url, method: 'GET', mode: 'cors', referrer }, respondWith: () => answered.push(url) });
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
  assert.ok(pages.every(name => /compare|team-fight|showcase|hunt-3d/.test(name)), pages.join());
});

test('GIVEN a controlling worker WHEN an experiment asks for its files THEN it leaves them to the browser and keeps answering the game', () => {
  const { answers } = worker();
  for (const path of ['sprites/weighty-varro/0-scutum.webp', 'team-fight.html', 'engine/sculpted-frames.js', 'showcase.html', 'showcase-admin.html', 'engine/showcase-admin.js', 'models/blades.bin', 'engine/live-cast.js', 'engine/showcase-picker.css']) assert.equal(answers(path), false, path);
  for (const path of ['fight.html', 'engine/render.js', 'assets/app.js']) assert.equal(answers(path), true, path);
});

test('GIVEN a 3D hunt WHEN its page asks for models and scripts THEN they are kept for playing offline, and the newest comes first', async () => {
  const page = 'https://ash.test/idle/hunt-3d.html', kept = new Map<string, string>(), net = { down: false, calls: 0 };
  const answer = (text: string, ok = true) => ({ ok, text, clone: () => ({ text }) });
  const cache = { match: (path: string) => Promise.resolve(kept.has(path) ? answer(kept.get(path)!) : undefined), put: (path: string, { text }: { text: string }) => { kept.set(path, text); } };
  const { fetch: ask } = worker({}, {
    caches: { open: (name: string) => { assert.equal(name, 'ash-3d', 'it outlives the versions of the game'); return Promise.resolve(cache); } },
    fetch: () => { net.calls++; return net.down ? Promise.reject(new Error('offline')) : Promise.resolve(answer(`copy ${net.calls}`, net.calls < 4)); }
  });
  const path = 'models/gladius.bin';
  assert.equal((await ask(path, page)).text, 'copy 1');
  assert.equal((await ask(path, page)).text, 'copy 2');
  net.down = true;
  assert.equal((await ask(path, page)).text, 'copy 2');
  await assert.rejects(ask('models/axe.bin', page));
  net.down = false;
  assert.equal((await ask(path, page)).text, 'copy 2', 'nor shown while there is a good one');
  assert.equal((await ask('models/axe.bin', page)).text, 'copy 6');
  assert.deepEqual([...kept], [['/idle/models/gladius.bin', 'copy 2']], 'an answer that is an error is not kept');
  // The page itself comes from the game's own page, and the showcase still looks after itself.
  const { answers } = worker();
  assert.equal(answers('hunt-3d.html'), true);
  assert.equal(answers('engine/live-cast.js', `${page}?x=1`), true);
  assert.equal(answers('engine/live-model.js', 'https://ash.test/idle/showcase.html'), false);
});
