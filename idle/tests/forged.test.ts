import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salePrice, sellPrice } from '../src/rules/gear.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { enchant, ENCHANT_QUEST } from '../src/rules/enchant.ts';
import { emptyReport, fall, QUICK_KILLS, shadeHunt } from '../src/rules/farm.ts';
import { claimCrossing } from '../src/rules/quests.ts';
import { sellLots, undoSale } from '../src/rules/sales.ts';
import { salvageSpares } from '../src/rules/salvage.ts';
import { equip, forgedInPack, newShade, unequip, type Shade } from '../src/rules/shade.ts';
import { packPrice, sell } from '../src/rules/shop.ts';
import { forgedPrice, forgeWork, MINING_INTERVAL, queueForge, reinforce } from '../src/rules/trades.ts';

function smith(pack: Record<string, number> = {}) {
  const s = newShade('Ada', 'blade', 0, 1);
  delete s.apprenticeship;
  s.smithingXp = s.miningXp = 40 * 49;
  s.stats = { a: 80, s: 80, d: 80, r: 1, m: 40 };
  s.pack = pack;
  return s;
}

/** Puts `qty` pieces through the anvil. */
function forge(s: Shade, type: string, tier: number, qty = 1) {
  s.pack[`scrap.${tier}`] = (s.pack[`scrap.${tier}`] ?? 0) + 4 * qty;
  assert.equal(queueForge(s, tier, type, qty, 0), null);
  forgeWork(s, 0, 3_600_000, {});
}

test('a looted sword sells at full price and a forged one beside it sells low', () => {
  const s = smith({ 'sword@8': 1 });
  forge(s, 'sword', 8);
  assert.deepEqual(s.forged, { 'sword@8': 1 });
  const looted = sellPrice('sword@8'), forged = forgedPrice('sword@8');
  assert.equal(looted, 11972);
  assert.equal(forged, 19);
  assert.equal(packPrice(s, 'sword@8', 2), looted + forged);
  const before = s.purse;
  assert.equal(sell(s, 'sword@8'), forged, 'the forged one goes first');
  assert.equal(sell(s, 'sword@8'), looted);
  assert.equal(s.purse, before + looted + forged);
  assert.deepEqual(s.forged, {});

  forge(s, 'sword', 1);
  assert.equal(sell(s, 'sword@1'), 1, 'a single cheap piece still sells');
});

test('wearing a forged piece and taking it off again leaves it forged', () => {
  const s = smith();
  forge(s, 'sword', 8);
  assert.equal(equip(s, 'sword@8'), null);
  s.pack['sword@8'] = 1; // a looted one turns up while the forged one is worn
  assert.equal(packPrice(s, 'sword@8', 1), sellPrice('sword@8'));
  assert.equal(unequip(s, 'weapon'), null);
  assert.equal(forgedInPack(s, 'sword@8'), 1);
  assert.equal(packPrice(s, 'sword@8', 2), sellPrice('sword@8') + forgedPrice('sword@8'));
});

test('undoing a sale brings the pieces back as they were', () => {
  const s = smith({ 'plate@8': 1 });
  forge(s, 'plate', 8, 2);
  const sale = sellLots(s, { 'plate@8': 2 });
  assert.deepEqual(sale.forged, { 'plate@8': 2 });
  assert.equal(undoSale(s, sale), null);
  assert.deepEqual([s.pack['plate@8'], s.forged?.['plate@8']], [3, 2]);
});

test('reinforcing and enchanting keep a forged weapon forged, in the Pack or in hand', () => {
  const s = smith();
  forge(s, 'sword', 8);
  s.pack['scrap.8'] = 20;
  assert.equal(reinforce(s, 'sword@8', 0), null);
  assert.deepEqual(s.forged, { 'sword@8+1': 1 });
  assert.equal(packPrice(s, 'sword@8+1', 1), forgedPrice('sword@8+1'));
  assert.ok(forgedPrice('sword@8+1') < 2 * forgedPrice('sword@8'));
  assert.equal(equip(s, 'sword@8+1'), null);
  assert.equal(reinforce(s, 'sword@8+1', 0), null);
  s.quests = [ENCHANT_QUEST];
  s.pack.essence = 20;
  s.purse = 100000;
  assert.equal(enchant(s, 'sword@8+2', 'ember', 0), null);
  assert.deepEqual(s.forged, { 'sword@8+2~ember': 1 });
});

test('a forged piece that is salvaged, handed over or lost stops counting', () => {
  const s = smith();
  s.equip.armor = 'plate@8';
  forge(s, 'plate', 8, 2);
  assert.equal(salvageSpares(s), 1);
  // The worn plate is not one of the forged: of the two forged, one went to scrap.
  assert.deepEqual([s.pack['plate@8'], s.forged?.['plate@8']], [1, 1]);

  forge(s, 'buckler', 1);
  s.crossingChapter = 1;
  assert.equal(claimCrossing(s, 1, 0), null);
  assert.equal(s.forged?.['buckler@1'], undefined);

  forge(s, 'axe', 2);
  s.run = { gold: 0, drops: { 'axe@2': 1 } };
  fall(s, enemyById('shade')!, 0, emptyReport(s.level));
  assert.equal(s.forged?.['axe@2'], undefined);
});

test('a day of the best scrap is a second income beside a day of hunting, not a flood', () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.level = 50;
  s.stats = { a: 20, s: 20, d: 20, r: 1, m: 1 };
  s.equip = { weapon: 'sword@5', shield: 'round@5', armor: 'leather@5', charm: null };
  s.kills = QUICK_KILLS;
  const hunt = shadeHunt(s, enemyById('duelist')!);
  assert.equal(hunt.dangerous, false);
  const hunting = hunt.goldKill * hunt.killsPerHour * 24;
  const scrap = salePrice('scrap.8', 86_400_000 / MINING_INTERVAL);
  assert.equal(scrap, 46310);
  assert.ok(scrap < 1.5 * hunting, `scrap ${scrap} against hunting ${hunting}`);
  assert.ok(scrap > .25 * hunting);
});
