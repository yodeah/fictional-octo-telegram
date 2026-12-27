// The Cinder Pit committed over a real session, real saves and the real sim, and the screen's buttons.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { pitSettlement, pitWager, type WagerOrder } from '../src/application/pit.ts';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession, type Session } from '../src/application/session.ts';
import { runBout, type SimApi } from '../src/rules/arena/index.ts';
import { sampleShade } from '../src/rules/build.ts';
import { payoutOf, PIT_MAP, pitCard, pitRecord, trialOdds } from '../src/rules/pit.ts';
import type { Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

// The screen's state and effects, kept between renders the way React keeps them.
const screen = { cells: [] as unknown[], at: 0, deps: [] as (unknown[] | undefined)[], effects: 0, pending: [] as (() => void)[] };
Object.assign(globalThis, { pitScreen: screen, addEventListener() {}, history: { state: null }, pitSim: sim });
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/ui/Pit.tsx')) {
      if (specifier === 'react') return { url: 'pit:react', shortCircuit: true };
      if (specifier === '../fight/arena.ts') return { url: 'pit:loader', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'pit:loader') return stand('export const loadHades = async () => ({ Sim: globalThis.pitSim })');
    if (url !== 'pit:react') return next(url, context);
    return stand(`
      const screen = globalThis.pitScreen;
      export const useState = start => {
        const i = screen.at++;
        if (!(i in screen.cells)) screen.cells[i] = typeof start === 'function' ? start() : start;
        return [screen.cells[i], value => { screen.cells[i] = typeof value === 'function' ? value(screen.cells[i]) : value; }];
      };
      export const useEffect = (effect, deps) => {
        const i = screen.effects++;
        const old = screen.deps[i];
        if (!old || deps.some((d, at) => d !== old[at])) screen.pending.push(effect);
        screen.deps[i] = deps;
      };
      export const useCallback = run => run;
      export const useMemo = make => make();`);
  }
});
const { Pit } = await import('../src/ui/Pit.tsx');
const { Watch } = await import('../src/ui/Watch.tsx');

const KEY = 'ash-and-obol.shade.v1';
const NOW = Date.UTC(2026, 10, 28, 12);
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';
const SETTLED = { ok: false, error: 'That wager is already settled.' };

function bettor(): Shade {
  const shade = sampleShade('Bettor', 25, 'blade', 7);
  shade.lastSeen = NOW;
  shade.purse = 5000;
  return shade;
}

function storage(map = new Map<string, string>()) {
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
function open(shade = bettor(), kept = storage()) {
  const { disk, map, saves } = kept;
  assert.equal(saves.save(shade), true);
  const session = createSession(shade, { write: saves.save, engine: () => null, changed: () => {} });
  const load = () => saves.load()!;
  const reload = () => open(load(), kept);
  return { disk, map, shade, session, load, reload };
}

const order = (shade: Shade, more: Partial<WagerOrder> = {}): WagerOrder =>
  ({ n: pitRecord(shade).n, around: shade.level, side: 0, stake: 100, odds: [1.8, 1.8], ...more });

test('GIVEN a stake on the card on screen WHEN it is paid THEN the saved payment and the replay come from one bout', () => {
  const { shade, session, load } = open();
  const shown = pitCard(shade);
  const placed = session.execute(NOW, pitWager(order(shade)));
  assert.ok(placed.ok, JSON.stringify(placed));
  assert.deepEqual(placed.value.card.slots, shown.slots);
  assert.equal(placed.value.card.seed, shown.seed);
  assert.equal(load().purse, 4900);
  const paid = session.execute(NOW, pitSettlement(sim, 0));
  assert.ok(paid.ok, JSON.stringify(paid));
  const { card, winner, returned } = paid.value;
  assert.deepEqual([card.slots, card.seed], [placed.value.card.slots, placed.value.card.seed]);
  assert.equal(winner, runBout(sim, card.slots, card.seed, PIT_MAP));
  assert.equal(returned, winner === 0 ? 180 : winner === null ? 100 : 0);
  assert.equal(load().purse, 4900 + returned);
  assert.equal(load().wager, null);
  assert.equal(pitRecord(load()).bouts, 1);
});

test('GIVEN a paid wager WHEN it is paid again, even after a reload THEN it is refused and pays once', () => {
  const { map, shade, session, reload } = open();
  assert.ok(session.execute(NOW, pitWager(order(shade))).ok);
  assert.ok(session.execute(NOW, pitSettlement(sim, 0)).ok);
  const stored = map.get(KEY), after = structuredClone(shade);
  assert.deepEqual(session.execute(NOW, pitSettlement(sim, 0)), SETTLED);
  assert.deepEqual(shade, after);
  assert.equal(map.get(KEY), stored);
  assert.deepEqual(reload().session.execute(NOW, pitSettlement(sim, 0)), SETTLED);
  // Nor can the old order pay for the next wager.
  assert.ok(session.execute(NOW, pitWager(order(shade))).ok);
  assert.deepEqual(session.execute(NOW, pitSettlement(sim, 0)), SETTLED);
  assert.equal(shade.wager!.n, 1);
});

test('GIVEN an order gone stale WHEN it is committed THEN it is refused and nothing changes', () => {
  const cases: [(shade: Shade, asked: WagerOrder) => WagerOrder, RegExp][] = [
    [(shade, asked) => { shade.level++; return asked; }, /left the sand/],
    [(shade, asked) => { shade.pit = { ...pitRecord(shade), n: 1 }; return asked; }, /left the sand/],
    [(shade, asked) => { shade.purse = 50; return asked; }, /do not have/],
    [(shade, asked) => { shade.wager = { n: 0, around: 25, side: 0, stake: 1, payout: 2 }; return asked; }, /still being fought/]
  ];
  for (const [spoil, error] of cases) {
    const { shade, session } = open();
    const asked = spoil(shade, order(shade));
    const before = structuredClone(shade);
    const placed = session.execute(NOW, pitWager(asked));
    assert.ok(!placed.ok, String(error));
    assert.match(placed.error, error);
    assert.deepEqual(shade, before);
  }
});

test('GIVEN a full storage WHEN a stake and its payment are tried and retried THEN nothing succeeds unsaved', () => {
  const { disk, map, shade, session, load } = open();
  for (const action of [() => session.execute(NOW, pitWager(order(shade))), () => session.execute(NOW, pitSettlement(sim, 0))]) {
    const stored = map.get(KEY), before = structuredClone(shade);
    disk.blocked = true;
    assert.deepEqual(action(), { ok: false, error: SAVE_ERROR });
    assert.deepEqual(shade, before);
    assert.equal(map.get(KEY), stored);
    disk.blocked = false;
    assert.ok(action().ok);
  }
  assert.equal(pitRecord(load()).bouts, 1);
});

const fixture = (name: string) => readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8');

test('GIVEN the legacy fixture with an open stake WHEN loaded and paid THEN the returned stake is not paid again', () => {
  const kept = storage(new Map([[KEY, fixture('v1-legacy')]]));
  const shade = kept.saves.load()!;
  assert.equal(shade.wager, null);
  const { session } = open(shade, kept);
  const purse = shade.purse;
  assert.deepEqual(session.execute(NOW, pitSettlement(sim, 0)), SETTLED);
  assert.equal(shade.purse, purse);
});

test('GIVEN a wager saved without a candidate count WHEN paid after a reload THEN the first draw decides it once', () => {
  const shade = bettor();
  shade.wager = { n: 6, around: 25, side: 0, stake: 20, payout: 42 };
  const { session, load } = open(shade).reload();
  const paid = session.execute(NOW, pitSettlement(sim, 6));
  assert.ok(paid.ok, JSON.stringify(paid));
  assert.equal(paid.value.card.seed, pitCard(shade, 6, 25, 1).seed);
  assert.deepEqual(paid.value.card.slots, pitCard(shade, 6, 25, 1).slots);
  assert.equal(load().purse, 5000 + paid.value.returned);
  assert.deepEqual(session.execute(NOW, pitSettlement(sim, 6)), SETTLED);
});

interface Element {
  type: unknown;
  props: {
    children?: unknown; onClick?: () => unknown; className?: string; seed?: number;
    onEnd?: () => void; onClose?: () => void; verdict?: (end: { winner: number | null }) => string;
  };
}
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

/** Waits for the odds' trial bouts and whatever else is queued. */
const until = async (done: () => unknown) => {
  for (let i = 0; i < 500 && !done(); i++) await new Promise(resolve => setImmediate(resolve));
  assert.ok(done());
};

function mount(shade: Shade, session: Session) {
  Object.assign(screen, { cells: [], deps: [], pending: [] });
  const said: (string | null)[] = [];
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment,
    execute: action => session.execute(NOW, action)
  };
  const render = () => {
    screen.at = 0;
    screen.effects = 0;
    const tree = elements(Pit({ game, say: text => { said.push(text); }, onFreeBoutEnd: () => {} }));
    for (const effect of screen.pending.splice(0)) effect();
    return tree;
  };
  const wager = () => render().find(e => e.props.className === 'primary wide')!;
  const priced = async () => {
    render();
    await until(() => !(render().find(e => e.props.className === 'primary wide')!.props as { disabled?: boolean }).disabled);
    return wager().props.onClick!;
  };
  return { said, render, priced, watched: () => render().find(e => e.type === Watch) };
}

test('GIVEN the Pit screen WHEN Stake is pressed twice and the bout ends THEN one stake is paid and told', async () => {
  const { shade, session, load } = open();
  const view = mount(shade, session), press = await view.priced();
  press();
  press();
  assert.deepEqual(view.said, ['Your last wager is still being fought.']);
  const bout = view.watched()!.props;
  assert.equal(bout.seed, pitCard(shade, 0).seed);
  assert.match(bout.verdict!({ winner: null }), /A draw/);
  bout.onEnd!();
  await until(() => !load().wager);
  await until(() => /wins|come back/.test(view.watched()!.props.verdict!({ winner: null })));
  view.watched()!.props.onEnd!();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pitRecord(load()).bouts, 1);
  assert.equal(view.said.length, 1);
  view.watched()!.props.onClose!();
  assert.equal(view.watched(), undefined);
});

test('GIVEN a priced card WHEN a level-up draws a new pair THEN its own odds are shown and paid', async () => {
  const { shade, session } = open();
  const view = mount(shade, session);
  const shown = () => view.render().filter(e => (e.props as { pick?: unknown }).pick).map(e => (e.props as { odds?: number }).odds);
  await view.priced();
  const before = shown();
  assert.deepEqual(before, trialOdds(sim, pitCard(shade)));
  shade.level++;
  const fair = trialOdds(sim, pitCard(shade));
  assert.notDeepEqual(fair, before);
  view.render();
  await until(() => String(shown()) === String(fair));
  (await view.priced())();
  const { side, stake, payout } = shade.wager!;
  assert.equal(payout, payoutOf(stake, fair[side]));
});

test('GIVEN a full storage WHEN staking and then ending a bout THEN only the failure is said', async () => {
  const { disk, shade, session, load } = open();
  const view = mount(shade, session), press = await view.priced();
  disk.blocked = true;
  press();
  assert.deepEqual(view.said, [SAVE_ERROR]);
  assert.equal(view.watched(), undefined);
  disk.blocked = false;
  press();
  const bout = view.watched()!.props;
  disk.blocked = true;
  bout.onEnd!();
  await until(() => view.said.length === 2);
  assert.equal(view.said[1], SAVE_ERROR);
  assert.match(view.watched()!.props.verdict!({ winner: 0 }), / wins\.$/);
  assert.equal(shade.wager!.n, 0);
  assert.equal(load().wager!.n, 0);
  assert.equal(pitRecord(load()).bouts, 0);
});

test('GIVEN a wager left open by a reload WHEN the Pit opens THEN it is paid once and the result said', async () => {
  const first = open();
  assert.ok(first.session.execute(NOW, pitWager(order(first.shade))).ok);
  const { shade, session, load } = first.reload();
  const view = mount(shade, session);
  view.render();
  // A second pass over the same open wager, as a replaced save object would cause, stays silent.
  screen.deps = [];
  view.render();
  await until(() => view.said.length);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.said.length, 1);
  assert.match(view.said[0]!, /wins|draw/);
  assert.equal(pitRecord(load()).bouts, 1);
});
