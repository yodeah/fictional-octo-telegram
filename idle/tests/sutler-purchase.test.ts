// The Sutler's Buy button, rendered in Node over a real session and real saves.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSaves, type Slots } from '../src/application/saves.ts';
import { createSession, type Session } from '../src/application/session.ts';
import { purchase } from '../src/application/sutler.ts';
import { enemies } from '../src/rules/enemies.ts';
import { value } from '../src/rules/gear.ts';
import { LOST_BONUS_NOTE } from '../src/rules/gearGain.ts';
import { restock } from '../src/rules/shop.ts';
import { newShade, type Shade } from '../src/rules/shade.ts';
import type { Game } from '../src/state/store.ts';
import type { Say } from '../src/ui/sales.ts';

const { Sutler } = await import('../src/ui/Pack.tsx');

const KEY = 'ash-and-obol.shade.v1';
const ITEM = 'sword@1';
/** An hour after the legacy save was last seen, while its hunt still runs. */
const NOW = 1767225600000 + 3600000;
const SAVE_ERROR = 'Could not save this action. Check your browser storage and try again.';
const legacy = readFileSync(new URL('./fixtures/saves/v1-legacy.json', import.meta.url), 'utf8');

function open() {
  const disk = { blocked: false, writes: 0 };
  const map = new Map([[KEY, legacy]]);
  const slots: Slots = {
    read: key => map.get(key) ?? null,
    write: (key, text) => {
      if (disk.blocked) throw Error('Storage full');
      if (key === KEY) disk.writes++;
      map.set(key, text);
    },
    remove: key => { map.delete(key); }
  };
  const clock = () => NOW;
  const load = () => createSaves(slots, clock).load()!;
  const saves = createSaves(slots, clock);
  const shade = saves.load()!;
  // Restoring a v1 save ends its hunt. Starting one again gives the absence something to earn.
  shade.hunt = enemies[0]!.id;
  const session = createSession(shade, { clock, write: saves.save, engine: () => null, changed: () => {} });
  return { disk, map, saves, shade, session, load };
}

/** The same legacy shade brought to the same moment, with nothing bought. */
function control() {
  const { session, shade } = open();
  session.execute(NOW, () => ({ ok: false, error: 'Only time passes.' }));
  return shade;
}

interface Element { type: unknown; props: { children?: unknown; onClick?: () => void; 'data-tutor'?: string; itemKey?: string } }
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object') return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

function render(shade: Shade, session: Session, say: Say) {
  const game: Game = {
    shade, now: NOW, ready: true, away: null, moments: [],
    dismissAway: session.dismissAway, takeMoment: session.takeMoment, act: session.act,
    execute: action => session.execute(NOW, action)
  };
  return Sutler({ game, say });
}

/** Presses the Buy button beside `ITEM` and returns what the screen says. */
function press(shade: Shade, session: Session) {
  const said: string[] = [];
  const rows = elements(render(shade, session, text => { said.push(String(text)); }))
    .filter(e => e.type === 'li' && elements(e).some(child => child.props.itemKey === ITEM));
  assert.equal(rows.length, 1);
  elements(rows[0]).find(e => e.props['data-tutor'] === 'buy')!.props.onClick!();
  return said;
}

const goods = (shade: Readonly<Shade>) => ({ purse: shade.purse, pack: shade.pack, stock: shade.shop.stock });

test('GIVEN a legacy shade and a full storage WHEN a purchase is retried once THEN it is paid and delivered once across reload', () => {
  const { disk, map, shade, session, load } = open();
  const advanced = control();
  assert.ok(advanced.kills > 100 && advanced.lastSeen === NOW && advanced.purse >= value(ITEM));

  disk.blocked = true;
  assert.deepEqual(press(shade, session), [SAVE_ERROR]);
  assert.deepEqual(goods(shade), goods(advanced));
  assert.deepEqual(shade, advanced);
  assert.equal(map.get(KEY), legacy);

  disk.blocked = false;
  assert.deepEqual(press(shade, session), ['Bought Bronze sword. Equip it from your Pack.']);
  assert.equal(disk.writes, 1);
  assert.equal(shade.purse, advanced.purse - value(ITEM));
  assert.deepEqual(shade.pack, { ...advanced.pack, [ITEM]: 1 });
  assert.equal(shade.shop.stock[ITEM], 4);
  const reloaded = load();
  assert.deepEqual(goods(reloaded), goods(shade));
  assert.deepEqual(goods(load()), goods(reloaded));
});

test('GIVEN a bought item WHEN the page hides or the save is replaced THEN no later write repeats or restores it', () => {
  const { saves, shade, session, load } = open();
  const original = structuredClone(shade);
  assert.deepEqual(session.execute(NOW, purchase(ITEM)), { ok: true, value: ITEM });
  const bought = goods(load());
  assert.equal(saves.save(shade), true);
  assert.deepEqual(goods(load()), bought);
  assert.equal(saves.replaceSave(original), true);
  assert.equal(saves.save(shade), true);
  assert.deepEqual(load().pack, original.pack);
});

test('GIVEN an item this sutler lacks WHEN it is asked for THEN the refusal is typed and nothing is bought', () => {
  const { disk, shade, session } = open();
  assert.deepEqual(session.execute(NOW, purchase('sword@3')), { ok: false, error: 'This sutler does not sell that.' });
  assert.deepEqual(goods(shade), goods(control()));
  assert.equal(disk.writes, 0);
});

test('GIVEN a risky hunt the stock can make safe WHEN the Sutler renders THEN it warns of the lost bonus', () => {
  const shade = newShade('Varro', 'blade', NOW, 7);
  shade.stats = { a: 1, s: 1, d: 1, r: 1, m: 1 };
  shade.level = 2;
  shade.purse = 100000;
  shade.hunt = 'reaver';
  restock(shade, NOW);
  const session = createSession(shade, { clock: () => NOW, write: () => true, engine: () => null, changed: () => {} });
  const screen = elements(render(shade, session, () => {}));
  assert.equal(screen.filter(e => e.props.children === LOST_BONUS_NOTE).length, 1);
});
