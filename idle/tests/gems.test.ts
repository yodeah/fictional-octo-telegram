// Gems, socketed weapons and the Grand Exchange (rules/gear.ts, exchange.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buyGem, EXCHANGE_LEVEL, listings, socketGem } from '../src/rules/exchange.ts';
import { dropTable, enemies, SOCKET_ODDS } from '../src/rules/enemies.ts';
import { emptyReport, huntInfo, stow } from '../src/rules/farm.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { gemBonus, gems, item, itemName, sellPrice, socketed, stacks, withEnchant, withGem, withPlus } from '../src/rules/gear.ts';
import { combatant } from '../src/rules/combat.ts';
import { fighterFrom } from '../src/rules/build.ts';
import { salvageable } from '../src/rules/salvage.ts';
import { newShade, PACK_SLOTS } from '../src/rules/shade.ts';
import { sell } from '../src/rules/shop.ts';
import { fill } from './fill.ts';

const T0 = Date.UTC(2026, 11, 2, 12);
const stats = { a: 20, s: 20, d: 20, r: 1, m: 1 };

test('socketed keys parse, name themselves and keep their sockets through reinforcing and enchanting', () => {
  const w = item('sword@3!.')!;
  assert.ok(w.kind === 'weapon' && w.sockets === 1 && w.gems.length === 0);
  assert.equal(itemName('sword@3!...'), 'Grave-steel sword [3 open]');
  assert.equal(itemName('sword@3!r.s'), 'Grave-steel sword [Ruby, Sapphire, 1 open]');
  assert.equal(withPlus('sword@3!r', 2), 'sword@3+2!r');
  assert.equal(withEnchant('sword@3+2!r', 'ember'), 'sword@3+2~ember!r');
  assert.equal(item('sword@3+2~ember!r')!.kind, 'weapon');
  for (const bad of ['sword@3!', 'sword@3!rr', 'sword@3!x', 'round@3!.', 'scrap.1!.', 'sword@3!.!.']) assert.equal(item(bad), null, bad);
  assert.equal(withGem('sword@3!.', 'r'), 'sword@3!r');
  assert.equal(withGem('sword@3!r', 'r'), null, 'no open socket');
  assert.equal(withGem('sword@3', 'r'), null);
  assert.ok(stacks('gem.r') && item('gem.o')?.kind === 'supply');
});

test('gems add power and accuracy, and three well-set rubies stay under a +9 reinforcement', () => {
  const one = item('sword@3!r')!, three = item('sword@3!rrr')!;
  assert.equal(gemBonus(one as never).power, gems.r.power);
  assert.ok(Math.abs(gemBonus(three as never).power - 3 * gems.r.power) < 1e-9);
  assert.ok(3 * gems.r.power < 9 * .03, 'under a +9 reinforcement');
  const base = combatant(20, stats, { weapon: 'sword@3', shield: null, armor: null, charm: null });
  const ruby = combatant(20, stats, { weapon: 'sword@3!rrr', shield: null, armor: null, charm: null });
  const sapph = combatant(20, stats, { weapon: 'sword@3!sss', shield: null, armor: null, charm: null });
  const foe = enemyById('shade')!;
  assert.ok(huntInfo(ruby, foe).ttk < huntInfo(base, foe).ttk, 'rubies kill faster');
  assert.ok(sapph.ar > base.ar, 'sapphires raise accuracy');
  const sim = fighterFrom('x', 20, stats, { weapon: 'sword@3!rrr', shield: null, armor: null, charm: null });
  const plain = fighterFrom('x', 20, stats, { weapon: 'sword@3', shield: null, armor: null, charm: null });
  assert.ok(sim.entry.stats.power.melee > plain.entry.stats.power.melee);
});

test('a socketed weapon cannot be sold or salvaged, and stays in a full pack', () => {
  const s = newShade('Hunter', 'blade', T0, 3);
  s.pack = { 'sword@3!.': 1 };
  assert.equal(socketed('sword@3!.'), true);
  assert.equal(sellPrice('sword@3!.'), 0);
  assert.equal(sell(s, 'sword@3!.'), 0);
  assert.equal(s.pack['sword@3!.'], 1);
  assert.equal(salvageable(s, 'sword@3!.'), false);
  s.pack = fill(PACK_SLOTS);
  const report = emptyReport(1);
  stow(s, 'sword@3!.', report, T0);
  assert.equal(s.pack['sword@3!.'], 1, 'kept, not sold');
  assert.equal(report.soldFor, 0);
  stow(s, 'sword@3', report, T0);
  assert.ok(report.soldFor > 0, 'an ordinary weapon is still sold when the Pack is full');
});

test('GIVEN socketed drop odds WHEN compared THEN they are rare and three sockets are rarest', () => {
  assert.ok(SOCKET_ODDS[0]! <= 1 / 1000 && SOCKET_ODDS[1]! <= SOCKET_ODDS[0]! / 5);
  let n = 0;
  for (const e of enemies) {
    const lines = dropTable(e).filter(l => l.key.includes('!'));
    if (!lines.length) continue;
    n++;
    assert.deepEqual(lines.map(l => l.chance), SOCKET_ODDS, e.id);
    assert.ok(lines.every(l => item(l.key)?.kind === 'weapon'), e.id);
  }
  assert.ok(n > 10, 'most enemies carry them');
});

test('the Grand Exchange opens at its level, stocks by the day and charges obols', () => {
  const s = newShade('Buyer', 'blade', T0, 4);
  s.level = EXCHANGE_LEVEL - 1; s.purse = 100000;
  assert.match(buyGem(s, 'r', T0)!, /opens at level/);
  s.level = EXCHANGE_LEVEL;
  assert.deepEqual(listings(s, T0), listings(s, T0 + 3600e3), 'same day, same offers');
  const day = [0, 1, 2, 3, 4, 5, 6].map(d => listings(s, T0 + d * 86400e3));
  assert.ok(day.some(d => d.some(l => l.left > 0)) && day.some(d => d.some(l => l.left === 0)), 'stock comes and goes');
  for (const d of day) for (const l of d) assert.ok(l.price >= 3400 && l.price <= 8750 && l.left <= 3);
  const when = T0 + day.findIndex(d => d.find(l => l.gem === 'r')!.left > 0) * 86400e3;
  const offer = listings(s, when).find(l => l.gem === 'r')!;
  const purse = s.purse;
  assert.equal(buyGem(s, 'r', when), null);
  assert.equal(s.pack['gem.r'], 1);
  assert.equal(s.purse, purse - offer.price);
  assert.equal(listings(s, when).find(l => l.gem === 'r')!.left, offer.left - 1);
  s.purse = 10;
  assert.match(buyGem(s, 'r', when) ?? 'ok', /Needs|Sold out/);
});

test('setting a gem is permanent, fills the first open socket and works from the hand or the Pack', () => {
  const s = newShade('Setter', 'blade', T0, 5);
  s.pack = { 'sword@3!...': 1, 'gem.r': 2, 'gem.s': 1 };
  const r1 = socketGem(s, 'sword@3!...', 'r', T0);
  assert.deepEqual(r1, { result: 'sword@3!r..' });
  assert.equal(s.pack['gem.r'], 1);
  assert.equal(s.pack['sword@3!r..'], 1);
  s.equip.weapon = 'sword@3!r..'; delete s.pack['sword@3!r..'];
  assert.deepEqual(socketGem(s, 'sword@3!r..', 's', T0), { result: 'sword@3!rs.' });
  assert.equal(s.equip.weapon, 'sword@3!rs.');
  assert.match(socketGem(s, 'sword@3!rsr', 'r', T0) as string, /already set/);
  assert.match(socketGem(s, 'sword@3', 'r', T0) as string, /no sockets/);
  s.pack = { 'sword@3!.': 1 };
  assert.match(socketGem(s, 'sword@3!.', 'o', T0) as string, /no Onyx/);
});
