// A Catacombs room committed over a real session, real saves and the real sim, and the screens' buttons.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { delveRoom, type RoomOrder } from '../src/application/delve.ts';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession, type Session } from '../src/application/session.ts';
import { runToEnd } from '../src/rules/arena/index.ts';
import { sampleShade } from '../src/rules/build.ts';
import { enterDoor, roomBattle, ROOM_LIMIT, startRun, type CatacombSim, type Run } from '../src/rules/catacombs.ts';
import { beginDelve, stepDelve } from '../src/rules/delve.ts';
import type { Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as CatacombSim;

// The screens' state and effects, kept between renders the way React keeps them.
const screen = { cells: [] as unknown[], at: 0, effects: [] as (() => void)[] };
Object.assign(globalThis, { delveScreen: screen, addEventListener() {}, history: { state: null }, delveSim: sim, scrollTo() {} });
registerHooks({
  resolve(specifier, context, next) {
    if (/\/ui\/catacombs\/(Lanternfall|Run)\.tsx$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: 'delve:react', shortCircuit: true };
      if (specifier === '../../fight/arena.ts') return { url: 'delve:loader', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'delve:loader') return stand('export const loadHades = async () => ({ Sim: globalThis.delveSim })');
    if (url !== 'delve:react') return next(url, context);
    return stand(`
      const screen = globalThis.delveScreen;
      export const useState = start => {
        const i = screen.at++, cells = screen.cells;
        if (!(i in cells)) cells[i] = typeof start === 'function' ? start() : start;
        return [cells[i], value => { cells[i] = value; }];
      };
      export const useRef = current => ({ current });
      export const useEffect = effect => { screen.effects.push(effect); };`);
  }
});
const { Catacombs } = await import('../src/ui/catacombs/Lanternfall.tsx');
const { RunView } = await import('../src/ui/catacombs/Run.tsx');
const { CatacombFight } = await import('../src/ui/catacombs/CatacombFight.tsx');

const KEY = 'ash-and-obol.shade.v1';
const NOW = Date.UTC(2026, 10, 28, 12);
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';
const SETTLED = { ok: false, error: 'That room is already settled.' };

/** A shade standing in the first room of a run, which is being fought. */
function delver(): Shade {
  const shade = sampleShade('Delver', 20, 'blade', 5);
  shade.lastSeen = NOW;
  assert.equal(beginDelve(shade, 1, NOW), null);
  const next: Run = structuredClone(shade.delve!);
  assert.equal(enterDoor(next, 0), null);
  assert.equal(stepDelve(shade, next, NOW), null);
  return shade;
}

function storage() {
  const map = new Map<string, string>();
  const disk = { blocked: false, map };
  const slots: Slots = {
    read: key => map.get(key) ?? null,
    write: (key, text) => {
      if (disk.blocked) throw Error('Storage full');
      map.set(key, text);
    },
    remove: key => { map.delete(key); }
  };
  return { disk, map, saves: createSaves(slots, () => NOW) };
}

/** A session over `shade`, saved first; `reload` opens what is on disk as a new tab would. */
function open(shade = delver(), kept = storage()) {
  const { disk, map, saves } = kept;
  assert.equal(saves.save(shade), true);
  const session = createSession(shade, { write: saves.save, engine: () => null, changed: () => {} });
  const load = () => saves.load()!;
  const reload = () => open(load(), kept);
  return { disk, map, shade, session, load, reload };
}

const order = (shade: Shade): RoomOrder => ({ seed: shade.delve!.seed, room: shade.delve!.room });

test('GIVEN a room being fought WHEN it is committed THEN the saved outcome and the replay come from one bout', () => {
  const { shade, session, load } = open();
  const shown = roomBattle(shade.delve!, shade.delve!.champion);
  const settled = session.execute(NOW, delveRoom(sim, order(shade)));
  assert.ok(settled.ok, JSON.stringify(settled));
  const { room, result, replay } = settled.value;
  assert.equal(room, 1);
  assert.deepEqual(replay, shown);
  const { slots, seed, map, waves, traps } = replay;
  const duel = runToEnd(sim, sim.createBattle(slots, seed, map, { waves, traps }), ROOM_LIMIT);
  assert.deepEqual([result.won, result.time], [duel.winner === 0, duel.time]);
  const saved = load().delve!;
  assert.notEqual(saved.phase, 'fight');
  assert.deepEqual([saved.kills, saved.time], [result.kills, result.time]);
});

test('GIVEN a room left by a reload WHEN the build has changed since THEN it is fought as it was first drawn', () => {
  const first = open();
  const shown = roomBattle(first.shade.delve!, first.shade.delve!.champion);
  const { shade, session } = first.reload();
  shade.equip.weapon = null;
  shade.level = 60;
  const settled = session.execute(NOW, delveRoom(sim, order(shade)));
  assert.ok(settled.ok, JSON.stringify(settled));
  assert.deepEqual(JSON.parse(JSON.stringify(settled.value.replay)), JSON.parse(JSON.stringify(shown)));
  const again = open().session.execute(NOW, delveRoom(sim, order(delver())));
  assert.ok(again.ok);
  assert.deepEqual(settled.value.result, again.value.result);
});

test('GIVEN a settled room WHEN it is committed again, even after a reload THEN it is refused and pays once', () => {
  const { map, shade, session, reload } = open();
  const asked = order(shade);
  assert.ok(session.execute(NOW, delveRoom(sim, asked)).ok);
  const stored = map.get(KEY), after = structuredClone(shade);
  assert.deepEqual(session.execute(NOW, delveRoom(sim, asked)), SETTLED);
  assert.deepEqual(shade, after);
  assert.equal(map.get(KEY), stored);
  assert.deepEqual(reload().session.execute(NOW, delveRoom(sim, asked)), SETTLED);
});

test('GIVEN an order gone stale WHEN it is committed THEN it is refused and nothing changes', () => {
  const cases: ((shade: Shade, asked: RoomOrder) => RoomOrder)[] = [
    (_, asked) => ({ ...asked, seed: asked.seed + 1 }),
    (_, asked) => ({ ...asked, room: asked.room + 1 }),
    (shade, asked) => { shade.delve!.phase = 'doors'; return asked; },
    (shade, asked) => { shade.delve = null; return asked; }
  ];
  for (const spoil of cases) {
    const { shade, session } = open();
    const asked = spoil(shade, order(shade));
    const before = structuredClone(shade);
    assert.deepEqual(session.execute(NOW, delveRoom(sim, asked)), SETTLED);
    assert.deepEqual(shade, before);
  }
});

test('GIVEN a full storage WHEN a room is committed and retried THEN nothing succeeds until it is saved once', () => {
  const { disk, map, shade, session, load } = open();
  const stored = map.get(KEY), before = structuredClone(shade), asked = order(shade);
  disk.blocked = true;
  assert.deepEqual(session.execute(NOW, delveRoom(sim, asked)), { ok: false, error: SAVE_ERROR });
  assert.deepEqual(shade, before);
  assert.equal(map.get(KEY), stored);
  disk.blocked = false;
  assert.ok(session.execute(NOW, delveRoom(sim, asked)).ok);
  assert.notEqual(load().delve!.phase, 'fight');
  assert.deepEqual(session.execute(NOW, delveRoom(sim, asked)), SETTLED);
});

interface Element {
  type: unknown;
  props: {
    children?: unknown; className?: string; opening?: string; news?: string;
    onClick?: () => void; onAgain?: () => void; onExit?: () => void; onDone?: (sim: CatacombSim) => void;
  };
}
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}
const wait = () => new Promise(resolve => setImmediate(resolve));

function mount(shade: Shade, session: Session) {
  Object.assign(screen, { cells: [], effects: [] });
  const said: (string | null)[] = [];
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment,
    execute: action => session.execute(NOW, action)
  };
  const render = () => {
    screen.at = 0;
    screen.effects = [];
    return elements(Catacombs({ game, say: text => { said.push(text); } }));
  };
  const view = () => render().find(e => e.type === RunView);
  const resume = () => render().find(e => e.type === 'button' && e.props.children === 'Resume')!.props.onClick!;
  const enterScreen = async () => { render(); screen.effects[0]!(); await wait(); };
  return { said, render, view, resume, enterScreen };
}

test('GIVEN a room left mid-fight WHEN the tab opens and Resume is pressed THEN it is settled once and told', async () => {
  const { shade, session, load } = open();
  const view = mount(shade, session);
  await view.enterScreen();
  const told = view.render().find(e => e.props.className === 'run-news')!;
  assert.match(String(told.props.children), /left in the middle of room 1\. It was fought without you: cleared\./);
  const saved = load();
  view.resume()();
  await wait();
  assert.equal(view.view()!.props.opening, told.props.children);
  assert.deepEqual(load().delve, saved.delve);
  assert.deepEqual(view.said, [null]);
});

test('GIVEN a room left mid-fight WHEN Resume is pressed while the tab settles it THEN only one press commits', async () => {
  const { shade, session } = open();
  const view = mount(shade, session);
  view.render();
  const press = view.resume();
  press();
  press();
  await wait();
  assert.deepEqual(view.said, [null]);
});

test('GIVEN the news of a left room WHEN the player goes on and steps back to the stair THEN the old news is gone', async () => {
  const { shade, session } = open();
  const view = mount(shade, session);
  await view.enterScreen();
  view.resume()();
  await wait();
  assert.match(view.view()!.props.opening!, /fought without you/);
  view.view()!.props.onExit!();
  assert.equal(view.render().find(e => e.props.className === 'run-news'), undefined);
  view.resume()();
  await wait();
  assert.equal(view.view()!.props.opening, '');
});

test('GIVEN a shade that falls in the left room WHEN the tab opens THEN the saved fall is shown and it can descend again', async () => {
  const shade = delver();
  shade.delve!.hp = 1;
  const { session, load } = open(shade);
  const view = mount(shade, session);
  await view.enterScreen();
  assert.equal(load().delve!.end, 'fell');
  assert.match(view.view()!.props.opening!, /you fell\./);
  view.view()!.props.onAgain!();
  assert.deepEqual([load().delve!.phase, load().delve!.room], ['doors', 0]);
});

test('GIVEN a full storage WHEN the tab settles a left room THEN only the failure is said and Resume retries', async () => {
  const { disk, shade, session, load } = open();
  const view = mount(shade, session);
  disk.blocked = true;
  await view.enterScreen();
  assert.deepEqual(view.said, [SAVE_ERROR]);
  assert.equal(view.render().find(e => e.props.className === 'run-news'), undefined);
  assert.equal(load().delve!.phase, 'fight');
  disk.blocked = false;
  view.resume()();
  await wait();
  assert.notEqual(load().delve!.phase, 'fight');
  assert.match(view.view()!.props.opening!, /fought without you/);
});

/** The run screen's own cells, apart from the tab's, and the watched bout ending in it. */
function watch(element: Element) {
  const tab = screen.cells;
  const cells: unknown[] = [];
  const render = () => {
    Object.assign(screen, { cells, at: 0 });
    const tree = elements(RunView(element.props as Parameters<typeof RunView>[0]));
    screen.cells = tab;
    return tree.find(e => e.type === CatacombFight)!;
  };
  return { end: () => render().props.onDone!(sim), news: () => render().props.news };
}

test('GIVEN a watched room WHEN its bout ends on a full storage THEN no success is shown until a save takes it', async () => {
  const { disk, shade, session, load } = open();
  const view = mount(shade, session);
  disk.blocked = true;
  view.render();
  view.resume()();
  await wait();
  const run = watch(view.view()!);
  run.end();
  assert.deepEqual(view.said, [SAVE_ERROR, SAVE_ERROR]);
  assert.equal(run.news(), '');
  assert.equal(load().delve!.phase, 'fight');
  disk.blocked = false;
  run.end();
  assert.match(run.news()!, /^Room 1 cleared in \d+ s/);
  assert.notEqual(load().delve!.phase, 'fight');
  run.end();
  assert.equal(view.said.at(-1), SETTLED.error);
});

test('GIVEN a practice room WHEN its bout ends THEN the run moves on without a save', () => {
  const run = startRun(1, 20, 500, 3, true);
  assert.equal(enterDoor(run, 0), null);
  const champion = delver().delve!.champion;
  const steps: Run[] = [];
  Object.assign(screen, { cells: [] });
  const element = { type: RunView, props: { run, champion, onRun: (next: Run) => { steps.push(next); }, onAgain() {}, onExit() {} } };
  const view = watch(element as unknown as Element);
  view.end();
  assert.equal(run.phase, 'fight');
  assert.notEqual(steps[0]!.phase, 'fight');
  assert.match(view.news()!, /^Room 1 cleared/);
});
