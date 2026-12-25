import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { outcome } from '../src/application/session.ts';
import { makeBots } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { xpToNext } from '../src/rules/curve.ts';
import { enemies } from '../src/rules/enemies.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { catchUpWithRaids, raidCandidates } from '../src/rules/raid.ts';
import { newShade, type Shade } from '../src/rules/shade.ts';

// The store mounted in Node over hooks that keep state between renders, so what the screens see
// (`ready`, `away`, `moments`, `execute`) is observed the way they see it.
interface Hooks {
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useReducer: (reduce: (x: number) => number, initial: number) => [number, () => void];
  useRef: (current: unknown) => { current: unknown };
  useCallback: (fn: unknown) => unknown;
  useEffect: (effect: () => (() => void) | void, deps?: unknown[]) => void;
}
interface Engine { Sim: SimApi }
const world = {} as { hooks: Hooks; loadHades: () => Promise<Engine> };
Object.assign(globalThis, { sessionWorld: world });
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/state/store.ts')) {
      if (specifier === 'react') return { url: 'test:react', shortCircuit: true };
      if (specifier === '../fight/FightView.tsx') return { url: 'test:loader', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'test:loader') {
      return { format: 'module', shortCircuit: true, source: 'export const loadHades = () => globalThis.sessionWorld.loadHades()' };
    }
    if (url !== 'test:react') return next(url, context);
    return { format: 'module', shortCircuit: true, source:
      ['useState', 'useReducer', 'useRef', 'useCallback', 'useEffect']
        .map(name => `export const ${name} = (...args) => globalThis.sessionWorld.hooks.${name}(...args)`).join('\n') };
  }
});
const { useGame } = await import('../src/state/store.ts');
hooks.deregister();

/** One action through the store: null once saved, or why not. */
function act(game: ReturnType<typeof useGame>, change: (draft: Shade, now: number) => string | null | void) {
  const result = game.execute((draft, now) => outcome(change(draft, now) ?? null));
  return result.ok ? null : result.error;
}

const KEY = 'ash-and-obol.shade.v1';
const NOW = Date.UTC(2026, 10, 28, 12);
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';

function mount(shade: Shade) {
  const cells: unknown[] = [];
  const deps: (unknown[] | undefined)[] = [], cleanups: ((() => void) | void)[] = [];
  let at = 0, effectAt = 0, dirty = false;
  let pending: (() => void)[] = [];
  let game!: ReturnType<typeof useGame>;
  const cell = <T>(make: () => T) => {
    const i = at++;
    if (!(i in cells)) cells[i] = make();
    return i;
  };
  world.hooks = {
    useState(initial) {
      const i = cell(() => typeof initial === 'function' ? (initial as () => unknown)() : initial);
      return [cells[i], next => {
        const value = typeof next === 'function' ? (next as (x: unknown) => unknown)(cells[i]) : next;
        if (value === cells[i]) return;
        cells[i] = value;
        dirty = true;
      }];
    },
    useReducer(reduce, initial) {
      const i = cell(() => initial);
      return [cells[i] as number, () => { cells[i] = reduce(cells[i] as number); dirty = true; }];
    },
    useRef(current) { return cells[cell(() => ({ current }))] as { current: unknown }; },
    useCallback(fn) { return cells[cell(() => fn)]; },
    useEffect(effect, next) {
      const i = effectAt++;
      if (deps[i] && next && next.every((value, k) => value === deps[i]![k])) return;
      deps[i] = next;
      pending.push(() => { cleanups[i]?.(); cleanups[i] = effect(); });
    }
  };
  const render = () => {
    do {
      at = 0; effectAt = 0; dirty = false;
      game = useGame(shade);
      const run = pending;
      pending = [];
      run.forEach(effect => effect());
    } while (dirty);
  };
  render();
  return {
    get game() { if (dirty) render(); return game; },
    unmount: () => cleanups.forEach(cleanup => cleanup?.())
  };
}

function define(t: TestContext, name: string, value: unknown) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, name, prior);
    else Reflect.deleteProperty(globalThis, name);
  });
}

async function play(t: TestContext, shade: Shade, engine: () => Promise<Engine> = () => Promise.reject(Error('no engine'))) {
  const disk = { blocked: false, writes: 0 };
  // Registered first, so it unmounts while the browser stand-ins are still there.
  let unmount = () => {};
  t.after(() => unmount());
  define(t, 'localStorage', {
    getItem: () => null,
    setItem(key: string) {
      if (disk.blocked) throw Error('Storage full');
      if (key === KEY) disk.writes++;
    },
    removeItem: () => {}
  });
  const handlers = new Map<string, () => void>();
  const target = {
    addEventListener: (name: string, handler: () => void) => handlers.set(name, handler),
    removeEventListener: (name: string) => handlers.delete(name)
  };
  const page = { ...target, visibilityState: 'visible' };
  define(t, 'document', page);
  define(t, 'window', target);
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: NOW });
  world.loadHades = engine;
  const mounted = mount(shade);
  unmount = mounted.unmount;
  /** Lets the loader settle and renders, which starts the ticking. */
  const load = async () => {
    await new Promise(resolve => setImmediate(resolve));
    void mounted.game;
  };
  /** Time passes while the tab is throttled: no timer fires until the next tick asked for. */
  const jump = (ms: number) => t.mock.timers.setTime(Date.now() + ms);
  const show = () => handlers.get('visibilitychange')!();
  return { mounted, disk, page, handlers, load, jump, show, shade };
}

const idler = () => newShade('Varro', 'blade', NOW, 7);
/** One kill short of level two, hunting the first enemy. */
function climber() {
  const shade = idler();
  shade.hunt = enemies[0]!.id;
  shade.xp = xpToNext(1) - 1;
  return shade;
}

const winner = { createBattle: () => ({ winner: 1, time: 0, events: [], fighters: [] }), step: () => {} } satisfies SimApi;

/** A rich shade and the moment a bot raids it, found by trying each candidate. */
function raided() {
  const shade = sampleShade('Target', 55, 'blade', 9);
  shade.created = NOW - 200 * 3600000;
  shade.purse = 500000;
  shade.hunt = null;
  const bots = makeBots(shade.seed, shade.created);
  for (const candidate of raidCandidates(bots, NOW, NOW + 48 * 3600000)) {
    const trial = structuredClone(shade);
    trial.lastSeen = candidate.at - 1000;
    if (catchUpWithRaids(trial, bots, candidate.at + 1000, winner).raids.length) {
      shade.lastSeen = candidate.at - 1000;
      return { shade, at: candidate.at + 1000 };
    }
  }
  throw Error('no raid found');
}

test('GIVEN an engine still loading WHEN time passes THEN nothing catches up until it arrives', async t => {
  let arrive!: (engine: Engine) => void;
  const shade = climber();
  const { mounted, disk, load } = await play(t, shade, () => new Promise(resolve => { arrive = resolve; }));
  t.mock.timers.tick(60000);
  assert.equal(mounted.game.ready, false);
  assert.equal(shade.lastSeen, NOW);
  assert.equal(disk.writes, 0);
  arrive({ Sim: winner });
  await load();
  assert.equal(mounted.game.ready, true);
  assert.equal(shade.lastSeen, NOW + 60000);
  assert.ok(shade.kills > 0);
});

test('GIVEN an engine that fails to load WHEN the game starts THEN farming still catches up without raids', async t => {
  const { shade: target, at } = raided();
  target.hunt = enemies[0]!.id;
  const { mounted, load, jump, show } = await play(t, target);
  jump(at - NOW);
  await load();
  assert.equal(mounted.game.ready, true);
  assert.equal(target.lastSeen, at);
  show();
  assert.equal(target.raids?.length ?? 0, 0);
});

test('GIVEN a running game WHEN a gap of exactly 90 seconds ticks THEN it becomes moments and no away report', async t => {
  const { mounted, jump, show, load } = await play(t, climber());
  await load();
  jump(90000);
  show();
  assert.equal(mounted.game.away, null);
  assert.equal(mounted.game.moments[0]?.kind, 'level');
  mounted.game.takeMoment(mounted.game.moments[0]!);
  assert.deepEqual(mounted.game.moments.filter(m => m.kind === 'level'), []);
});

test('GIVEN a running game WHEN gaps above 90 seconds tick THEN one saved away report grows until dismissed', async t => {
  const { mounted, disk, jump, show, load, shade } = await play(t, climber());
  await load();
  jump(90001);
  show();
  assert.equal(mounted.game.away?.seconds, 90.001);
  assert.deepEqual(mounted.game.moments, []);
  assert.equal(disk.writes, 1);
  const purse = mounted.game.away.purseBefore;
  jump(100000);
  disk.blocked = true;
  show();
  assert.equal(mounted.game.away?.seconds, 190.001);
  assert.equal(mounted.game.away?.purseBefore, purse);
  assert.equal(shade.lastSeen, NOW + 190001);
  assert.equal(disk.writes, 1);
  mounted.game.dismissAway();
  assert.equal(mounted.game.away, null);
});

test('GIVEN a rich shade WHEN a short gap holds a raid THEN the tick reports it away and saves', async t => {
  const { shade, at } = raided();
  const { mounted, disk, jump, show, load } = await play(t, shade, () => Promise.resolve({ Sim: winner }));
  jump(shade.lastSeen - NOW);
  await load();
  assert.equal(disk.writes, 0);
  jump(at - Date.now());
  show();
  assert.equal(mounted.game.away?.raids.length, 1);
  assert.equal(disk.writes, 1);
});

test('GIVEN a rich shade WHEN an action passes a raid THEN the raid is recorded but not reported away', async t => {
  const { shade, at } = raided();
  const { mounted, jump, load } = await play(t, shade, () => Promise.resolve({ Sim: winner }));
  jump(shade.lastSeen - NOW);
  await load();
  jump(at - Date.now());
  assert.equal(act(mounted.game, () => null), null);
  assert.equal(shade.raids?.length, 1);
  assert.equal(mounted.game.away, null);
});

test('GIVEN a running game WHEN the Sutler day turns THEN only the next tick restocks', async t => {
  const { mounted, jump, show, load, shade } = await play(t, idler());
  await load();
  const day = shade.shop.day;
  jump(2 * 86400000);
  let seen = -1;
  assert.equal(act(mounted.game, draft => { seen = draft.shop.day; }), null);
  assert.equal(seen, day);
  show();
  assert.equal(shade.shop.day, day + 2);
});

test('GIVEN a hunt the shade may no longer take WHEN it catches up THEN only a tick notes why it stopped', async t => {
  const gated = enemies.find(e => e.slayer)!;
  const stopped = (shade: Shade) => shade.log.filter(entry => entry.text.includes('needs Slayer')).length;
  const { mounted, jump, show, load, shade } = await play(t, idler());
  await load();
  shade.hunt = gated.id;
  jump(1000);
  act(mounted.game, () => null);
  assert.equal(stopped(shade), 0);
  shade.hunt = gated.id;
  jump(1000);
  show();
  assert.equal(stopped(shade), 1);
});

test('GIVEN time not yet ticked WHEN an action levels the shade THEN the action sees it advanced and both queue one banner', async t => {
  const { mounted, disk, jump, load, shade } = await play(t, climber());
  await load();
  jump(60000);
  let kills = 0;
  assert.equal(act(mounted.game, (draft, now) => {
    assert.equal(now, NOW + 60000);
    kills = draft.kills;
    draft.level += 3;
  }), null);
  assert.ok(kills > 0);
  assert.equal(disk.writes, 1);
  const [banner] = mounted.game.moments;
  assert.ok(banner?.kind === 'level');
  assert.deepEqual([banner.from, banner.to], [1, shade.level]);
});

test('GIVEN a full storage WHEN an action is refused or cannot be saved THEN time and its moments stay but the draft goes', async t => {
  const { mounted, disk, jump, load, shade } = await play(t, climber());
  await load();
  jump(60000);
  disk.blocked = true;
  assert.equal(act(mounted.game, draft => { draft.level = 50; }), SAVE_ERROR);
  assert.equal(shade.lastSeen, NOW + 60000);
  assert.equal(shade.level, 2);
  assert.equal(mounted.game.moments[0]?.kind, 'level');
  jump(1000);
  assert.equal(act(mounted.game, draft => { draft.purse = 9; return 'No.'; }), 'No.');
  assert.equal(shade.lastSeen, NOW + 61000);
  assert.notEqual(shade.purse, 9);
  assert.equal(disk.writes, 0);
});

test('GIVEN a throttled tab WHEN an action is the first to pass 90 seconds THEN no away report or moment tells of it', async t => {
  const { mounted, jump, load, shade } = await play(t, climber());
  await load();
  jump(3600000);
  assert.equal(act(mounted.game, () => null), null);
  assert.ok(shade.level > 1);
  assert.equal(mounted.game.away, null);
  assert.deepEqual(mounted.game.moments, []);
});

test('GIVEN time not yet ticked WHEN the page hides and returns THEN hiding saves as is and returning ticks', async t => {
  const { disk, jump, show, load, page, handlers, shade } = await play(t, idler());
  await load();
  jump(2000);
  page.visibilityState = 'hidden';
  show();
  handlers.get('pagehide')!();
  assert.equal(disk.writes, 2);
  assert.equal(shade.lastSeen, NOW);
  page.visibilityState = 'visible';
  show();
  assert.equal(shade.lastSeen, NOW + 2000);
});

test('GIVEN time not yet ticked WHEN a typed action runs THEN it sees the clock and answers with its saved value', async t => {
  const { mounted, disk, jump, load, shade } = await play(t, idler());
  await load();
  jump(2000);
  assert.deepEqual(mounted.game.execute((draft, now) => {
    draft.vault = 4;
    return { ok: true, value: now };
  }), { ok: true, value: NOW + 2000 });
  assert.equal(shade.vault, 4);
  assert.equal(disk.writes, 1);
});
