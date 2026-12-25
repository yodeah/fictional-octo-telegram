import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserSlots } from '../src/adapters/browser.ts';
import { createSaves } from '../src/application/saves.ts';
import { createSession, type Action, type Clock, type WriteSave } from '../src/application/session.ts';
import { buy } from '../src/rules/shop.ts';
import { newShade } from '../src/rules/shade.ts';
import { value } from '../src/rules/gear.ts';
import { readShade } from '../src/rules/saveSafe.ts';

const now = 1767225600000;
const clock: Clock = () => now;
const key = 'sword@1';
const purchase: Action<string> = (draft, at) => {
  assert.equal(at, now);
  const error = buy(draft, key, at);
  return error === null ? { ok: true, value: key } : { ok: false, error };
};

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
  const write: WriteSave = createSaves(browserSlots, clock).save;
  const session = createSession(shade, { clock, write, engine: () => null, changed: () => {} });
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
