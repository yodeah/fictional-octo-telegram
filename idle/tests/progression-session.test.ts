// Quest, trade and progression controls, rendered in Node over a real session and real saves.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession } from '../src/application/session.ts';
import { emptyVault } from '../src/application/gloam.ts';
import { bindEnchant, cancelOrder, cookCatch, forgeOrder, setGem, temper } from '../src/application/workshop.ts';
import { freeRebuild, studyBook } from '../src/application/training.ts';
import { makeBots } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { openDelve } from '../src/rules/delve.ts';
import { ENCHANT_QUEST } from '../src/rules/enchant.ts';
import { listings } from '../src/rules/exchange.ts';
import { itemName } from '../src/rules/gear.ts';
import { swornCandidates } from '../src/rules/ladder.ts';
import { pkState } from '../src/rules/pk.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import type { Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

// State per component, kept between renders the way React keeps it.
const screen = { cells: new Map<string, unknown>(), path: '', at: 0, effects: [] as (() => unknown)[], game: null as Game | null };
const confirmed = { answer: true };
Object.assign(globalThis, {
  progress: screen, progressSim: sim, addEventListener() {}, removeEventListener() {}, scrollTo() {},
  history: { state: null, replaceState() {}, pushState() {} }, location: { hash: '#grind' },
  document: { querySelector: () => null, visibilityState: 'visible', hidden: false },
  confirm: () => confirmed.answer
});
Object.assign(globalThis, { window: globalThis });
registerHooks({
  resolve(specifier, context, next) {
    const parent = context.parentURL ?? '';
    if (specifier === 'virtual:changelog') return { url: 'progress:changelog', shortCircuit: true };
    if (specifier === 'virtual:pwa-register') return { url: 'progress:pwa', shortCircuit: true };
    if (parent.includes('/src/')) {
      if (specifier === 'react') return { url: 'progress:react', shortCircuit: true };
      if (specifier === '../fight/arena.ts' || specifier === '../../fight/arena.ts') return { url: 'progress:loader', shortCircuit: true };
      if (parent.endsWith('/ui/Grind.tsx') && specifier === '../state/store.ts') return { url: 'progress:store', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'progress:changelog') return stand('export default []');
    if (url === 'progress:pwa') return stand('export const registerSW = () => () => {}');
    if (url === 'progress:loader') return stand('export const loadHades = async () => ({ Sim: globalThis.progressSim })');
    if (url === 'progress:store') return stand(`
      export const load = () => globalThis.progress.game.shade;
      export const useGame = () => globalThis.progress.game;
      export const storedSave = () => ({ state: 'none' });
      export const save = () => true;
      export const wipe = () => {};`);
    if (url !== 'progress:react') return next(url, context);
    return stand(`
      const screen = globalThis.progress;
      export const useState = start => {
        const key = screen.path + ':' + screen.at++;
        if (!screen.cells.has(key)) screen.cells.set(key, typeof start === 'function' ? start() : start);
        return [screen.cells.get(key), value => screen.cells.set(key, typeof value === 'function' ? value(screen.cells.get(key)) : value)];
      };
      export const useRef = current => ({ current });
      export const useEffect = run => { screen.effects.push(run); };
      export const useLayoutEffect = () => {};
      export const useCallback = run => run;
      export const useMemo = make => make();
      export const useReducer = (_, start) => [start, () => {}];
      export const memo = component => component;`);
  }
});
await import('../src/ui/App.tsx');
const { Grind } = await import('../src/ui/Grind.tsx');
const { Quests } = await import('../src/ui/Quests.tsx');
const { Slayer } = await import('../src/ui/Slayer.tsx');
const { Gloam } = await import('../src/ui/Gloam.tsx');
const { StoryChapter } = await import('../src/ui/Story.tsx');
const { Crossing } = await import('../src/ui/Crossing.tsx');
const { Workshop } = await import('../src/ui/Workshop.tsx');
const { ShadeSheet } = await import('../src/ui/ShadeSheet.tsx');
const { Pit } = await import('../src/ui/Pit.tsx');
const { Sutler } = await import('../src/ui/Pack.tsx');
const { ItemPage } = await import('../src/ui/ItemView.tsx');
const { Catacombs } = await import('../src/ui/catacombs/index.tsx');

const NOW = Date.UTC(2026, 11, 26, 12);
const DAY = 24 * 3600000;
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';

/** A level 90 shade with every trade open, ranked and stocked. */
function veteran(): Shade {
  const shade = sampleShade('Varro', 90, 'blade', 5);
  delete shade.apprenticeship;
  shade.lastSeen = NOW;
  shade.created = NOW - 10 * DAY;
  shade.hunt = null;
  shade.purse = 1e6;
  shade.miningXp = shade.smithingXp = shade.fishingXp = shade.cookingXp = 5000;
  shade.slayerXp = 50000;
  shade.pack = {};
  return shade;
}

function open(shade = veteran()) {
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
  const saves = createSaves(slots, () => NOW);
  assert.equal(saves.save(shade), true);
  const session = createSession(shade, { write: saves.save, engine: () => null, changed: () => {} });
  const said: string[] = [];
  const say = (message: string | null) => { if (message) said.push(message); };
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment,
    execute: action => session.execute(NOW, action)
  };
  Object.assign(screen, { cells: new Map(), effects: [], game });
  const load = () => saves.load()!;
  return { shade, game, say, said, disk, map, session, load };
}
type At = ReturnType<typeof open>;

interface Element { type: unknown; key?: unknown; props: Record<string, any> }
const opaque = new Set(['Watch', 'Glimpse', 'ItemLink', 'ItemArt', 'EnemyPortrait', 'FighterPortrait', 'ChampionPreview',
  'SignatureClip', 'RunView', 'RankEmblem', 'Icon']);
function expand(node: unknown, path: string): Element[] {
  if (Array.isArray(node)) return node.flatMap((child, i) => expand(child, `${path}.${(child as Element | null)?.key ?? i}`));
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  if (typeof element.type !== 'function' || opaque.has(element.type.name)) return [element, ...expand(element.props.children, path)];
  const inner = `${path}/${element.type.name}`;
  screen.path = inner;
  screen.at = 0;
  return [element, ...expand((element.type as (props: unknown) => unknown)(element.props), inner)];
}
function render(component: (props: any) => unknown, props: unknown): Element[] {
  screen.effects = [];
  return expand({ type: component, props }, '');
}
const text = (node: unknown): string => Array.isArray(node) ? node.map(text).join('')
  : node && typeof node === 'object' ? text((node as Element).props.children) : node === false || node == null ? '' : String(node);
function find(tree: Element[], match: (e: Element) => boolean): Element {
  const found = tree.find(match);
  assert.ok(found, 'no such control');
  return found;
}
const button = (tree: Element[], label: string | RegExp) => find(tree, e => e.type === 'button'
  && (typeof label === 'string' ? text(e) === label || e.props['aria-label'] === label
    : label.test(text(e)) || label.test(String(e.props['aria-label']))));
const click = (e: Element) => e.props.onClick();
const choose = (e: Element, value: string) => e.props.onChange({ target: { value } });
const settle = () => new Promise(resolve => setImmediate(resolve));

/**
 * The control's promise: a full storage says so and changes nothing, the retry is saved once and
 * survives a reload. `press` must render afresh each time.
 */
function committed(at: At, press: () => void, told: (string | RegExp)[]) {
  const before = structuredClone(at.shade), stored = structuredClone([...at.map]);
  at.disk.blocked = true;
  press();
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  assert.deepEqual(at.shade, before);
  assert.deepEqual([...at.map], stored);
  at.disk.blocked = false;
  press();
  assert.equal(at.said.length, told.length, at.said.join(' | '));
  told.forEach((expected, i) => typeof expected === 'string' ? assert.equal(at.said[i], expected) : assert.match(at.said[i]!, expected));
  at.said.splice(0);
  assert.notDeepEqual(at.shade, before);
  const loaded = at.load();
  assert.deepEqual([loaded.purse, loaded.pack, loaded.quests], [at.shade.purse, at.shade.pack, at.shade.quests]);
}

test('GIVEN a ready apprenticeship and errand WHEN each is turned in THEN it is paid once and only when saved', () => {
  const shade = veteran();
  shade.apprenticeship = true;
  shade.crossingChapter = 1;
  shade.pack = { 'scrap.1': 20 };
  shade.miningXp = 20;
  shade.level = 8;
  const at = open(shade);
  const tree = () => render(Quests, { game: at.game, say: at.say });
  const learn = button(tree(), 'Learn Smithing');
  committed(at, () => click(button(tree(), 'Learn Smithing')), ['Smithing unlocked.']);
  click(learn);
  assert.deepEqual(at.said.splice(0), ['This quest is not ready to turn in.']);
  const toll = () => button(expandRow(find(tree(), e => e.type === 'article' && e.key === 'toll')), /^Turn in/);
  const turn = toll();
  committed(at, () => click(toll()), ['The Unpaid Toll complete.']);
  const purse = at.shade.purse;
  click(turn);
  assert.deepEqual(at.said, ['There is nothing to turn in.']);
  assert.equal(at.load().purse, purse);
});

test('GIVEN the Gaoler WHEN a task is taken, hunted, skipped, given up and a ware bought THEN each is saved once', () => {
  const shade = veteran();
  shade.level = 20;
  shade.slayerPoints = 100;
  const at = open(shade);
  const tree = () => render(Slayer, { game: at.game, say: at.say });
  committed(at, () => click(button(tree(), 'Take a task')), []);
  committed(at, () => click(button(tree(), /^(Hunt it|Risk it)$/)), [/^Hunting /]);
  assert.equal(at.load().hunt, at.shade.task!.enemy);
  const skip = button(tree(), /^Skip/);
  committed(at, () => click(button(tree(), /^Skip/)), []);
  assert.equal(at.load().slayerPoints, 96);
  click(skip);
  assert.deepEqual(at.said.splice(0), ['You have no task.']);
  click(button(tree(), 'Take a task'));
  at.shade.streak = 3;
  committed(at, () => click(button(tree(), 'Give up')), []);
  assert.equal(at.load().streak, 0);
  committed(at, () => click(button(elements(tree(), 'essence'), 'Buy')), [/^Bought 3 × /]);
  assert.equal(at.load().slayerPoints, 86);
  committed(at, () => click(button(elements(tree(), 'charm.hood'), 'Buy')), [/^Bought (?!\d).+\.$/]);
});

/** The list row holding the item `key`. */
const elements = (tree: Element[], key: string) => expandRow(find(tree, e => e.type === 'li' && expandRow(e).some(child => child.props.itemKey === key)));
const expandRow = (row: Element): Element[] => {
  const walk = (node: unknown): Element[] => Array.isArray(node) ? node.flatMap(walk)
    : node && typeof node === 'object' ? [node as Element, ...walk((node as Element).props.children)] : [];
  return walk(row);
};

test('GIVEN a day away from the Gloam WHEN it opens THEN Energy is claimed once and only when saved', () => {
  const shade = veteran();
  pkState(shade, NOW).bonusDay = Math.floor(NOW / DAY) - 1;
  const at = open(shade);
  const enter = () => {
    render(Gloam, { game: at.game, say: at.say, go: () => {} });
    screen.effects[0]!();
  };
  committed(at, enter, [/^Daily Energy: \+\d+ for coming back/]);
  const energy = at.load().pk!.energy;
  enter();
  assert.deepEqual(at.said, []);
  assert.equal(at.load().pk!.energy, energy);
});

test('GIVEN gold and a candidate WHEN the Sworn is recruited and the Vault used THEN nothing shows before it is saved', () => {
  const shade = veteran();
  // The screen reads Energy off the shade, which fills it in.
  pkState(shade, NOW);
  const at = open(shade);
  const bots = makeBots(at.shade.seed, at.shade.created);
  const tree = () => render(Gloam, { game: at.game, say: at.say, go: () => {} });
  const first = swornCandidates(bots, Math.floor(NOW / 10000) * 10000, 1);
  assert.ok(first.length > 0);
  committed(at, () => click(button(tree(), 'Recruit')), []);
  assert.ok(at.load().sworn !== undefined);
  click(button(tree(), 'Change Sworn'));
  at.disk.blocked = true;
  click(button(tree(), 'Recruit'));
  assert.ok(tree().some(e => e.type === 'button' && text(e) === 'Cancel'), 'the picker stays open');
  at.disk.blocked = false;
  at.said.splice(0);
  committed(at, () => click(button(tree(), 'Bank purse')), ['Purse banked.']);
  assert.equal(at.load().purse, 0);
  committed(at, () => click(button(tree(), 'Withdraw all')), ['Vault emptied into your purse.']);
  assert.equal(at.load().vault, 0);
});

test('GIVEN the story of the forge WHEN its duel is challenged, won and claimed THEN each step is saved first', () => {
  const shade = veteran();
  shade.crossingChapter = 3;
  shade.story = { ember: { step: 0, count: 10, won: false } };
  const at = open(shade);
  const tree = () => render(StoryChapter, { game: at.game, say: at.say, zone: 'forge' });
  committed(at, () => click(button(tree(), /^Feed the brazier/)), [/^Ten souls to stoke it complete\./]);
  at.shade.story = { ember: { step: 2, count: 0, won: false } };
  const watch = () => tree().find(e => typeof e.type === 'function' && e.type.name === 'Watch');
  at.disk.blocked = true;
  click(button(tree(), /^Challenge/));
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  assert.equal(watch(), undefined);
  at.disk.blocked = false;
  click(button(tree(), /^Challenge/));
  assert.equal(at.load().story!.ember!.tries, 1);
  const duel = watch()!;
  duel.props.onDecided({ winner: 1 });
  assert.equal(at.load().story!.ember!.won, false);
  committed(at, () => duel.props.onDecided({ winner: 0 }), []);
  assert.equal(at.load().story!.ember!.won, true);
  committed(at, () => click(button(tree(), /^Light the brazier/)), [/^The Slag Marshal complete\./]);
  assert.equal(at.load().deepestLocation, 'garden');
});

test('GIVEN the last crossing WHEN the toll is fought and claimed THEN the duel and the claim are saved first', () => {
  const shade = veteran();
  shade.crossingChapter = 0;
  shade.kills = 3;
  const at = open(shade);
  const tree = () => render(Crossing, { game: at.game, say: at.say, workshop: () => {} });
  const claim = button(tree(), /^Claim reward/);
  committed(at, () => click(button(tree(), /^Claim reward/)), [/^.* complete\./]);
  const purse = at.shade.purse;
  click(claim);
  assert.deepEqual(at.said.splice(0), ['This quest is not ready to turn in.']);
  assert.equal(at.load().purse, purse);
  at.shade.crossingChapter = 2;
  const watch = () => tree().find(e => typeof e.type === 'function' && e.type.name === 'Watch');
  at.disk.blocked = true;
  click(button(tree(), 'Challenge the Tollkeeper'));
  assert.equal(watch(), undefined);
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  at.disk.blocked = false;
  click(button(tree(), 'Challenge the Tollkeeper'));
  const duel = watch()!;
  duel.props.onDecided({ winner: null });
  committed(at, () => duel.props.onDecided({ winner: 0 }), []);
  committed(at, () => click(button(tree(), /^Claim reward/)), [/The Molten Forge opens\.$/]);
  assert.equal(at.load().crossingChapter, 3);
});

test('GIVEN the first two crossing chapters WHEN each is claimed THEN the message names what opened', () => {
  const shade = veteran();
  shade.apprenticeship = true;
  shade.crossingChapter = 0;
  shade.kills = 3;
  shade.pack = { 'buckler@1': 1 };
  const at = open(shade);
  const tree = () => render(Crossing, { game: at.game, say: at.say, workshop: () => {} });
  committed(at, () => click(button(tree(), /^Claim reward/)), [/Mining unlocked\.$/]);
  committed(at, () => click(button(tree(), /^Deliver buckler/)), [/complete\.$/]);
  assert.equal(at.load().pack['buckler@1'], undefined);
});

const workshop = (at: At, station: string) => render(Workshop, { game: at.game, say: at.say, station });

test('GIVEN the mine and the river WHEN work starts and stops THEN it is saved', () => {
  const at = open();
  committed(at, () => click(button(workshop(at, 'mining'), /^Mine /)), []);
  assert.ok(at.load().mine);
  committed(at, () => click(button(workshop(at, 'mining'), 'Stop mining')), []);
  committed(at, () => click(button(workshop(at, 'fishing'), /^Fish /)), []);
  assert.ok(at.load().creel);
  committed(at, () => click(button(workshop(at, 'fishing'), 'Stop fishing')), []);
  assert.ok(!at.load().creel);
});

test('GIVEN a catch WHEN it is cooked and chosen as rations THEN the catch is used once', () => {
  const shade = veteran();
  shade.pack = { 'fish.1': 6 };
  const at = open(shade);
  committed(at, () => click(button(workshop(at, 'cooking'), 'Cook all')), [/^Cooked 6 fish\.$|^Cooked \d fish\. \d burned\.$|^The whole catch burned\.$/]);
  assert.equal(at.load().pack['fish.1'], undefined);
  at.shade.pack['food.1'] = 2;
  const pick = () => find(workshop(at, 'cooking'), e => e.type === 'select');
  committed(at, () => choose(pick(), '1'), []);
  assert.equal(at.load().rations, 1);
  committed(at, () => choose(pick(), ''), []);
  assert.equal(at.load().rations, null);
  const refused = at.session.execute(NOW, cookCatch(1));
  assert.deepEqual(refused, { ok: false, error: 'You have no raw fish of that kind.' });
});

/** The first dice from which `spoils` happens, tried on a copy. */
function unlucky(shade: Shade, spoils: (at: At) => boolean): number {
  for (let rng = 1; ; rng++) {
    if (spoils(open({ ...structuredClone(shade), rng }))) return rng;
  }
}

test('GIVEN one fish and dice that burn it WHEN it is cooked THEN the loss is told and saved', () => {
  const shade = veteran();
  shade.cookingXp = 0;
  shade.fishingXp = 0;
  shade.pack = { 'fish.1': 1 };
  shade.rng = unlucky(shade, at => {
    const cooked = at.session.execute(NOW, cookCatch(1));
    return cooked.ok && cooked.value.burned === 1;
  });
  const at = open(shade);
  committed(at, () => click(button(workshop(at, 'cooking'), 'Cook all')), ['The whole catch burned.']);
});

test('GIVEN six fish and dice that burn some WHEN they are cooked THEN both counts are told', () => {
  const shade = veteran();
  shade.cookingXp = 0;
  shade.fishingXp = 0;
  shade.pack = { 'fish.1': 6 };
  shade.rng = unlucky(shade, at => {
    const cooked = at.session.execute(NOW, cookCatch(1));
    return cooked.ok && cooked.value.burned > 0 && cooked.value.made > 0;
  });
  const at = open(shade);
  committed(at, () => click(button(workshop(at, 'cooking'), 'Cook all')), [/^Cooked \d fish\. \d burned\.$/]);
});

test('GIVEN a gamble past the Smithing rank WHEN the blade shatters THEN the loss is told and saved', () => {
  const shade = veteran();
  shade.smithingXp = 0;
  shade.equip.weapon = 'sword@1+1';
  shade.pack = { 'scrap.1': 10 };
  shade.rng = unlucky(shade, at => {
    const tried = at.session.execute(NOW, temper('sword@1+1', 'sword@1+2'));
    return tried.ok && !tried.value;
  });
  const at = open(shade);
  committed(at, () => click(button(workshop(at, 'smithing'), 'Risk reinforcement')), [/shattered on the anvil\.$/]);
  assert.equal(at.load().equip.weapon, null);
  at.shade.pack = { 'sword@1+1': 1, 'scrap.1': 10 };
  at.shade.rng = unlucky(at.shade, other => {
    const tried = other.session.execute(NOW, temper('sword@1+1', 'sword@1+2'));
    return tried.ok && !tried.value;
  });
  assert.deepEqual(at.session.execute(NOW, temper('sword@1+1', 'sword@1+2')), { ok: true, value: false });
});

test('GIVEN a secondary blade or no Vault WHEN they are asked for THEN the blade is kept and the Vault refuses', () => {
  const shade = veteran();
  shade.equip.reserve = 'axe@1';
  shade.pack = { 'scrap.1': 10 };
  const at = open(shade);
  assert.deepEqual(at.session.execute(NOW, temper('axe@1', 'axe@1+1')), { ok: true, value: true });
  assert.equal(at.load().equip.reserve, 'axe@1+1');
  assert.equal(at.session.execute(NOW, emptyVault).ok, false);
});

test('GIVEN the Sutler WHEN the stock shows THEN its checkbox is laid out like the ones in the Pack and on Hunt', () => {
  const at = open();
  const label = () => find(render(Sutler, { game: at.game, say: at.say }), e => e.type === 'label' && /Show all \d+ items/.test(text(e)));
  assert.equal(label().props.className, 'follow');
  assert.match(text(label()), /now showing/);
  find(expandRow(label()), e => e.type === 'input').props.onChange({ target: { checked: true } });
  assert.doesNotMatch(text(label()), /now showing/);
});

test('GIVEN a cold anvil WHEN orders are queued, swapped and cancelled THEN the scrap moves once', () => {
  const shade = veteran();
  shade.quests = ['second-anvil'];
  shade.pack = { 'scrap.1': 200 };
  const at = open(shade);
  const forge = () => workshop(at, 'smithing');
  const metal = () => find(forge(), e => e.type === 'select');
  choose(metal(), '1');
  committed(at, () => click(button(forge(), 'Start forging')), [/^Forging 1 × /]);
  click(button(forge(), 'One more'));
  committed(at, () => click(button(forge(), 'Add to queue')), [/^Queued 2 × /]);
  assert.equal(at.load().forge!.length, 2);
  committed(at, () => click(button(forge(), 'Swap orders')), ['Orders swapped.']);
  const scrap = at.shade.pack['scrap.1']!;
  committed(at, () => click(button(forge(), /^Cancel the order/)), ['Order cancelled. Scrap returned to your Pack.']);
  assert.equal(at.load().forge!.length, 1);
  assert.ok(at.load().pack['scrap.1']! > scrap);
  confirmed.answer = false;
  click(button(forge(), /^Cancel the order/));
  confirmed.answer = true;
  assert.equal(at.load().forge!.length, 1);
});

test('GIVEN two orders WHEN the first finishes while its cancel is being confirmed THEN the second is left alone', () => {
  const shade = veteran();
  shade.quests = ['second-anvil'];
  shade.pack = { 'scrap.1': 200 };
  const at = open(shade);
  assert.ok(at.session.execute(NOW, forgeOrder(1, 'sword', 1)).ok);
  assert.ok(at.session.execute(NOW + 1000, forgeOrder(1, 'mace', 2)).ok);
  const later = NOW + 30000;
  at.game.execute = action => at.session.execute(later, action);
  click(button(workshop(at, 'smithing'), /^Cancel the order for 1/));
  assert.deepEqual(at.said.splice(0), ['That order is no longer in the queue.']);
  assert.deepEqual(at.shade.forge!.map(o => o.type), ['mace']);
  const scrap = at.shade.pack['scrap.1'] ?? 0;
  assert.ok(at.game.execute(cancelOrder(at.shade.forge![0]!)).ok);
  assert.ok(at.shade.pack['scrap.1']! > scrap);
  assert.equal(at.shade.forge, undefined);
  assert.equal(at.game.execute(cancelOrder({ started: NOW, type: 'sword', tier: 1 })).ok, false);
});

test('GIVEN a worn blade WHEN it is reinforced THEN the metal is spent once and only when saved', () => {
  const shade = veteran();
  shade.equip.weapon = 'sword@1';
  shade.pack = { 'scrap.1': 10 };
  const at = open(shade);
  committed(at, () => click(button(workshop(at, 'smithing'), 'Reinforce weapon')), [`Reinforced ${itemName('sword@1+1')}.`]);
  assert.equal(at.load().equip.weapon, 'sword@1+1');
  assert.deepEqual(at.session.execute(NOW, temper('axe@1', 'axe@1+1')), { ok: false, error: 'That weapon is not in your Pack.' });
  at.shade.pack = { 'sword@1': 1, 'scrap.1': 10 };
  const packed = at.session.execute(NOW, temper('sword@1', 'sword@1+1'));
  assert.deepEqual(packed, { ok: true, value: true });
});

test('GIVEN mixed goods WHEN a masterwork is made, a gem set and a blade enchanted THEN each happens once', () => {
  const shade = veteran();
  shade.quests = [ENCHANT_QUEST];
  shade.stats.m = 99;
  shade.equip.weapon = 'sword@4!.';
  shade.equip.reserve = null;
  shade.pack = { 'scrap.4': 60, 'food.3': 8, 'gem.r': 1, essence: 20 };
  const at = open(shade);
  const forge = () => workshop(at, 'smithing');
  committed(at, () => click(button(find(forge(), e => e.type === 'ul' && e.props.className === 'trade-list masterworks') && expandRow(
    find(forge(), e => e.type === 'li' && expandRow(e).some(c => c.props.itemKey === 'foundry@4'))), 'Make')), [/^Made /]);
  assert.equal(at.load().pack['foundry@4'], 1);
  const set = () => click(button(expandRow(find(forge(), e => e.type === 'li' && text(e).startsWith('Ruby'))), 'Set'));
  committed(at, set, [/^Set a Ruby in /]);
  const socketed = at.shade.equip.weapon!;
  assert.notEqual(socketed, 'sword@4!.');
  assert.deepEqual(at.session.execute(NOW, setGem(socketed, 'r')), { ok: false, error: 'Every socket is already set.' });
  const bind = () => click(button(expandRow(find(workshop(at, 'enchanting'), e => e.type === 'li')), 'Enchant'));
  committed(at, bind, [/^Enchanted /]);
  const enchanted = at.shade.equip.weapon!;
  assert.notEqual(enchanted, socketed);
  const again = at.session.execute(NOW, bindEnchant(enchanted, enchanted.split('~')[1]!.split('!')[0] as never));
  assert.equal(again.ok, false);
});

const sheet = (at: At) => render(ShadeSheet, { game: at.game, say: at.say, onDelete: () => {} });

test('GIVEN unspent points WHEN they are trained and presets chosen THEN only saved points count', () => {
  const shade = veteran();
  shade.apprenticeship = true;
  shade.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 };
  shade.unspent = 30;
  shade.equip = { weapon: null, reserve: null, shield: null, head: null, armor: null, charm: null };
  const at = open(shade);
  committed(at, () => click(button(sheet(at), '+1')), []);
  committed(at, () => click(button(sheet(at), '+5')), []);
  assert.equal(at.load().unspent, 24);
  const preset = () => find(sheet(at), e => e.props.className === 'presets');
  committed(at, () => click(button(expandRow(preset()), 'Blade')), [/^Later points will be spent as Blade too\./]);
  assert.equal(at.load().unspent, 0);
  assert.equal(at.load().auto, 'blade');
  committed(at, () => choose(find(sheet(at), e => e.type === 'select'), ''), []);
  assert.equal(at.load().auto, null);
  at.shade.unspent = 5;
  click(button(expandRow(preset()), 'Blade'));
  assert.deepEqual(at.said, []);
});

test('GIVEN a free rebuild, books and gear WHEN each is used THEN it is saved and refusals change nothing', () => {
  const shade = veteran();
  shade.freeRebuild = true;
  shade.stats.m = 99;
  shade.book = 'ember';
  shade.equip.weapon = 'sword@1';
  const at = open(shade);
  const books = () => find(sheet(at), e => e.props.className === 'spellbook-picker');
  committed(at, () => click(expandRow(books()).filter(e => e.type === 'button')[1]!), []);
  committed(at, () => click(button(sheet(at), 'Take off')), []);
  assert.equal(at.load().equip.weapon, null);
  committed(at, () => click(button(sheet(at), 'Use free rebuild')), ['Training refunded. Your points are ready to spend.']);
  const stored = structuredClone(at.shade);
  assert.deepEqual(at.session.execute(NOW, freeRebuild), { ok: false, error: 'Your free rebuild has already been used.' });
  assert.deepEqual(at.session.execute(NOW, studyBook('frost')), { ok: false, error: 'Train Magic to unlock this book.' });
  assert.deepEqual(at.shade, stored);
});

test('GIVEN the Cinder Pit WHEN a pair is skipped or watched free THEN the bout moves on only once saved', () => {
  const at = open();
  const tree = () => render(Pit, { game: at.game, say: at.say, onFreeBoutEnd: () => {} });
  committed(at, () => click(button(tree(), 'Next pair →')), []);
  assert.equal(at.load().pit!.n, 1);
  const watch = () => tree().find(e => typeof e.type === 'function' && e.type.name === 'Watch');
  at.disk.blocked = true;
  click(button(tree(), /Watch without a stake/));
  assert.equal(watch(), undefined);
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  at.disk.blocked = false;
  click(button(tree(), /Watch without a stake/));
  assert.ok(watch());
  assert.equal(at.load().pit!.n, 2);
});

test('GIVEN a rich shade WHEN gems, the Lantern, an item and a Lethe are bought THEN each is paid once', () => {
  const shade = veteran();
  const at = open(shade);
  const tree = () => render(Sutler, { game: at.game, say: at.say });
  const offer = listings(at.shade, NOW).find(l => l.left > 0)!;
  committed(at, () => click(button(elements(tree(), `gem.${offer.gem}`), /^Buy/)), [/^Bought a \w+ gem\.$/]);
  assert.equal(at.load().pack[`gem.${offer.gem}`], 1);
  const lantern = () => click(button(expandRow(find(tree(), e => e.type === 'div' && text(e).startsWith("Ferryman's Lantern"))), /^Buy/));
  const stale = button(expandRow(find(tree(), e => e.type === 'div' && text(e).startsWith("Ferryman's Lantern"))), /^Buy/);
  committed(at, lantern, [/^The Ferryman hands over his Lantern\./]);
  const purse = at.shade.purse;
  click(stale);
  assert.deepEqual(at.said.splice(0), ['You already carry the Lantern.']);
  assert.equal(at.load().purse, purse);
  const page = (itemKey: string) => render(ItemPage, { itemKey, source: 'sutler', game: at.game, say: at.say });
  committed(at, () => click(button(page('sword@1'), /^Buy/)), [/^Bought .*Equip it from your Pack\.$/]);
  assert.equal(at.load().pack['sword@1'], 1);
  committed(at, () => click(button(page('lethe'), /^Drink/)), ['Your mind is clear. Spend your points on the Shade tab.']);
});

test('GIVEN the Catacombs WHEN a run is begun, walked out of, put away and scrap collected THEN each is saved', () => {
  const shade = veteran();
  shade.catacombs = { cleared: [], best: [0, 0, 0], runs: 0, waiting: { 1: 100 } };
  pkState(shade, NOW);
  const at = open(shade);
  const tree = () => render(Catacombs, { game: at.game, say: at.say });
  committed(at, () => click(button(tree(), /^Collect /)), []);
  committed(at, () => click(button(tree(), /^Descend · /)), []);
  assert.ok(openDelve(at.load()));
  const run = () => find(tree(), e => typeof e.type === 'function' && e.type.name === 'RunView');
  const walked = { ...at.shade.delve!, phase: 'over' as const, end: 'left' as const };
  committed(at, () => run().props.onRun(walked), []);
  assert.equal(at.load().delve!.phase, 'over');
  run().props.onExit();
  assert.equal(at.load().delve, null);
});

test('GIVEN the open game WHEN it renders and a find is equipped THEN what was seen and worn are saved', async () => {
  const shade = veteran();
  shade.equip.weapon = null;
  shade.seen = { items: {} };
  shade.pack = { 'sword@1': 1 };
  const at = open(shade);
  Object.assign(screen, { game: at.game });
  const playing = () => {
    const outer = (Grind as (props: unknown) => Element)({ start: 'pack' });
    screen.path = 'playing';
    screen.at = 0;
    screen.effects = [];
    return expandRow((outer.type as (props: unknown) => Element)(outer.props));
  };
  const tree = playing();
  const before = structuredClone(at.shade);
  at.disk.blocked = true;
  for (const effect of screen.effects) effect();
  await settle();
  assert.deepEqual(at.shade, before);
  at.disk.blocked = false;
  for (const effect of screen.effects) effect();
  assert.notDeepEqual(at.load().seen, { items: {} });
  const moments = find(tree, e => typeof e.type === 'function' && e.type.name === 'Moments');
  const toast = () => playing().find(e => e.props.className === 'toast');
  at.disk.blocked = true;
  moments.props.onEquip('sword@1');
  assert.equal(at.load().equip.weapon, null);
  assert.equal(at.shade.equip.weapon, null);
  assert.equal(text(toast()), SAVE_ERROR);
  at.disk.blocked = false;
  moments.props.onEquip('sword@1');
  assert.equal(at.load().equip.weapon, 'sword@1');
  assert.match(text(toast()), /^Equipped /);
});
