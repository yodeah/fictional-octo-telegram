// The Hunt and Pack buttons, rendered in Node over a real session and real saves.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession } from '../src/application/session.ts';
import { sampleShade } from '../src/rules/build.ts';
import { enemies, type Enemy } from '../src/rules/enemies.ts';
import { DEADLY, shadeHunt, startHunt } from '../src/rules/farm.ts';
import { item, itemName } from '../src/rules/gear.ts';
import { slotsUsed, PACK_SLOTS, type Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';
import type { ToastAction } from '../src/ui/sales.ts';

// State kept between renders the way React keeps it, and the drag replaced by its drop callback.
type Drop = (move: { from: 'pack' | 'equipped'; key: string; slot: string }, to: string) => void;
const screen = { cells: [] as unknown[], at: 0, drop: null as Drop | null };
Object.assign(globalThis, { huntScreen: screen, addEventListener() {}, history: { state: null }, document: { querySelector: () => null }, confirm: () => true });
registerHooks({
  resolve(specifier, context, next) {
    if (/\/ui\/(Hunt|NextSteps|Descent|Pack|ItemView)\.tsx$/.test(context.parentURL ?? '')) {
      if (specifier === 'react') return { url: 'hunt:react', shortCircuit: true };
      if (specifier === './PackDrag.ts') return { url: 'hunt:drag', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'hunt:drag') return stand('export const usePackDrag = drop => { globalThis.huntScreen.drop = drop; return { active: null, start() {} }; };');
    if (url !== 'hunt:react') return next(url, context);
    return stand(`
      const screen = globalThis.huntScreen;
      export const useState = start => {
        const i = screen.at++, cells = screen.cells;
        if (!(i in cells)) cells[i] = typeof start === 'function' ? start() : start;
        return [cells[i], value => { cells[i] = value; }];
      };
      export const useRef = current => ({ current });
      export const useEffect = () => {};
      export const useLayoutEffect = () => {};
      export const useCallback = run => run;
      export const useMemo = make => make();`);
  }
});
const { Hunt } = await import('../src/ui/Hunt.tsx');
const { NextSteps } = await import('../src/ui/NextSteps.tsx');
const { Descent } = await import('../src/ui/Descent.tsx');
const { Pack } = await import('../src/ui/Pack.tsx');
const { ItemPage } = await import('../src/ui/ItemView.tsx');

const KEY = 'ash-and-obol.shade.v1';
const NOW = Date.UTC(2026, 11, 26, 12);
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';

/** A level 20 shade that wears a sword, carries a bow and two spare swords, with nothing hunted. */
function gladiator(): Shade {
  const shade = sampleShade('Varro', 20, 'blade', 5);
  shade.lastSeen = NOW;
  shade.created = NOW - 1000;
  shade.hunt = null;
  shade.equip = { weapon: 'sword@1', reserve: null, shield: null, head: null, armor: null, charm: null };
  shade.pack = { 'sword@1': 2, 'bow@1': 1, 'scrap.1': 3 };
  return shade;
}

function open(shade = gladiator()) {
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
  const clock = { now: NOW };
  const saves = createSaves(slots, () => clock.now);
  assert.equal(saves.save(shade), true);
  const session = createSession(shade, { clock: () => clock.now, write: saves.save, engine: () => null, changed: () => {} });
  const said: (string | null)[] = [];
  let undo: ToastAction | undefined;
  const say = (message: string | null, action?: ToastAction) => { if (message) said.push(message); if (action) undo = action; };
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment, act: session.act,
    execute: action => session.execute(clock.now, action)
  };
  Object.assign(screen, { cells: [], drop: null });
  const load = () => saves.load()!;
  return { shade, game, say, said, disk, map, clock, load, undo: () => undo!.run() };
}

interface Element { type: unknown; props: Record<string, unknown> & { children?: unknown } }
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}
const text = (node: unknown): string => Array.isArray(node) ? node.map(text).join('')
  : node && typeof node === 'object' ? text((node as Element).props.children) : node === false || node == null ? '' : String(node);
function render<P>(component: (props: P) => unknown, props: P): Element[] {
  screen.at = 0;
  return elements(component(props));
}
function find(tree: Element[], match: (e: Element) => boolean): Element {
  const found = tree.find(match);
  assert.ok(found, 'no such control');
  return found;
}
const button = (tree: Element[], label: string | RegExp) => find(tree, e => e.type === 'button'
  && (typeof label === 'string' ? text(e) === label || e.props['aria-label'] === label : label.test(text(e))));
const click = (e: Element) => (e.props.onClick as () => void)();
const tick = (e: Element, checked: boolean) => (e.props.onChange as (event: unknown) => void)({ target: { checked } });
const boxes = (tree: Element[]) => tree.filter(e => e.type === 'input' && e.props.type === 'checkbox');

const hunted = (shade: Shade, risky: boolean) => enemies.find(e => e.zone === 'temple' && !e.slayer && shadeHunt(shade, e).risky === risky)!;
const huntScreen = (at: ReturnType<typeof open>) => render(Hunt, { game: at.game, say: at.say, go: () => {} });
/** The Hunt button in an enemy's row. */
const row = (at: ReturnType<typeof open>, enemy: Enemy) =>
  find(elements(find(huntScreen(at), e => e.type === 'li' && text(e).includes(enemy.name))), e => e.props.className?.toString().startsWith('enemy-go') === true);
function running(at: ReturnType<typeof open>) {
  const current = find(huntScreen(at), e => typeof e.type === 'function' && e.type.name === 'Current');
  return render(current.type as (props: unknown) => unknown, current.props);
}

test('GIVEN a full storage WHEN a hunt is picked and retried THEN only the saved hunt starts and survives a reload', () => {
  const at = open();
  const enemy = hunted(at.shade, false);
  at.disk.blocked = true;
  click(row(at, enemy));
  assert.deepEqual(at.said, [SAVE_ERROR]);
  assert.equal(at.shade.hunt, null);
  assert.equal(at.load().hunt, null);
  at.disk.blocked = false;
  click(row(at, enemy));
  assert.deepEqual(at.said, [SAVE_ERROR]);
  assert.equal(at.shade.hunt, enemy.id);
  assert.equal(at.load().hunt, enemy.id);
});

/** A shade with nothing trained or worn, for whom some of the temple is dangerous. */
function novice(): Shade {
  const shade = gladiator();
  shade.level = 1;
  shade.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 };
  shade.equip.weapon = 'sword@1';
  return shade;
}

test('GIVEN risky and deadly enemies WHEN each hunt is picked and stopped THEN the odds are told and the run is banked', () => {
  const at = open(novice());
  for (const [word, deadly] of [['A risky', false], ['A deadly', true]] as const) {
    const enemy = enemies.find(e => {
      const info = shadeHunt(at.shade, e);
      return e.zone === 'temple' && !e.slayer && info.risky && info.fall >= DEADLY === deadly;
    })!;
    click(row(at, enemy));
    assert.match(at.said.splice(0).join(), new RegExp(`^${word} hunt: \\d+% to fall each kill\\.`));
    assert.ok(at.load().run);
    click(button(running(at), 'Stop and keep it'));
    assert.deepEqual([at.load().hunt, at.load().run], [null, null]);
  }
});

test('GIVEN a shade on the shore WHEN a hunt is asked for THEN it is refused and nothing starts', () => {
  const shade = gladiator();
  shade.shore = NOW + 60000;
  const at = open(shade);
  click(row(at, enemies[0]!));
  assert.deepEqual(at.said, ['You are still washed up on the shore.']);
  assert.equal(at.shade.hunt, null);
});

test('GIVEN an hour away on a hunt WHEN Stop meets a full storage THEN the kills stay and the hunt runs on until saved', () => {
  const shade = gladiator();
  assert.equal(startHunt(shade, hunted(shade, false), NOW), null);
  const at = open(shade);
  const enemy = at.shade.hunt;
  at.clock.now = NOW + 3600000;
  at.disk.blocked = true;
  const stop = button(running(at), 'Stop');
  click(stop);
  const kills = at.shade.kills;
  assert.ok(kills > 0);
  assert.equal(at.shade.hunt, enemy);
  assert.equal(at.load().kills, 0);
  at.disk.blocked = false;
  click(stop);
  assert.deepEqual([at.load().hunt, at.load().kills, at.shade.kills], [null, kills, kills]);
});

test('GIVEN the follow box WHEN it is ticked with storage full then free THEN only the saved choice holds', () => {
  const at = open();
  at.disk.blocked = true;
  tick(boxes(huntScreen(at))[0]!, true);
  assert.equal(at.shade.follow, undefined);
  at.disk.blocked = false;
  tick(boxes(huntScreen(at))[0]!, true);
  assert.equal(at.load().follow, true);
});

test('GIVEN a better hunt and a waiting weapon WHEN the next steps are pressed THEN each is committed to the save', () => {
  const shade = gladiator();
  shade.equip.weapon = 'sword@1';
  shade.pack = { 'sword@2': 1 };
  shade.hunt = enemies[0]!.id;
  const at = open(shade);
  const steps = () => render(NextSteps, { game: at.game, say: at.say, go: () => {} });
  click(button(steps(), 'Equip'));
  assert.equal(at.load().equip.weapon, 'sword@2');
  const better = button(steps(), 'Hunt');
  click(better);
  assert.notEqual(at.load().hunt, enemies[0]!.id);
  assert.deepEqual(at.said, []);
});

test('GIVEN a next step in another location WHEN Travel is pressed THEN the arrival is saved', () => {
  const at = open(sampleShade('Far', 45, 'blade', 5));
  at.shade.location = 'temple';
  at.shade.deepestLocation = 'forge';
  click(button(render(NextSteps, { game: at.game, say: at.say, go: () => {} }), 'Travel'));
  assert.notEqual(at.load().location, 'temple');
  assert.deepEqual(at.said, []);
});

test('GIVEN an open road WHEN Travel is pressed with storage full then free THEN the move happens once saved', () => {
  const shade = sampleShade('Far', 45, 'blade', 5);
  shade.lastSeen = NOW;
  shade.location = 'temple';
  shade.deepestLocation = 'forge';
  const at = open(shade);
  const travel = () => click(find(render(Descent, { game: at.game, say: at.say }), e => e.props.className === 'travel-go'));
  at.disk.blocked = true;
  travel();
  assert.deepEqual(at.said, [SAVE_ERROR]);
  assert.equal(at.load().location, 'temple');
  at.disk.blocked = false;
  travel();
  assert.notEqual(at.load().location, 'temple');
  assert.deepEqual(at.said, [SAVE_ERROR]);
});

const packScreen = (at: ReturnType<typeof open>) => render(Pack, { game: at.game, say: at.say });
const itemRow = (at: ReturnType<typeof open>, key: string) => elements(find(packScreen(at),
  e => e.type === 'li' && elements(e).some(child => child.props.itemKey === key && child.props.source === 'pack' && !!child.props.detail)));

test('GIVEN a packed bow WHEN it is made secondary, swapped and removed THEN every step is saved', () => {
  const at = open();
  click(button(itemRow(at, 'bow@1'), 'As secondary'));
  assert.equal(at.load().equip.reserve, 'bow@1');
  click(button(packScreen(at), 'Swap main and secondary weapons'));
  assert.deepEqual([at.load().equip.weapon, at.load().equip.reserve], ['bow@1', 'sword@1']);
  click(button(packScreen(at), 'Remove weapon'));
  assert.equal(at.load().equip.weapon, null);
  click(button(itemRow(at, 'sword@1'), 'Equip'));
  assert.equal(at.load().equip.weapon, 'sword@1');
  assert.deepEqual(at.said, []);
});

test('GIVEN a full Pack WHEN gear is removed THEN it stays worn and the Pack says why', () => {
  const shade = gladiator();
  shade.equip.weapon = 'sword@2';
  const spare = ['fish', 'food', 'scrap', 'ore', 'bar', 'sword', 'dagger', 'axe', 'mace', 'spear', 'buckler']
    .flatMap(kind => [1, 2, 3, 4, 5, 6].map(tier => item(`${kind}.${tier}`) ? `${kind}.${tier}` : `${kind}@${tier}`))
    .filter(key => item(key) && !shade.pack[key] && key !== 'sword@2');
  for (const key of spare) if (slotsUsed(shade.pack) < PACK_SLOTS) shade.pack[key] = 1;
  assert.equal(slotsUsed(shade.pack), PACK_SLOTS);
  const at = open(shade);
  click(button(packScreen(at), 'Remove weapon'));
  assert.deepEqual(at.said, ['Your pack is full.']);
  assert.equal(at.load().equip.weapon, 'sword@2');
});

test('GIVEN an item tried on WHEN Wear it meets a full storage and is retried THEN it is worn once saved', () => {
  const at = open();
  click(button(itemRow(at, 'bow@1'), 'Try on'));
  const wear = () => click(button(packScreen(at), 'Wear it'));
  const trial = screen.cells.slice();
  at.disk.blocked = true;
  wear();
  assert.deepEqual(at.said, [SAVE_ERROR]);
  assert.equal(at.load().equip.weapon, 'sword@1');
  screen.cells = trial;
  at.disk.blocked = false;
  wear();
  assert.equal(at.load().equip.weapon, 'bow@1');
  assert.equal(at.load().pack['bow@1'], undefined);
});

test('GIVEN a drag WHEN it drops on a slot or back on the Pack THEN the gear moves once', () => {
  const at = open();
  const drop = () => { packScreen(at); return screen.drop!; };
  drop()({ from: 'pack', key: 'bow@1', slot: 'weapon' }, 'reserve');
  assert.equal(at.load().equip.reserve, 'bow@1');
  drop()({ from: 'pack', key: 'bow@1', slot: 'weapon' }, 'weapon');
  assert.deepEqual(at.said, ['You do not have that.']);
  const off = { from: 'equipped', key: 'sword@1', slot: 'weapon' } as const;
  drop()(off, 'pack');
  assert.equal(at.load().equip.weapon, null);
  const stored = structuredClone(at.shade.pack);
  drop()(off, 'pack');
  assert.deepEqual(at.shade.pack, stored);
});

test('GIVEN spare swords WHEN Salvage is pressed with storage full then free THEN scrap is made once', () => {
  const at = open();
  const salvage = () => click(button(packScreen(at), /^Salvage \d/));
  at.disk.blocked = true;
  salvage();
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  assert.equal(at.load().pack['sword@1'], 2);
  at.disk.blocked = false;
  salvage();
  assert.deepEqual(at.said, ['Salvaged 1 spare into scrap.']);
  assert.deepEqual([at.load().pack['sword@1'], at.load().pack['scrap.1']], [1, 4]);
});

test('GIVEN the two Pack boxes WHEN they are ticked THEN the choices are saved and an upgrade is told', () => {
  const shade = gladiator();
  shade.pack = { 'sword@2': 1 };
  shade.hunt = enemies[0]!.id;
  const at = open(shade);
  tick(boxes(packScreen(at))[0]!, true);
  assert.equal(at.load().salvage, true);
  tick(boxes(packScreen(at))[1]!, true);
  assert.equal(at.load().equip.weapon, 'sword@2');
  assert.deepEqual(at.said.splice(0), [`Put on ${itemName('sword@2')}.`]);
  tick(boxes(packScreen(at))[1]!, false);
  assert.equal(at.load().autoEquip, false);
  assert.deepEqual(at.said, []);
});

test('GIVEN a sale WHEN it meets a full storage and is retried THEN the obols are paid once and survive a reload', () => {
  const at = open();
  const sell = () => click(button(itemRow(at, 'sword@1'), /^Sell ·/));
  const purse = at.shade.purse;
  at.disk.blocked = true;
  sell();
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  assert.deepEqual([at.load().pack['sword@1'], at.load().purse], [2, purse]);
  at.disk.blocked = false;
  sell();
  assert.match(at.said[0]!, /^Sold .* obols$/);
  assert.equal(at.load().pack['sword@1'], 1);
  assert.ok(at.load().purse > purse);
});

test('GIVEN a sale WHEN Undo is tapped with storage full then twice more THEN it is taken back once', () => {
  const at = open();
  const purse = at.shade.purse;
  click(button(itemRow(at, 'sword@1'), /^Sell ·/));
  at.said.splice(0);
  at.disk.blocked = true;
  at.undo();
  assert.deepEqual(at.said.splice(0), [SAVE_ERROR]);
  assert.equal(at.load().pack['sword@1'], 1);
  at.disk.blocked = false;
  at.undo();
  at.undo();
  assert.deepEqual(at.said, ['Sale undone.']);
  assert.deepEqual([at.load().pack['sword@1'], at.load().purse], [2, purse]);
});

test('GIVEN a locked stack WHEN it is put up for sale THEN nothing is sold and the refusal is told', () => {
  const at = open();
  const sell = button(itemRow(at, 'sword@1'), /^Sell ·/);
  at.shade.locked = ['sword@1'];
  click(sell);
  assert.deepEqual(at.said, ['Nothing was sold.']);
  assert.equal(at.shade.pack['sword@1'], 2);
});

test('GIVEN an item page WHEN it is equipped, made secondary and locked THEN each choice is saved', () => {
  const at = open();
  const page = (key: string) => render(ItemPage, { itemKey: key, source: 'pack', game: at.game, say: at.say });
  click(button(page('bow@1'), 'As secondary'));
  assert.equal(at.load().equip.reserve, 'bow@1');
  click(button(page('sword@1'), 'Lock'));
  assert.deepEqual(at.load().locked, ['sword@1']);
  at.shade.equip.reserve = null;
  at.shade.pack['bow@1'] = 1;
  click(button(page('bow@1'), 'Equip'));
  assert.equal(at.load().equip.weapon, 'bow@1');
  assert.deepEqual(at.said, []);
});

test('GIVEN a running hunt WHEN its enemy is inspected and a kill watched THEN nothing is written', () => {
  const shade = gladiator();
  assert.equal(startHunt(shade, hunted(shade, false), NOW), null);
  const at = open(shade);
  const stored = at.map.get(KEY);
  const tree = running(at);
  (find(tree, e => e.props.className === 'enemy-title').props.onClick as () => void)();
  click(button(tree, 'Watch a kill'));
  const list = huntScreen(at);
  click(find(list, e => e.props.className === 'enemy-face'));
  assert.equal(at.map.get(KEY), stored);
});

test('GIVEN a locked item and a sutler page WHEN each page is used THEN the lock lifts and nothing else is bought', () => {
  const shade = gladiator();
  shade.locked = ['sword@1'];
  shade.purse = 1e6;
  const at = open(shade);
  const page = (itemKey: string, source: 'pack' | 'sutler') => render(ItemPage, { itemKey, source, game: at.game, say: at.say });
  click(button(page('sword@1', 'pack'), 'Unlock'));
  assert.deepEqual(at.load().locked, []);
  click(button(page('sword@1', 'sutler'), /^Buy/));
  assert.equal(at.load().pack['sword@1'], 3);
  click(button(page('lethe', 'sutler'), /^Drink/));
  assert.ok(at.load().unspent > shade.level);
});

test('GIVEN two spares WHEN they are salvaged THEN the message counts both', () => {
  const shade = gladiator();
  shade.pack = { 'sword@1': 3 };
  const at = open(shade);
  click(button(packScreen(at), /^Salvage \d/));
  assert.deepEqual(at.said, ['Salvaged 2 spares into scrap.']);
});

test('GIVEN shades at different stages WHEN the next steps render THEN none of them writes', () => {
  const empty = gladiator();
  empty.equip.weapon = null;
  empty.pack = {};
  const armed = gladiator();
  armed.pack = { 'sword@1': 1 };
  armed.equip.weapon = null;
  const fresh = gladiator();
  fresh.level = 1;
  fresh.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 };
  fresh.equip.weapon = null;
  fresh.pack = {};
  for (const shade of [empty, armed, fresh]) {
    const at = open(shade);
    const stored = at.map.get(KEY);
    render(NextSteps, { game: at.game, say: at.say, go: () => {} });
    assert.equal(at.map.get(KEY), stored);
  }
});
