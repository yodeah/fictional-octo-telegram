import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { browserClock, browserSlots } from '../src/adapters/browser.ts';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { exportCode, importCode } from '../src/rules/saveCode.ts';
import { newShade, type Shade } from '../src/rules/shade.ts';

// One save contract, run against memory slots and the browser adapter.
const KEY = 'ash-and-obol.shade.v1';
const BACKUP = 'ash-and-obol.shade.backup.v1';
const REMINDER = 'ash-and-obol.code-reminder.v1';
const NOW = 1767225600000;

function define(t: TestContext, name: string, descriptor: PropertyDescriptor) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, ...descriptor });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, name, prior);
    else Reflect.deleteProperty(globalThis, name);
  });
}

function browser(t: TestContext, initial: Record<string, string> = {}) {
  const slots = new Map(Object.entries(initial));
  const fail = { write: false, remove: '' };
  const writes: string[] = [];
  const storage = {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem(key: string, value: string) {
      if (fail.write) throw new Error('Storage full');
      writes.push(key);
      slots.set(key, value);
    },
    removeItem(key: string) {
      if (fail.remove === key) throw new Error('Storage locked');
      slots.delete(key);
    }
  } satisfies Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  define(t, 'localStorage', { value: storage });
  t.mock.method(Date, 'now', () => NOW);
  return { slots, fail, writes };
}

const shadeNamed = (name: string) => newShade(name, 'blade', NOW - 1000, 7);
/** As the store wires it. A new one is what a page reload gives the game. */
const open = () => createSaves(browserSlots, browserClock);

test('GIVEN empty slots WHEN the game looks for a save THEN it finds none and writes nothing', t => {
  const { writes } = browser(t);
  const saves = open();
  assert.equal(saves.load(), null);
  assert.deepEqual(saves.storedSave(), { state: 'none' });
  assert.deepEqual(writes, []);
});

test('GIVEN storage that cannot be reached WHEN the game reads and writes THEN only deletion throws', t => {
  define(t, 'localStorage', { get: () => { throw new Error('SecurityError'); } });
  const saves = open();
  const shade = shadeNamed('Varro');
  assert.equal(saves.load(), null);
  assert.deepEqual(saves.storedSave(), { state: 'none' });
  assert.equal(saves.save(shade), false);
  assert.equal(saves.replaceSave(shade), false);
  assert.equal(saves.codeReminderDue(10), true);
  assert.doesNotThrow(() => saves.quietCodeReminder());
  assert.throws(() => saves.wipe(), /SecurityError/);
});

test('GIVEN a damaged primary slot WHEN the game loads THEN both slots keep their bytes and the backup is offered', t => {
  const backup = `{"at":${NOW},"save":${JSON.stringify(shadeNamed('Brutus'))}}`;
  const { slots, writes } = browser(t, { [KEY]: '{broken', [BACKUP]: backup });
  const saves = open();
  assert.equal(saves.load(), null);
  const state = saves.storedSave();
  assert.ok(state.state === 'damaged');
  assert.equal(state.raw, '{broken');
  assert.equal(state.backup?.shade.name, 'Brutus');
  assert.deepEqual([slots.get(KEY), slots.get(BACKUP), writes], ['{broken', backup, []]);
});

test('GIVEN a good save and a damaged backup WHEN the game loads twice THEN the backup is rewritten once from the stored text', t => {
  const raw = JSON.stringify(shadeNamed('Varro'));
  const { slots, writes } = browser(t, { [KEY]: raw, [BACKUP]: '{broken' });
  const saves = open();
  assert.equal(saves.load()?.name, 'Varro');
  assert.equal(saves.load()?.name, 'Varro');
  assert.equal(slots.get(BACKUP), `{"at":${NOW},"save":${raw}}`);
  assert.deepEqual(writes, [BACKUP]);
  assert.equal(slots.get(KEY), raw);
});

test('GIVEN a full storage WHEN a good save loads and is written THEN it loads and the write reports failure', t => {
  const raw = JSON.stringify(shadeNamed('Varro'));
  const { slots, fail } = browser(t, { [KEY]: raw });
  fail.write = true;
  const saves = open();
  const shade = saves.load();
  assert.ok(shade);
  shade.purse = 50;
  assert.equal(saves.save(shade), false);
  assert.deepEqual([...slots], [[KEY, raw]]);
});

test('GIVEN a failed replacement WHEN the running shade saves THEN its autosave still works', t => {
  const { slots, fail } = browser(t);
  const saves = open();
  fail.write = true;
  assert.equal(saves.replaceSave(shadeNamed('Import')), false);
  fail.write = false;
  assert.equal(saves.save(shadeNamed('Varro')), true);
  assert.equal(JSON.parse(slots.get(KEY)!).name, 'Varro');
});

test('GIVEN a replaced save WHEN the old shade saves before and after a reload THEN only the reloaded game writes', t => {
  const { slots } = browser(t);
  const saves = open();
  const old = shadeNamed('Varro');
  const imported = importCode(exportCode(shadeNamed('Import'))) as Shade;
  assert.ok(exportCode(imported).startsWith('AO1.'));
  assert.equal(saves.replaceSave(imported), true);
  const bytes = slots.get(KEY);
  assert.equal(saves.save(old), true);
  assert.equal(slots.get(KEY), bytes);
  const next = open();
  const loaded = next.load();
  assert.ok(loaded);
  assert.equal(loaded.name, 'Import');
  assert.equal(loaded.v, 1);
  loaded.purse = 9;
  assert.equal(next.save(loaded), true);
  assert.equal(JSON.parse(slots.get(KEY)!).purse, 9);
});

test('GIVEN a deleted shade WHEN it saves once more THEN neither slot comes back and another shade can be saved', t => {
  const shade = shadeNamed('Varro');
  const { slots } = browser(t, { [KEY]: JSON.stringify(shade), [BACKUP]: 'copy', [REMINDER]: '1' });
  const saves = open();
  saves.wipe(shade);
  assert.equal(saves.save(shade), true);
  assert.deepEqual([...slots], [[REMINDER, '1']]);
  assert.equal(saves.save(shadeNamed('Brutus')), true);
  assert.equal(JSON.parse(slots.get(KEY)!).name, 'Brutus');
});

test('GIVEN a primary slot that refuses removal WHEN the save is deleted THEN it throws and both slots remain', t => {
  const { slots, fail } = browser(t, { [KEY]: 'primary', [BACKUP]: 'copy' });
  fail.remove = KEY;
  const saves = open();
  assert.throws(() => saves.wipe(), /Storage locked/);
  assert.deepEqual([...slots.keys()], [KEY, BACKUP]);
});

test('GIVEN a level ten shade WHEN the code note is dismissed THEN the clock time is stored and the note stays quiet', t => {
  const { slots } = browser(t);
  const saves = open();
  assert.equal(saves.codeReminderDue(10), true);
  saves.quietCodeReminder();
  assert.equal(slots.get(REMINDER), String(NOW));
  assert.equal(saves.codeReminderDue(10), false);
});

function memory() {
  const held = new Map<string, string>();
  const state = { full: false };
  const slots: Slots = {
    read: key => held.get(key) ?? null,
    write: (key, value) => {
      if (state.full) throw new Error('Storage full');
      held.set(key, value);
    },
    remove: key => { held.delete(key); }
  };
  return { slots, held, state };
}

function overBrowser(t: TestContext) {
  const { slots, fail } = browser(t);
  const held = slots;
  const state = { set full(value: boolean) { fail.write = value; } };
  return { slots: browserSlots, held, state };
}

for (const [name, open] of [['memory', memory], ['browser', overBrowser]] as const) {
  test(`GIVEN ${name} slots WHEN a save is written, fails, reloads and is deleted THEN only good writes remain`, t => {
    const { slots, held, state } = open(t);
    const saves = createSaves(slots, () => NOW);
    const shade = newShade('Varro', 'blade', NOW - 1000, 7);
    assert.equal(saves.load(), null);
    assert.equal(saves.save(shade), true);
    const bytes = held.get(KEY);
    state.full = true;
    shade.purse = 50;
    assert.equal(saves.save(shade), false);
    assert.equal(saves.replaceSave(shade), false);
    saves.quietCodeReminder();
    assert.equal(createSaves(slots, () => NOW).load()?.name, 'Varro');
    assert.deepEqual([...held], [[KEY, bytes]]);
    state.full = false;
    assert.equal(createSaves(slots, () => NOW).load()?.name, 'Varro');
    assert.equal(held.get(BACKUP), `{"at":${NOW},"save":${bytes}}`);
    saves.wipe(shade);
    assert.equal(saves.save(shade), true);
    assert.equal(held.size, 0);
    assert.deepEqual(saves.storedSave(), { state: 'none' });
  });
}

test('GIVEN a mocked system time WHEN the browser clock is read THEN it returns that time', t => {
  t.mock.method(Date, 'now', () => NOW);
  assert.equal(browserClock(), NOW);
});
