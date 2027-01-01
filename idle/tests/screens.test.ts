// The screens that reach a catalog entry, a list item or a fighter by position, rendered in Node
// with their controls pressed, so each lookup runs against real shades, rules and the real sim.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { sampleShade } from '../src/rules/build.ts';
import { doorsFor, startRun } from '../src/rules/catacombs.ts';
import { enemies } from '../src/rules/enemies.ts';
import { signatureFoe, signatureSlots } from '../src/rules/signatureDemo.ts';
import { emptyReport } from '../src/rules/farm.ts';
import { enchant, ENCHANT_QUEST } from '../src/rules/enchant.ts';
import { socketGem } from '../src/rules/exchange.ts';
import { buy, restock } from '../src/rules/shop.ts';
import { setRations } from '../src/rules/supplies.ts';
import { gloamTargets } from '../src/rules/pk.ts';
import { makeBots } from '../src/rules/bots.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { note, type Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

// State and refs per component, kept between renders the way React keeps them.
const screen = { cells: new Map<string, unknown>(), path: '', at: 0, effects: [] as (() => unknown)[], layouts: [] as (() => unknown)[], game: null as Game | null,
  bout: null as any, warmed: [] as unknown[] };
Object.assign(globalThis, {
  screenState: screen, screenSim: sim, addEventListener() {}, removeEventListener() {}, scrollTo() {}, dispatchEvent() {},
  HashChangeEvent: class {}, history: { state: null, replaceState() {}, pushState() {} }, location: { hash: '#grind', search: '' },
  matchMedia: () => ({ matches: false }), requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  document: { querySelector: () => null, querySelectorAll: () => [], hidden: false, documentElement: { classList: { add() {}, remove() {} } },
    body: { classList: { add() {}, remove() {} } } }
});
Object.assign(globalThis, { window: globalThis });
registerHooks({
  resolve(specifier, context, next) {
    const parent = context.parentURL ?? '';
    if (specifier === 'virtual:changelog') return { url: 'screens:changelog', shortCircuit: true };
    if (specifier === 'virtual:pwa-register') return { url: 'screens:pwa', shortCircuit: true };
    if (parent.includes('/src/')) {
      if (specifier === 'react') return { url: 'screens:react', shortCircuit: true };
      if (specifier.endsWith('/fight/arena.ts')) return { url: 'screens:loader', shortCircuit: true };
      if (specifier.endsWith('/fight/FightView.tsx')) return { url: 'screens:bout', shortCircuit: true };
      if (parent.endsWith('/ui/Grind.tsx') && specifier === '../state/store.ts') return { url: 'screens:store', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'screens:changelog') return stand('export default []');
    if (url === 'screens:pwa') return stand('export const registerSW = () => () => {}');
    if (url === 'screens:loader') return stand(`export const loadHades = async () => ({ Sim: globalThis.screenSim,
      Sprites: { warm: list => { globalThis.screenState.warmed.push(list); return () => false; } } })`);
    if (url === 'screens:bout') return stand(`
      export const useBout = (host, options) => { globalThis.screenState.bout = options; };
      export function FightView() { return null; }
      export const claimArena = () => () => {};
      export const showArena = () => {};
      export const loadHades = async () => ({ Sim: globalThis.screenSim,
        Sprites: { warm: list => { globalThis.screenState.warmed.push(list); return () => false; } } });`);
    if (url === 'screens:store') return stand(`
      export const load = () => globalThis.screenState.game?.shade ?? null;
      export const useGame = () => globalThis.screenState.game;
      export const storedSave = () => ({ state: 'none' });
      export const save = () => true;
      export const wipe = () => {};`);
    if (url !== 'screens:react') return next(url, context);
    return stand(`
      const screen = globalThis.screenState;
      const cell = start => {
        const key = screen.path + ':' + screen.at++;
        if (!screen.cells.has(key)) screen.cells.set(key, typeof start === 'function' ? start() : start);
        return key;
      };
      export const useState = start => {
        const key = cell(start);
        return [screen.cells.get(key), value => screen.cells.set(key, typeof value === 'function' ? value(screen.cells.get(key)) : value)];
      };
      export const useRef = current => { const key = cell(() => ({ current })); return screen.cells.get(key); };
      export const useEffect = run => { screen.effects.push(run); };
      export const useLayoutEffect = run => { screen.layouts.push(run); };
      export const useCallback = run => run;
      export const useMemo = make => make();
      export const useReducer = (_, start) => [start, () => {}];
      export const memo = component => component;`);
  }
});

const { Board } = await import('../src/ui/Board.tsx');
const { Forge } = await import('../src/ui/Forge.tsx');
const { Gloam } = await import('../src/ui/Gloam.tsx');
const { Grind } = await import('../src/ui/Grind.tsx');
const { RationPicker } = await import('../src/ui/Hearth.tsx');
const { Hunt } = await import('../src/ui/Hunt.tsx');
const { HuntScene } = await import('../src/ui/HuntScene.tsx');
const { ItemLink } = await import('../src/ui/ItemView.tsx');
const { Moments } = await import('../src/ui/Moments.tsx');
const { NavDrawer } = await import('../src/ui/NavDrawer.tsx');
const { Pack } = await import('../src/ui/Pack.tsx');
const { Pit } = await import('../src/ui/Pit.tsx');
const { TutorialBar } = await import('../src/ui/Tutorial.tsx');
const { Watch } = await import('../src/ui/Watch.tsx');
const { CatacombFight } = await import('../src/ui/catacombs/CatacombFight.tsx');
const { Practice } = await import('../src/ui/catacombs/Practice.tsx');

const NOW = Date.UTC(2026, 11, 26, 12);

interface Element { type: unknown; key?: unknown; props: Record<string, any> }
const opaque = new Set(['Watch', 'Glimpse', 'ItemArt', 'EnemyPortrait', 'FighterPortrait', 'ChampionPreview', 'SignatureClip',
  'RunView', 'RankEmblem', 'Icon', 'HuntScene']);
function expand(node: unknown, path: string, skip: Set<string>): Element[] {
  if (Array.isArray(node)) return node.flatMap((child, i) => expand(child, `${path}.${(child as Element | null)?.key ?? i}`, skip));
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  if (typeof element.type !== 'function' || skip.has(element.type.name)) return [element, ...expand(element.props.children, path, skip)];
  const inner = `${path}/${element.type.name}`;
  screen.path = inner;
  screen.at = 0;
  return [element, ...expand((element.type as (props: unknown) => unknown)(element.props), inner, skip)];
}
function render(component: (props: any) => unknown, props: unknown, skip = opaque): Element[] {
  screen.effects = [];
  screen.layouts = [];
  return expand({ type: component, props }, '', skip);
}
const text = (node: unknown): string => Array.isArray(node) ? node.map(text).join('')
  : node && typeof node === 'object' ? text((node as Element).props.children) : node === false || node == null ? '' : String(node);
function find(tree: Element[], match: (e: Element) => boolean): Element {
  const found = tree.find(match);
  assert.ok(found, 'no such control');
  return found;
}
const button = (tree: Element[], label: RegExp) => find(tree, e => e.type === 'button'
  && (label.test(text(e)) || label.test(String(e.props['aria-label']))));
const settle = () => new Promise(resolve => setImmediate(resolve));
const runEffects = () => screen.effects.splice(0).forEach(effect => effect());
const reset = () => Object.assign(screen, { cells: new Map(), effects: [], game: null, bout: null, warmed: [] });

function veteran(level = 30): Shade {
  const shade = sampleShade('Varro', level, 'blade', 5);
  delete shade.apprenticeship;
  shade.lastSeen = NOW;
  shade.created = NOW - 10 * 24 * 3600000;
  shade.hunt = null;
  shade.pack = {};
  return shade;
}
function game(shade = veteran(), more: Partial<Game> = {}): Game {
  return { shade, now: NOW, ready: true, away: null, moments: [], dismissAway() {}, takeMoment() {},
    execute: () => ({ ok: false, error: 'not under test' }), ...more };
}
const say = () => {};

test('GIVEN goods the shade does not hold WHEN each is used THEN it is refused and nothing changes', () => {
  const shade = veteran(90);
  shade.quests = [ENCHANT_QUEST];
  shade.stats.m = 90;
  shade.purse = 1e6;
  restock(shade, NOW);
  shade.shop.stock['sword@1'] = 0;
  const before = structuredClone(shade);
  assert.equal(enchant(shade, 'sword@3', 'ember', NOW), 'That weapon is not in your Pack.');
  assert.equal(socketGem(shade, 'sword@3!...', 'r', NOW), 'That weapon is not in your Pack.');
  assert.equal(buy(shade, 'sword@1', NOW), 'Sold out until the reset.');
  assert.equal(setRations(shade, 1), 'You have none of that cooked.');
  assert.deepEqual(shade, before);
});

test('GIVEN the highscores WHEN a ranked shade is inspected THEN its profile opens with its name', () => {
  reset();
  const at = game();
  const tree = () => render(Board, { game: at }, new Set([...opaque, 'ShadeProfile']));
  const row = find(tree(), e => typeof e.type === 'function' && e.type.name === 'Row' && !e.props.entry.you);
  row.props.inspect();
  const profile = find(tree(), e => typeof e.type === 'function' && e.type.name === 'ShadeProfile');
  assert.equal(profile.props.fighter.name, row.props.entry.name);
});

test('GIVEN a pattern the next metal lacks WHEN the forge switches metal THEN it falls back to a known one', () => {
  reset();
  const shade = veteran();
  shade.crossingChapter = 1;
  shade.smithingXp = 100000;
  const at = game(shade);
  const tree = () => render(Forge, { game: at, say });
  const selects = tree().filter(e => e.type === 'select');
  selects[1]!.props.onChange({ target: { value: 'no-such-pattern' } });
  const shown = tree();
  assert.ok(shown.filter(e => e.type === 'select')[1]!.props.value);
  assert.ok(shown.some(e => /A patch for the hull/.test(text(e))));
});

test('GIVEN rivals in the Gloam WHEN their odds are fought out THEN every open rival is ranked by them', async () => {
  reset();
  const shade = veteran(20);
  shade.crossingChapter = 3;
  const at = game(shade);
  const tree = () => render(Gloam, { game: at, say, go() {} });
  tree();
  runEffects();
  const targets = gloamTargets(makeBots(shade.seed, shade.created), NOW, 20, {});
  assert.ok(targets.length);
  const shown = () => tree().map(text).join(' ');
  for (let i = 0; i < 20000 && !/won \d+ of/.test(shown()); i++) await settle();
  for (let i = 0; i < 20000 && /Sizing them up/.test(shown()); i++) await settle();
  assert.match(shown(), /won \d+ of \d+ trial bouts/);
  assert.doesNotMatch(shown(), /Sizing them up/);
  // Asked again, the fought rivals come from the cache.
  runEffects();
  await settle();
  assert.match(shown(), /won \d+ of \d+ trial bouts/);
});

test('GIVEN a new soul WHEN a shade is named, toured and reports a rare find THEN each screen follows', () => {
  reset();
  let tree = render(Grind, {});
  const form = find(tree, e => e.type === 'form');
  let prevented = false;
  form.props.onSubmit({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented);
  reset();
  const shade = veteran();
  const report = { ...emptyReport(30), seconds: 3600, kills: 1, drops: { 'relic.sparrow': 1, 'sword@3!...': 2 }, raids: [], purseBefore: 0 };
  screen.game = game(shade, { away: report });
  const skip = new Set([...opaque, 'Hunt', 'Moments', 'TutorialBar']);
  const shown = () => render(Grind, {}, skip);
  tree = shown();
  const find1 = tree.find(e => /1 kept/.test(String(e.props.detail)))!;
  let dismissed = 0;
  screen.game.dismissAway = () => { dismissed++; };
  find1.props.onClick({ metaKey: false, ctrlKey: false, shiftKey: false, altKey: false });
  assert.equal(dismissed, 1);
  const drawer = () => find(shown(), e => typeof e.type === 'function' && e.type.name === 'NavDrawer');
  drawer().props.onTour();
  assert.ok(drawer().props.flash);
});

test('GIVEN a chosen meal that has run out WHEN the meal picker shows THEN it lists it with none left', () => {
  reset();
  const shade = veteran();
  shade.rations = 1;
  const tree = render(RationPicker, { game: game(shade), say });
  assert.match(tree.filter(e => e.type === 'option').map(text).join(' '), /none left/);
});

test('GIVEN a hunted enemy WHEN its profile is opened THEN it names the enemy’s weapon', () => {
  reset();
  const shade = veteran();
  shade.hunt = enemies[0]!.id;
  const at = game(shade);
  const skip = new Set([...opaque, 'HuntScene']);
  const tree = () => render(Hunt, { game: at, say, go() {} }, skip);
  const opener = find(tree(), e => e.type === 'button' && e.props.className === 'enemy-title');
  opener.props.onClick({ currentTarget: {} });
  assert.match(tree().map(text).join(' '), /Level 1 · /);
  reset();
  const slayer = enemies.find(e => e.slayer)!;
  shade.hunt = slayer.id;
  button(tree(), new RegExp(slayer.name)).props.onClick({ currentTarget: {} });
  assert.match(tree().map(text).join(' '), new RegExp(`Slayer ${slayer.slayer}`));
});

test('GIVEN a watched kill WHEN the hunt behind it ends in a fall THEN the bout stays open until it is closed', () => {
  reset();
  const shade = veteran();
  shade.hunt = enemies[0]!.id;
  const at = game(shade);
  const tree = () => render(Hunt, { game: at, say, go() {} });
  const bout = () => tree().find(e => typeof e.type === 'function' && e.type.name === 'Watch');
  assert.equal(bout(), undefined);
  button(tree(), /^Watch a kill$/).props.onClick();
  const title = bout()!.props.title;
  shade.hunt = null;
  shade.shore = NOW + 60000;
  assert.equal(bout()!.props.title, title);
  bout()!.props.onClose();
  assert.equal(bout(), undefined);
});

test('GIVEN a journal with forged and worn gear WHEN it shows THEN only the best find is highlighted', () => {
  reset();
  const shade = veteran();
  shade.log = [];
  note(shade, NOW, 'drop', 'Found Bronze sword.', 'sword@1');
  note(shade, NOW, 'info', 'Finished 1 × Lantern-gold plate at the anvil.', 'plate@8');
  note(shade, NOW, 'info', 'Put on Lantern-gold plate.', 'plate@8');
  const rows = () => render(Hunt, { game: game(shade), say, go() {} }).filter(e => e.type === 'li' && /^(drop|info)/.test(e.props.className));
  assert.deepEqual(rows().map(e => /loot-highlight/.test(e.props.className)), [false, false, true]);
  assert.match(text(rows()[1]), /Finished 1 × Lantern-gold plate at the anvil\./);
  shade.log.pop();
  assert.ok(rows().every(e => !/loot-highlight/.test(e.props.className)));
});

test('GIVEN an item link and a menu WHEN they render THEN the link and the current tab are labelled', () => {
  reset();
  const link = render(ItemLink, { source: 'pack', itemKey: 'sword@1' });
  assert.ok(link.some(e => e.type === 'a'));
  const tabs = [{ id: 'hunt', label: 'Hunt', icon: 'skull', hint: '' }];
  const drawer = render(NavDrawer, { tabs, tab: 'gone', marks: {}, purse: 5, name: 'Varro', onTab() {} });
  assert.match(drawer.map(text).join(' '), /Hunt/);
});

test('GIVEN a waiting moment WHEN the screen is clear THEN it is taken once', () => {
  reset();
  const taken: unknown[] = [];
  const moment = { kind: 'level', from: 1, to: 2, points: 1, opened: [] };
  const show = () => render(Moments, { waiting: [moment], take: (m: unknown) => taken.push(m), shade: veteran(),
    onShade() {}, onItem() {}, onEquip() {} });
  show();
  runEffects();
  show();
  runEffects();
  assert.deepEqual(taken, [moment]);
});

test('GIVEN a Pack with a weapon WHEN its filters show THEN each kind is named', () => {
  reset();
  const shade = veteran();
  shade.pack = { 'sword@1': 1 };
  const tree = render(Pack, { game: game(shade), say });
  assert.ok(tree.some(e => e.type === 'button' && text(e) === 'Weapon'));
});

test('GIVEN the Pit card WHEN a side is picked THEN that side is pressed', () => {
  reset();
  const at = game(veteran(25));
  const tree = () => render(Pit, { game: at, say, onFreeBoutEnd() {} });
  button(tree(), /CL \d+/).props.onClick();
  assert.equal(button(tree(), /CL \d+/).props['aria-pressed'], true);
});

test('GIVEN the fishing lesson WHEN raw fish is in the Pack THEN it points to cooking, and the gear lesson finds its weapon', () => {
  reset();
  const shade = veteran();
  shade.crossingChapter = 3;
  shade.quests = ['learn-fishing', 'learn-cooking'];
  shade.fishingXp = 0;
  shade.pack = { 'fish.1': 2, 'sword@1': 1 };
  const bar = (index: number) => {
    reset();
    return render(TutorialBar, { index, shade, now: NOW, tab: index === 5 ? 'workshop' : index === 2 ? 'pack' : 'hunt', station: 'cooking', watchedFreePit: false, onTab() {}, go() {} })
      .map(text).join(' ');
  };
  const steps = Array.from({ length: 8 }, (_, i) => bar(i)).join(' ');
  assert.match(steps, /Cook all/);
  shade.pack = { 'sword@1': 1 };
  shade.equip.weapon = null;
  assert.match(bar(2), /Tap Equip on your new weapon/);
  assert.doesNotMatch(bar(5), /Cook all/);
  assert.match(bar(0), /Hunt/);
  shade.pack = {};
  shade.apprenticeship = true;
  shade.kills = 0;
  assert.match(bar(2), /kill drops a/);
});

test('GIVEN a watched bout WHEN it ends THEN the speed and the winner are shown', () => {
  reset();
  const card = [{ team: 0, name: 'Ada', entry: {} }, { team: 1, name: 'Bo', entry: {} }];
  const show = () => render(Watch, { title: 'Bout', slots: card, map: 'temple', onClose() {} }, new Set(['Versus', 'FightView', 'ItemArt', 'Icon']));
  find(show(), e => typeof e.props.begin === 'function').props.begin();
  const view = find(show(), e => typeof e.type === 'function' && e.type.name === 'FightView');
  assert.equal(view.props.speed, 1);
  assert.equal(typeof view.props.seed, 'number');
  view.props.onEnd({ winner: 1, time: 3, fighters: [] });
  assert.match(show().map(text).join(' '), /Bo wins in 3 s\./);
  view.props.onEnd({ winner: null, time: 3, fighters: [] });
  assert.match(show().map(text).join(' '), /A draw\./);
  reset();
  const judged = () => render(Watch, { title: 'Bout', slots: card, map: 'temple', onClose() {}, verdict: () => 'The toll is paid.' },
    new Set(['Versus', 'FightView', 'ItemArt', 'Icon']));
  find(judged(), e => typeof e.props.begin === 'function').props.begin();
  find(judged(), e => typeof e.type === 'function' && e.type.name === 'FightView').props.onEnd({ winner: 0, time: 3, fighters: [] });
  assert.match(judged().map(text).join(' '), /The toll is paid\./);
});

test('GIVEN a practice pick WHEN Descend is pressed THEN a run opens for that champion', () => {
  reset();
  Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} } });
  const tree = () => render(Practice, {});
  button(tree(), /^Descend$/).props.onClick();
  const run = find(tree(), e => typeof e.type === 'function' && e.type.name === 'RunView');
  assert.equal(run.props.run.phase, 'doors');
});

test('GIVEN a weapon nobody drops WHEN its signature clip is staged THEN a foe near its metal stands opposite', () => {
  const slots = signatureSlots('sword@3');
  assert.equal(slots.length, 2);
  assert.equal(slots[1]!.name, signatureFoe('sword@3'));
});

test('GIVEN a room with doors WHEN the champion picks one THEN they walk to it and enter', async () => {
  reset();
  const champion = { name: 'Varro', entry: sampleShadeEntry() };
  const run = startRun(1, 30, champion.entry.stats.hp, 3);
  const doors = doorsFor(run);
  let entered = -1;
  const show = () => render(CatacombFight, { run, champion, news: '', onDone() {}, onEnter: (i: number) => { entered = i; }, onLeave() {} });
  let tree = show();
  runEffects();
  await settle();
  const button = { style: {} };
  const buttons = tree.filter(e => e.type === 'button' && /door-button/.test(e.props.className));
  assert.equal(buttons.length, doors.length + 1);
  buttons.forEach(b => b.props.ref(button));
  const hero = { x: 0, y: 2, vx: 0, vy: 0, gait: 0, stride: 0, facing: 0, hp: 40, maxHP: 80, team: 0, dead: false };
  const duel = { fighters: [hero], time: 0, projectiles: [], warnings: [] };
  const renderer = {
    places: (n: number) => ({ doors: Array.from({ length: n }, (_, i) => ({ x: i * 3 - 3, y: -3 })), stair: { x: 0, y: 3 } }),
    screen: (x: number, y: number) => ({ x: x * 10, y: y * 10 }),
    route: (from: object, to: object) => [from, from, to]
  };
  screen.bout.onFrame(duel);
  screen.bout.still(duel, .1, renderer);
  screen.bout.still(duel, 1, renderer);
  screen.bout.still(duel, 1, renderer);
  tree = show();
  const door = () => show().filter(e => e.type === 'button' && /door-button/.test(e.props.className))[0]!;
  assert.match(door().props['aria-label'], /Door 1 of \d/);
  door().props.onClick();
  door().props.onClick();
  for (let i = 0; i < 100 && entered < 0; i++) screen.bout.still(duel, .2, renderer);
  assert.equal(entered, 0);
});

test('GIVEN an elite door and a stair WHEN each is read and the stair is taken THEN the champion leaves', async () => {
  reset();
  const champion = { name: 'Varro', entry: sampleShadeEntry() };
  let run = startRun(1, 30, champion.entry.stats.hp, 1);
  for (let seed = 2; !doorsFor(run).some(d => d.elite); seed++) run = { ...startRun(1, 30, champion.entry.stats.hp, seed), room: 2 };
  let left = 0;
  const show = () => render(CatacombFight, { run, champion, news: '', onDone() {}, onEnter() {}, onLeave: () => { left++; } });
  show();
  runEffects();
  await settle();
  const buttons = () => show().filter(e => e.type === 'button' && /door-button/.test(e.props.className));
  assert.match(buttons().map(b => b.props['aria-label']).join(' '), /Elite: /);
  const hero = { x: 0, y: 2, vx: 0, vy: 0, gait: 0, stride: 0, facing: 0, hp: 40, maxHP: 80, team: 0, dead: false };
  const duel = { fighters: [hero], time: 0, projectiles: [], warnings: [] };
  const renderer = {
    places: (n: number) => ({ doors: Array.from({ length: n }, (_, i) => ({ x: i * 3 - 3, y: -3 })), stair: { x: 0, y: 3 } }),
    screen: (x: number, y: number) => ({ x: x * 10, y: y * 10 }),
    route: (from: object, to: object) => [from, from, to]
  };
  screen.bout.still(duel, 1, renderer);
  screen.bout.still(duel, 0, renderer);
  screen.bout.still(duel, 5, renderer);
  const stair = () => buttons().at(-1)!;
  stair().props.onClick();
  stair().props.onClick();
  for (let i = 0; i < 100 && !left; i++) screen.bout.still(duel, .2, renderer);
  assert.equal(left, 1);
});

function sampleShadeEntry() {
  const shade = veteran();
  return { kit: 'murmillo', weapon: 'sword', reserve: 'sword', shield: 'none', armor: 'leather',
    stats: { hp: 200, mana: 0, ar: shade.level, dr: 10, d: 10, armor: 1, shield: 0,
      power: { melee: 1, ranged: 1, magic: 1 }, stance: { melee: 1, ranged: 1, magic: 1 } } };
}

test('GIVEN a live hunt WHEN it is opened full screen and closed again THEN the fight stays the same one in the same dialog', () => {
  reset();
  const shade = veteran(5), enemy = enemies[0]!;
  Object.assign(shade, { kills: 9, huntStartKills: 9, carry: 1 });
  const dialog = {
    open: true, modal: false, removeAttribute() { this.open = false; }, setAttribute() { this.open = true; },
    showModal() { assert.equal(this.open, false, 'one that lies open cannot be raised'); Object.assign(this, { open: true, modal: true }); }, close() { Object.assign(this, { open: false, modal: false }); }
  };
  const draw = (): Element[] => {
    const tree = render(HuntScene, { shade, enemy, ttk: 5, cycle: 12, hurt: .2, swapped: false }, new Set([...opaque, 'HuntView'].filter(name => name !== 'HuntScene')));
    const node = tree.find(e => e.type === 'dialog');
    if (node) node.props.ref.current = dialog;
    for (const run of screen.layouts) run();
    return tree;
  };
  const fight = (tree: Element[]) => find(tree, e => typeof e.type === 'function' && e.type.name === 'HuntView');
  Object.assign(shade, { huntStartKills: 0 });
  // Out of sight after a few kills: there is no dialog to open.
  assert.ok(button(draw(), /^Show live hunt$/));
  Object.assign(shade, { huntStartKills: 9 });
  let tree = draw();
  assert.deepEqual([fight(tree).key, find(tree, e => e.type === 'dialog').props.className, dialog.open, dialog.modal], ['fight', 'hunt-inline', true, false]);
  button(tree, /^Full screen$/).props.onClick();
  tree = draw();
  assert.deepEqual([fight(tree).key, find(tree, e => e.type === 'dialog').props.className, dialog.modal], ['fight', 'hunt-expanded', true]);
  assert.match(tree.map(text).join(' '), /Drowned Temple · Fighting/);
  // A close that was for the card's own dialog is no reason to leave the full screen.
  find(tree, e => e.type === 'dialog').props.onClose();
  assert.equal(find(draw(), e => e.type === 'dialog').props.className, 'hunt-expanded');
  shade.carry = 6;
  assert.match(draw().map(text).join(' '), /Enemy defeated/);
  button(draw(), /^Close full screen$/).props.onClick();
  find(tree, e => e.type === 'dialog').props.onClose();
  tree = draw();
  assert.deepEqual([find(tree, e => e.type === 'dialog').props.className, dialog.open, dialog.modal], ['hunt-inline', true, false]);

  shade.kills += 5;
  button(draw(), /^Show live hunt$/).props.onClick();
  tree = draw();
  assert.ok(fight(tree));
  button(tree, /^Hide$/).props.onClick();
  assert.equal(draw().some(e => e.type === 'dialog'), false);
});
