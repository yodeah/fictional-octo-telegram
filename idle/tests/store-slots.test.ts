import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { newShade } from '../src/rules/shade.ts';

// Mount the real store in Node. Effects are collected for the test to run, and the engine
// reads as failed to load (null), which is the one state that needs no browser.
const effects: (() => (() => void) | void)[] = [];
Object.assign(globalThis, { storeEffects: effects });
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/state/store.ts')) {
      if (specifier === 'react') return { url: 'test:react', shortCircuit: true };
      if (specifier === '../fight/FightView.tsx') return { url: 'test:loader', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'test:loader') return { format: 'module', shortCircuit: true, source: 'export const loadHades = () => Promise.reject()' };
    if (url !== 'test:react') return next(url, context);
    return { format: 'module', shortCircuit: true, source: `
      export const useCallback = fn => fn
      export const useEffect = effect => globalThis.storeEffects.push(effect)
      export const useReducer = () => [0, () => {}]
      export const useState = initial => [initial === undefined ? null : initial, () => {}]
      export const useRef = current => ({ current })` };
  }
});
const store = await import('../src/state/store.ts');
hooks.deregister();

const KEY = 'ash-and-obol.shade.v1';
const NOW = 1767225600000;

function define(t: TestContext, name: string, descriptor: PropertyDescriptor) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, ...descriptor });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, name, prior);
    else Reflect.deleteProperty(globalThis, name);
  });
}

function browser(t: TestContext) {
  const slots = new Map<string, string>();
  const writes: string[] = [];
  const storage = {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem(key: string, value: string) {
      writes.push(key);
      slots.set(key, value);
    },
    removeItem(key: string) { slots.delete(key); }
  } satisfies Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  define(t, 'localStorage', { value: storage });
  t.mock.method(Date, 'now', () => NOW);
  return { slots, writes };
}

const shadeNamed = (name: string) => newShade(name, 'blade', NOW - 1000, 7);

async function playing(t: TestContext) {
  const env = browser(t);
  const handlers = new Map<string, () => void>();
  const target = {
    addEventListener: (name: string, handler: () => void) => handlers.set(name, handler),
    removeEventListener: (name: string) => handlers.delete(name)
  };
  const page = { ...target, visibilityState: 'visible' };
  define(t, 'document', { value: page });
  define(t, 'window', { value: target });
  t.mock.timers.enable({ apis: ['setInterval'] });
  const shade = shadeNamed('Varro');
  effects.length = 0;
  const game = store.useGame(shade);
  assert.equal(game.ready, true);
  assert.equal(game.now, NOW);
  assert.doesNotThrow(game.dismissAway);
  const cleanups = effects.map(effect => effect());
  const unmount = () => cleanups.forEach(cleanup => cleanup?.());
  return { ...env, store, shade, handlers, page, unmount };
}

test('GIVEN a running game WHEN the timer fires, the page hides and it unmounts THEN each writes the live shade', async t => {
  const { slots, writes, shade, handlers, page, unmount } = await playing(t);
  assert.equal(shade.lastSeen, NOW);
  t.mock.timers.tick(5000);
  assert.equal(writes.length, 1);
  handlers.get('pagehide')!();
  page.visibilityState = 'hidden';
  handlers.get('visibilitychange')!();
  assert.equal(writes.length, 3);
  page.visibilityState = 'visible';
  handlers.get('visibilitychange')!();
  assert.equal(writes.length, 3);
  unmount();
  assert.equal(writes.length, 4);
  assert.equal(handlers.size, 0);
  assert.equal(JSON.parse(slots.get(KEY)!).lastSeen, NOW);
});

test('GIVEN a running game whose save was deleted WHEN it is cleaned up THEN the shade stays deleted', async t => {
  const { slots, store, shade, handlers, unmount } = await playing(t);
  store.wipe(shade);
  handlers.get('pagehide')!();
  unmount();
  assert.equal(slots.has(KEY), false);
});

// Last: replacing stops this module's autosave for good, as it does a page's.
test('GIVEN a running game whose save was replaced WHEN it is cleaned up THEN the replacement stays', async t => {
  const { slots, store, unmount } = await playing(t);
  assert.equal(store.replaceSave(shadeNamed('Import')), true);
  t.mock.timers.tick(5000);
  unmount();
  assert.equal(JSON.parse(slots.get(KEY)!).name, 'Import');
});
