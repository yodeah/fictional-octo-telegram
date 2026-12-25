// A Gloam attack committed over a real session, real saves and the real sim, and the screen's button.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { gloamAttack, type AttackOrder } from '../src/application/gloam.ts';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession, type Session } from '../src/application/session.ts';
import { runBout, type SimApi } from '../src/rules/arena/index.ts';
import { botAt, makeBots, type Bot } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { ladderRankOf } from '../src/rules/ladder.ts';
import { ENERGY_MAX, gloamTargets, pkState } from '../src/rules/pk.ts';
import type { Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

// The screen's state, kept between renders so what a click leaves behind can be read back.
const screen = { cells: [] as unknown[], at: 0 };
Object.assign(globalThis, { gloamScreen: screen, addEventListener() {}, history: { state: null }, gloamSim: sim });
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/ui/Gloam.tsx')) {
      if (specifier === 'react') return { url: 'gloam:react', shortCircuit: true };
      if (specifier === '../fight/arena.ts') return { url: 'gloam:loader', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'gloam:loader') return stand('export const loadHades = async () => ({ Sim: globalThis.gloamSim })');
    if (url !== 'gloam:react') return next(url, context);
    return stand(`
      const screen = globalThis.gloamScreen;
      export const useState = start => {
        const i = screen.at++;
        if (!(i in screen.cells)) screen.cells[i] = typeof start === 'function' ? start() : start;
        return [screen.cells[i], value => { screen.cells[i] = typeof value === 'function' ? value(screen.cells[i]) : value; }];
      };
      export const useEffect = () => {};
      export const useMemo = make => make();`);
  }
});
const { Gloam } = await import('../src/ui/Gloam.tsx');
const { Watch } = await import('../src/ui/Watch.tsx');

const KEY = 'ash-and-obol.shade.v1';
const DAY = 24 * 3600000;
const NOW = Date.UTC(2026, 10, 28, 12);
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';

function fighter(): Shade {
  const shade = sampleShade('Varro', 60, 'blade', 7);
  shade.created = NOW - 200 * DAY;
  shade.lastSeen = NOW;
  shade.purse = 5000;
  return shade;
}

function open(shade = fighter(), now = NOW) {
  const disk = { blocked: false };
  const map = new Map<string, string>();
  const slots: Slots = {
    read: key => map.get(key) ?? null,
    write: (key, text) => {
      if (disk.blocked) throw Error('Storage full');
      map.set(key, text);
    },
    remove: key => { map.delete(key); }
  };
  const saves = createSaves(slots, () => now);
  assert.equal(saves.save(shade), true);
  const session = createSession(shade, { clock: () => now, write: saves.save, engine: () => null, changed: () => {} });
  const load = () => createSaves(slots, () => now).load()!;
  return { disk, map, shade, session, load };
}

const bots = (shade: Shade) => makeBots(shade.seed, shade.created);
function rival(shade: Shade): Bot {
  return gloamTargets(bots(shade), NOW, combatLevel(shade.stats), {})[0]!.v.bot;
}
const order = (shade: Shade, more: Partial<AttackOrder> = {}): AttackOrder =>
  ({ bots: bots(shade), bot: rival(shade), mode: '1v1', n: shade.pk?.n ?? 0, ...more });

test('GIVEN a shade ready to hunt WHEN an attack is committed THEN the saved result and the replay agree', () => {
  const { shade, session, load } = open();
  const purse = shade.purse, bot = rival(shade);
  const settled = session.execute(NOW, gloamAttack(sim, order(shade)));
  assert.ok(settled.ok, JSON.stringify(settled));
  const { slots, seed, map, result, foe } = settled.value;
  assert.equal(foe, bot.name);
  assert.equal(map, botAt(bot, NOW)!.hunting.zone);
  assert.equal(seed, result.seed);
  const winner = runBout(sim, slots, seed, map);
  assert.deepEqual([result.won, result.draw], [winner === 0, winner === null]);
  const saved = load();
  assert.equal(saved.purse, purse + result.gold);
  assert.equal(saved.pk!.n, 1);
  assert.equal(saved.pk!.energy, ENERGY_MAX - 1);
});

test('GIVEN a full storage WHEN an attack is ordered and then retried THEN nothing succeeds until it is saved once', () => {
  const { disk, map, shade, session, load } = open();
  const stored = map.get(KEY), before = structuredClone(shade), asked = order(shade);
  disk.blocked = true;
  assert.deepEqual(session.execute(NOW, gloamAttack(sim, asked)), { ok: false, error: SAVE_ERROR });
  assert.deepEqual(shade, before);
  assert.equal(map.get(KEY), stored);
  disk.blocked = false;
  const settled = session.execute(NOW, gloamAttack(sim, asked));
  assert.ok(settled.ok);
  assert.equal(load().pk!.n, 1);
});

test('GIVEN a settled attack WHEN the same order is committed again THEN it is refused and pays once', () => {
  const { map, shade, session } = open();
  const asked = order(shade);
  assert.ok(session.execute(NOW, gloamAttack(sim, asked)).ok);
  const stored = map.get(KEY), after = structuredClone(shade);
  assert.deepEqual(session.execute(NOW, gloamAttack(sim, asked)), { ok: false, error: 'That attack is already settled.' });
  assert.deepEqual(shade, after);
  assert.equal(map.get(KEY), stored);
});

test('GIVEN eligibility gone stale since the order WHEN it is committed THEN it is refused and nothing changes', () => {
  const cases: [(shade: Shade, asked: AttackOrder) => AttackOrder, RegExp][] = [
    [(shade, asked) => { const pk = pkState(shade, NOW); pk.energy = 0; pk.energyAt = NOW; return asked; }, /^Out of energy/],
    [(shade, asked) => { shade.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 }; return asked; }, /^You can hunt shades from CL/],
    [(_, asked) => ({ ...asked, bot: { ...asked.bot, joined: NOW - 3600000 } }), /is still protected/],
    [(_, asked) => ({ ...asked, bot: { ...asked.bot, joined: NOW + DAY } }), /not in the world yet/],
    [(_, asked) => ({ ...asked, mode: '2v2' }), /^Recruit a Sworn first/],
    [(shade, asked) => { shade.sworn = asked.bot.id; return { ...asked, mode: '2v2' }; }, /is your Sworn/]
  ];
  for (const [spoil, error] of cases) {
    const { shade, session } = open();
    const asked = spoil(shade, order(shade));
    const before = structuredClone(shade);
    const settled = session.execute(NOW, gloamAttack(sim, asked));
    assert.ok(!settled.ok, String(error));
    assert.match(settled.error, error);
    assert.deepEqual(shade, before);
  }
});

test('GIVEN a ladder holder and a Sworn WHEN the pair wins THEN the rank is claimed with the settlement', () => {
  const shade = fighter(), world = bots(shade);
  const bot = world.find(b => ladderRankOf(world, NOW, b.id) === 1)!;
  shade.sworn = world.find(b => b !== bot && botAt(b, NOW))!.id;
  // A bout the left side has already won: the fight itself is not what is under test.
  const won: SimApi = { createBattle: () => ({ winner: 0, time: 0, events: [] }), step: () => {} };
  const { session, load } = open(shade);
  const settled = session.execute(NOW, gloamAttack(won, { bots: world, bot, mode: '2v2', n: 0 }));
  assert.ok(settled.ok, JSON.stringify(settled));
  assert.equal(settled.value.slots.length, 4);
  assert.ok(settled.value.result.won);
  assert.equal(load().ladder2v2, 1);
  assert.equal(load().ladder1v1, undefined);
});

test('GIVEN eligibility lost while the bout runs WHEN the attack is settled THEN the refusal is returned with no result', () => {
  const { shade } = open();
  const draft = structuredClone(shade);
  // Settlement checks again: an engine that empties the draft's energy stands in for anything that changed.
  const drains: SimApi = { createBattle: () => { pkState(draft, NOW).energy = 0; pkState(draft, NOW).energyAt = NOW; return { winner: 0, time: 0, events: [] }; }, step: () => {} };
  const settled = gloamAttack(drains, order(shade))(draft, NOW);
  assert.ok(!settled.ok);
  assert.match(settled.error, /^Out of energy/);
  assert.equal(draft.pk?.n ?? 0, 0);
});

interface Element { type: unknown; props: { children?: unknown; onClick?: () => unknown; 'data-tutor'?: string; seed?: number; title?: string; verdict?: () => string } }
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

function mount(shade: Shade, session: Session) {
  screen.cells = [];
  const said: (string | null)[] = [];
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment, act: session.act,
    execute: action => session.execute(NOW, action)
  };
  const render = () => { screen.at = 0; return elements(Gloam({ game, say: text => { said.push(text); }, go: () => {} })); };
  const attack = () => render().find(e => e.props['data-tutor'] === 'attack')!.props.onClick!;
  return { said, attack, watched: () => render().find(e => e.type === Watch), settle: () => new Promise(resolve => setImmediate(resolve)) };
}

test('GIVEN the Gloam screen WHEN Attack is pressed twice on one render THEN one attack is paid and its bout is shown', async () => {
  const { shade, session, load } = open();
  const view = mount(shade, session), press = view.attack();
  press();
  press();
  await view.settle();
  assert.deepEqual(view.said, ['That attack is already settled.']);
  assert.equal(load().pk!.n, 1);
  const bout = view.watched()!.props;
  assert.match(bout.title!, /^Varro vs /);
  assert.equal(typeof bout.seed, 'number');
  assert.match(bout.verdict!(), /You beat|standstill|drove you off/);
});

test('GIVEN a full storage WHEN Attack is pressed on the Gloam screen THEN the failure is said and no bout is shown', async () => {
  const { disk, shade, session } = open();
  const view = mount(shade, session), press = view.attack();
  // Drawing the screen fills in the Gloam record, so the comparison starts after it.
  const before = structuredClone(shade);
  disk.blocked = true;
  press();
  await view.settle();
  assert.deepEqual(view.said, [SAVE_ERROR]);
  assert.equal(view.watched(), undefined);
  assert.deepEqual(shade, before);
});
