import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reinforceScrap, salePrice, SCRAP_SELL, sellPrice, value, withEnchant, withPlus } from '../src/rules/gear.ts';
import { emptyReport, stow } from '../src/rules/farm.ts';
import { sellLots, spareCopies, undoSale } from '../src/rules/sales.ts';
import { salvageable, salvageSpares, spares } from '../src/rules/salvage.ts';
import { carryLock, isLocked, newShade, PACK_SLOTS, setLock } from '../src/rules/shade.ts';
import { sell } from '../src/rules/shop.ts';
import { enchant, ENCHANT_QUEST } from '../src/rules/enchant.ts';
import { reinforce } from '../src/rules/trades.ts';

const bonesaw = 'bonesaw@1';
const armed = () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.equip.weapon = 'sword@2';
  s.equip.armor = 'plate@2';
  return s;
};

test('a locked item is never sold or salvaged, by hand or as new loot', () => {
  const s = armed();
  s.pack = { 'plate@1': 3, 'axe@1': 2 };
  setLock(s, 'plate@1', true);
  const purse = s.purse;
  assert.equal(sell(s, 'plate@1', 3), 0);
  assert.equal(salvageable(s, 'plate@1'), false);
  assert.equal(spareCopies(s, 'plate@1'), 0);
  assert.deepEqual(spares(s), { 'axe@1': 1 });
  assert.equal(salvageSpares(s), 1);
  s.salvage = true;
  stow(s, 'plate@1', emptyReport(1), 0);
  assert.equal(s.pack['plate@1'], 4);
  assert.equal(s.purse, purse);
  setLock(s, 'plate@1', false);
  assert.equal(salvageable(s, 'plate@1'), true);
  assert.ok(sell(s, 'plate@1') > 0);
});

test('a lock follows a weapon through the anvil and the Rite', () => {
  const s = armed();
  delete s.apprenticeship;
  s.smithingXp = 1000;
  s.pack = { 'sword@3': 1, 'scrap.3': 20, essence: 9 };
  setLock(s, 'sword@3', true);
  assert.equal(reinforce(s, 'sword@3', 0), null);
  assert.deepEqual(s.locked, ['sword@3+1']);
  s.quests = [ENCHANT_QUEST];
  s.stats.m = 40;
  s.purse = 10000;
  assert.equal(enchant(s, 'sword@3+1', 'ember', 0), null);
  assert.deepEqual(s.locked, ['sword@3+1~ember']);
});

test('copies left under the old key stay locked', () => {
  const s = armed();
  s.pack = { 'sword@1': 1, 'sword@1+1': 1 };
  setLock(s, 'sword@1', true);
  carryLock(s, 'sword@1', 'sword@1+1');
  assert.ok(isLocked(s, 'sword@1') && isLocked(s, 'sword@1+1'));
});

test('a sale can be taken back, unless the obols are gone or the Pack is full', () => {
  const s = armed();
  s.pack = { [bonesaw]: 1, 'plate@1': 4 };
  const before = s.purse;
  const sale = sellLots(s, { [bonesaw]: 1, 'plate@1': 3 });
  assert.deepEqual(sale.items, { [bonesaw]: 1, 'plate@1': 3 });
  assert.equal(sale.gold, sellPrice(bonesaw) + 3 * sellPrice('plate@1'));
  assert.equal(s.purse, before + sale.gold);

  const spent = structuredClone(s);
  spent.purse = sale.gold - 1;
  assert.match(undoSale(spent, sale)!, /spent/);
  assert.equal(spent.purse, sale.gold - 1);
  assert.deepEqual(spent.pack, { 'plate@1': 1 });

  const full = structuredClone(s);
  for (let i = 0; i < PACK_SLOTS - 1; i++) full.pack[`filler${i}`] = 1;
  const held = { ...full.pack };
  assert.match(undoSale(full, sale)!, /full/);
  assert.deepEqual(full.pack, held);
  assert.equal(full.purse, s.purse);

  assert.equal(undoSale(s, sale), null);
  assert.deepEqual(s.pack, { [bonesaw]: 1, 'plate@1': 4 });
  assert.equal(s.purse, before);
});

test('selling spares leaves one, and never offers a rare or worked piece', () => {
  const s = armed();
  s.pack = { 'plate@1': 15, 'sword@1+1': 2, [bonesaw]: 2, 'gladius@3': 2, 'sword@3!.': 2, 'charm.a2': 1 };
  assert.equal(spareCopies(s, 'plate@1'), 14);
  for (const key of ['sword@1+1', bonesaw, 'gladius@3', 'sword@3!.', 'charm.a2']) assert.equal(spareCopies(s, key), 0, key);
  assert.deepEqual(spares(s), { 'plate@1': 14 });
  sellLots(s, spares(s));
  assert.equal(s.pack['plate@1'], 1);
});

test('a sale is rounded on its total, and nothing is given away', () => {
  assert.equal(salePrice('scrap.1', 1), 0);
  assert.equal(salePrice('scrap.1', 476), 17);
  const s = armed(), before = s.purse;
  s.pack = { 'scrap.1': 476 };
  assert.equal(sell(s, 'scrap.1'), 0);
  assert.deepEqual(sellLots(s, { 'scrap.1': 3 }), { items: {}, gold: 0 });
  assert.equal(s.pack['scrap.1'], 476);
  assert.deepEqual(sellLots(s, { 'scrap.1': 476 }), { items: { 'scrap.1': 476 }, gold: 17 });
  assert.equal(s.purse, before + 17);
});

test('reinforcing a looted weapon adds no more than 1.5 times its scrap to the sale', () => {
  for (let tier = 1; tier <= 8; tier++) for (let plus = 1; plus <= 9; plus++) for (const qty of [1, 3]) {
    const plain = `sword@${tier}`, worked = withPlus(plain, plus);
    const raw = SCRAP_SELL * value(`scrap.${tier}`) * reinforceScrap(plus) * qty;
    const raise = salePrice(worked, qty) - salePrice(plain, qty);
    assert.ok(raise >= 0 && raise <= 1.5 * raw, `${worked} x${qty}: ${raise} over ${raw} of scrap`);
    assert.equal(salePrice(withEnchant(worked, 'ember'), qty), salePrice(worked, qty));
  }
  assert.equal(sellPrice('sword@8+8'), 12319);
  assert.ok(value('sword@8+8') > 2 * value('sword@8'), 'only the sale changes');
});
