import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import type { Action, Clock, Session, WriteSave } from '../src/application/session.ts';
import { buy, restock } from '../src/rules/shop.ts';
import { newShade, type Shade } from '../src/rules/shade.ts';
import { value } from '../src/rules/gear.ts';
import { catchUp } from '../src/rules/farm.ts';
import { readShade } from '../src/rules/saveSafe.ts';

// Mount the existing action callback in Node, keeping the original store source for coverage.
// The session tests supply the time and storage. Effects and the browser loader stay outside.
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
      export const useEffect = () => {}
      export const useReducer = () => [0, () => {}]
      export const useState = initial => [initial, () => {}]
      export const useRef = current => ({ current })` };
  }
});
const store = await import('../src/state/store.ts');
hooks.deregister();

const now = 1767225600000;
const clock: Clock = () => now;
const key = 'sword@1';
const purchase: Action<string> = (draft, at) => {
  const error = buy(draft, key, at);
  return error === null ? { ok: true, value: key } : { ok: false, error };
};

function throughStore(shade: Shade): Session {
  const game = store.useGame(shade);
  return {
    shade,
    tick: at => {
      const purseBefore = shade.purse;
      const report = catchUp(shade, at);
      restock(shade, at);
      return { ...report, raids: [], purseBefore };
    },
    execute: <T>(at: number, action: Action<T>) => {
      let result: ReturnType<Action<T>> | undefined;
      const error = game.act((draft, time) => {
        assert.equal(time, at);
        result = action(draft, time);
        return result.ok ? null : result.error;
      });
      if (error) return { ok: false, error };
      assert.ok(result?.ok);
      return result;
    }
  };
}

test('GIVEN a fixed clock and a full browser store WHEN the purchase is retried THEN only the successful draft reaches storage', t => {
  const shade = newShade('Varro', 'blade', now - 1000, 7);
  shade.purse = 1000;
  const primary = 'ash-and-obol.shade.v1';
  const slots = new Map([[primary, JSON.stringify(shade)]]);
  const original = slots.get(primary);
  let blocked = true;
  const storage = {
    setItem(name: string, value: string) {
      if (blocked) throw new Error('Storage full');
      slots.set(name, value);
    }
  } satisfies Pick<Storage, 'setItem'>;
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  t.mock.method(Date, 'now', clock);
  const write: WriteSave = store.save;
  const session = throughStore(shade);
  assert.equal(session.tick(clock()).seconds, 1);
  const before = structuredClone(shade);
  assert.equal(write(shade), false);
  assert.deepEqual(session.execute(clock(), purchase), { ok: false, error: 'Could not save this action. Check your browser storage and try again.' });
  assert.equal(session.shade.lastSeen, now);
  assert.equal(session.shade.purse, 1000);
  assert.deepEqual(session.shade.pack, {});
  assert.deepEqual(session.shade.shop.stock, before.shop.stock);
  assert.equal(slots.get(primary), original);
  blocked = false;
  assert.deepEqual(session.execute(clock(), purchase), { ok: true, value: key });
  assert.equal(session.shade.purse, 1000 - value(key));
  assert.equal(session.shade.shop.stock[key], 4);
  assert.equal(session.shade.pack[key], 1);
  assert.deepEqual(readShade(slots.get(primary) ?? ''), shade);
});
