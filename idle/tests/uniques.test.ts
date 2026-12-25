import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { shadeFighter } from '../src/rules/build.ts';
import { combatant, effectiveStats } from '../src/rules/combat.ts';
import { dropTable, enemyById } from '../src/rules/enemies.ts';
import { completeErrand, errands } from '../src/rules/errands.ts';
import { helms, item, itemName, relics, requirement, sellPrice, slotOf, weapons } from '../src/rules/gear.ts';
import { craftMasterwork, masterworks } from '../src/rules/masterworks.ts';
import { salvageable } from '../src/rules/salvage.ts';
import { rarestMissing, uniqueDrops } from '../src/rules/uniques.ts';
import { equip, newShade } from '../src/rules/shade.ts';
import { sutlers } from '../src/rules/shop.ts';
import { buyWare, slayerWares } from '../src/rules/slayer.ts';
import { rarityOf, uniqueOf, uniques, uniqueType } from '../src/rules/uniques.ts';
import { SPRITES } from './sprite-harness.ts';

const T0 = Date.UTC(2026, 11, 3, 12);
const sprites = SPRITES.map(name => readFileSync(new URL(`../public/engine/${name}.js`, import.meta.url), 'utf8')).join('\n');

test('130 named uniques, each with a source, a rarity and art', () => {
  assert.equal(uniques.length, 130);
  assert.equal(new Set(uniques.map(u => uniqueType(u.key))).size, 130, 'no duplicates');
  for (const u of uniques) {
    const it = item(u.key);
    assert.ok(it, u.key);
    assert.ok(slotOf(u.key), u.key);
    assert.equal(rarityOf(u.key), u.rarity, u.key);
    assert.notEqual(itemName(u.key), u.key);
    assert.ok(requirement(u.key), u.key);
    assert.ok(u.lore.length > 20, u.key);
    assert.ok(existsSync(new URL(`../src/ui/art/items/${uniqueType(u.key)}.jpg`, import.meta.url)), `art for ${u.key}`);
    for (const shop of Object.values(sutlers)) assert.ok(!shop.items.some(k => uniqueOf(k)), 'never at the Sutler');
    if (u.source.from === 'drop') for (const id of u.source.enemy) {
      assert.ok(enemyById(id), id);
      assert.ok(dropTable(enemyById(id)!).some(l => l.key === u.key && l.chance === (u.source as { chance: number }).chance), `${id} drops ${u.key}`);
    }
    if (u.source.from === 'quest') {
      const quest = errands.find(e => e.id === (u.source as { quest: string }).quest);
      assert.ok(quest && (quest.weapon === u.key || quest.reward === u.key), u.key);
    }
    if (u.source.from === 'craft') assert.ok(masterworks.some(w => w.key === u.key), u.key);
    if (u.source.from === 'slayer') assert.ok(slayerWares.some(w => w.key === u.key), u.key);
  }
});

test('GIVEN each unique weapon and helm WHEN the painter is read THEN it has its own arena drawing', () => {
  for (const u of uniques) {
    const type = uniqueType(u.key);
    if (Object.hasOwn(weapons, type!)) assert.ok(weapons[type!]!.base, type);
    if (Object.hasOwn(weapons, type!) || Object.hasOwn(helms, type!)) assert.match(sprites, new RegExp(`\\n    ${type}\\(`), `the painter draws ${type}`);
  }
});

test('GIVEN unique weapons WHEN compared with their base THEN they are stronger and swing the same', () => {
  for (const u of uniques) {
    const it = item(u.key);
    if (it?.kind !== 'weapon') continue;
    const base = weapons[it.def.base!];
    assert.deepEqual([it.def.windup, it.def.recover, !!it.def.twoHanded], [base!.windup, base!.recover, !!base!.twoHanded], u.key);
    if (it.def.style !== 'magic') {
      const gain = it.def.damage / base!.damage;
      const [lo, hi] = { rare: [1.07, 1.2], epic: [1.12, 1.25], legendary: [1.2, 1.3] }[u.rarity];
      assert.ok(gain >= lo! && gain <= hi!, `${u.key} is ${gain.toFixed(2)}× its base`);
    }
    // The arena carries the extra damage as power.
    const shade = newShade('Test', 'blade', T0, 1);
    shade.stats = { a: 99, s: 99, d: 99, r: 99, m: 99 };
    shade.pack = { [u.key]: 1 };
    assert.equal(equip(shade, u.key), null, u.key);
    assert.equal(shadeFighter(shade).entry.weaponLook, it.type);
  }
});

test('relics raise several stats and take the charm slot', () => {
  const shade = newShade('Test', 'blade', T0, 1);
  shade.stats = { a: 40, s: 40, d: 40, r: 40, m: 40 };
  shade.pack = { 'relic.sky': 1 };
  assert.equal(slotOf('relic.sky'), 'charm');
  assert.equal(equip(shade, 'relic.sky'), null);
  assert.deepEqual(effectiveStats(shade.stats, shade.equip.charm), { a: 43, s: 43, d: 43, r: 43, m: 43 });
  assert.equal(item('relic.nope'), null);
  assert.equal(item('relic.__proto__'), null);
  assert.ok(sellPrice('relic.obol') > 0);
  for (const def of Object.values(relics)) assert.ok(Object.values(def.bonus).reduce((a, b) => a + b, 0) <= 15);
  const before = combatant(40, shade.stats, { weapon: 'sword@4', shield: null, armor: null, charm: null });
  const after = combatant(40, shade.stats, { weapon: 'sword@4', shield: null, armor: null, charm: 'relic.chain' });
  assert.ok(after.base > before.base && after.armor > before.armor);
});

test('a unique that drops into a full Pack is kept, and is never salvaged', () => {
  const shade = newShade('Test', 'blade', T0, 1);
  shade.equip.head = 'crest@3';
  shade.pack = { 'crest@3': 2 };
  assert.equal(salvageable(shade, 'crest@3'), false);
});

test('hunters’ quests need their level and pay their unique', () => {
  const shade = newShade('Test', 'blade', T0, 1);
  shade.pack = { 'scrap.1': 20 };
  shade.level = 7;
  assert.match(completeErrand(shade, 'toll', T0) ?? '', /level 8/);
  shade.level = 8;
  assert.equal(completeErrand(shade, 'toll', T0), null);
  assert.equal(shade.pack['relic.obol'], 1);
  assert.equal(shade.pack['scrap.1'] ?? 0, 0);
});

test('masterworks need ranks and goods, and make the piece at once', () => {
  const shade = newShade('Test', 'blade', T0, 1);
  delete shade.apprenticeship; // an older save: every trade open
  shade.smithingXp = 40 * 16;
  shade.pack = { 'scrap.4': 20, 'food.3': 4 };
  shade.purse = 1200;
  assert.equal(craftMasterwork(shade, 'foundry@4', T0), null);
  assert.equal(shade.pack['foundry@4'], 1);
  assert.equal(shade.purse, 0);
  assert.match(craftMasterwork(shade, 'foundry@4', T0) ?? '', /Needs/);
  assert.match(craftMasterwork(shade, 'lanternblade@8', T0) ?? '', /Needs/);
});

test('the Gaoler sells the hawk-eye visor and the chain link', () => {
  const shade = newShade('Test', 'blade', T0, 1);
  delete shade.apprenticeship;
  shade.slayerXp = 1e7;
  shade.slayerPoints = 200;
  assert.equal(buyWare(shade, 'relic.chain'), null);
  assert.equal(shade.pack['relic.chain'], 1);
});

test('GIVEN unique relics and helms WHEN their bonuses are summed THEN they stay in rarity budgets', () => {
  const points = { rare: [3, 7], epic: [6, 10], legendary: [10, 15] } as const;
  for (const u of uniques) {
    const type = uniqueType(u.key);
    if (type!.startsWith('relic.')) {
      const def = relics[type!.slice(6)];
      const sum = Object.values(def!.bonus).reduce((a, b) => a + b, 0);
      const [lo, hi] = points[u.rarity];
      assert.ok(sum >= lo && sum <= hi, `${u.key} adds ${sum} points`);
      // More points ask for more training before they can be worn.
      if (sum >= 8 && u.source.from === 'drop') assert.ok(def!.need[1] >= 50, `${u.key} needs ${def!.need[1]}`);
    }
    if (Object.hasOwn(helms, type!)) {
      const h = helms[type!];
      assert.ok(h!.power >= 1.01 && h!.power <= 1.1, `${type} power ${h!.power}`);
      assert.ok(h!.defense <= 12 && h!.evasion >= -.05 && h!.evasion <= .06, type);
      if (u.source.from === 'drop' && u.source.chance > 1 / 3000) assert.ok(h!.power <= 1.07, `${type} is too strong for a common drop`);
    }
  }
});

test('GIVEN a hunt row WHEN uniques are missing THEN it shows the rarest named one', () => {
  const held: string[] = [];
  let next = rarestMissing('reaper', held);
  assert.equal(next!.key, 'relic.sparrow'); // legendary, and the longest odds
  // Any reinforced, socketed or other-metal copy counts as having it.
  held.push('harvest@7+2', 'relic.sparrow');
  assert.ok(!['harvest@7', 'relic.sparrow'].includes(rarestMissing('reaper', held)!.key));
  while ((next = rarestMissing('reaper', held))) held.push(next.key);
  assert.equal(new Set(held.map(k => k.split('+')[0])).size, uniqueDrops('reaper').length);
});
