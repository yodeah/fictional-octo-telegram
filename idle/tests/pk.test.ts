// PK in the Gloam (rules/pk.ts): grudges, reset, Bloodmark, protection, brackets, gold and the Vault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { aggressionOf, botAt, botInfamy, makeBots, raidsFrom } from '../src/rules/bots.ts';
import { lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { runBout, type SimApi } from '../src/rules/pit.ts';
import {
  attackSeed, botFighter, botMarked, botMarkedUntil, botProtected, botPurse, bracket, deposit, factor, failedAttack,
  goldTaken, inRange, marked, pkInfamy, pkState, pkXp, resolveAttack, shadeProtected, utcDay, withdraw, MARK_HOURS
} from '../src/rules/pk.ts';

const HOUR = 3600000, T0 = Date.UTC(2026, 10, 28, 12);
const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;
const shadeAt = (level: number) => { const s = sampleShade('Hunter', level, 'blade', 7); s.created = T0 - 100 * HOUR; s.purse = 10000; return s; };

test('brackets, factors and rewards follow the plan table at CL 50', () => {
  assert.equal(bracket(30), 4); assert.equal(bracket(50), 5); assert.equal(bracket(100), 10);
  assert.equal(factor(50, 60), 1.5); assert.equal(factor(50, 50), 1); assert.equal(factor(50, 48), .8);
  assert.equal(factor(50, 45), .5); assert.equal(factor(50, 40), 0);
  assert.ok(inRange(50, 40)); assert.ok(!inRange(50, 39)); assert.ok(inRange(50, 100));
  assert.equal(pkInfamy(50, 60), 15); assert.equal(pkInfamy(50, 48), 8); assert.equal(pkXp(50, 40), 0);
});

test('gold taken is capped and 2.5× when marked', () => {
  assert.equal(goldTaken(35000, 48, false), 3500);
  assert.equal(goldTaken(35000, 48, true), 8750);
  assert.equal(goldTaken(72600, 50, false), 5000);
  assert.equal(failedAttack(10000, 30), 500);
  assert.equal(failedAttack(100000, 30), 3000);
});

test('grudges refill to 4 at 00:00 UTC and do not carry over', () => {
  const s = shadeAt(40);
  const pk = pkState(s, T0);
  pk.grudges = 1;
  assert.equal(pkState(s, Date.UTC(2026, 10, 28, 23, 59)).grudges, 1);
  assert.equal(pkState(s, Date.UTC(2026, 10, 29, 0, 0)).grudges, 4);
  assert.equal(utcDay(Date.UTC(2026, 10, 29)) - utcDay(T0), 1);
});

test('protection: 72 h unless you attack, and always below CL 10', () => {
  const s = shadeAt(40);
  s.created = T0;
  assert.ok(shadeProtected(s, T0 + 71 * HOUR));
  assert.ok(!shadeProtected(s, T0 + 73 * HOUR));
  pkState(s, T0).attacked = true;
  assert.ok(!shadeProtected(s, T0 + HOUR));
  const low = shadeAt(3);
  assert.ok(combatLevel(low.stats) < 10 && shadeProtected(low, T0 + 1000 * HOUR));
  const bots = makeBots(42, T0);
  for (const b of bots) {
    const v = botAt(b, b.joined + 10 * HOUR);
    if (v) assert.ok(botProtected(v, b.joined + 10 * HOUR));
  }
});

test('an attack spends a grudge, marks you 12 h and applies the bout; Vault refuses the marked', () => {
  const s = shadeAt(40);
  const bots = makeBots(s.seed, s.created);
  const now = T0;
  const target = bots.map(b => botAt(b, now)).find(v => v && !botProtected(v, now) && inRange(combatLevel(s.stats), v.cl) && botPurse(v, now) > 100)!;
  assert.ok(target, 'a target in range');
  const seed = attackSeed(s);
  const winner = runBout(sim, lineup(shadeFighter(s), botFighter(target)), seed, target.hunting.zone);
  const before = { purse: s.purse, totalXp: s.totalXp };
  const r = resolveAttack(s, target.bot, winner, now);
  assert.ok(typeof r !== 'string', String(r));
  if (typeof r === 'string') return;
  assert.equal(r.seed, seed);
  assert.equal(s.pk!.grudges, 3);
  assert.ok(marked(s, now + 11.9 * HOUR) && !marked(s, now + 12.1 * HOUR));
  assert.notEqual(attackSeed(s), seed, 'the next attack draws a new seed');
  if (winner === 0) {
    assert.ok(r.gold > 0 && s.purse === before.purse + r.gold && s.totalXp > before.totalXp && s.infamy! > 0);
    assert.ok(botPurse(target, now, s.pk!.robbed[target.bot.id]) === 0, 'a robbed bot starts again from zero');
  } else if (winner === 1) assert.equal(s.purse, before.purse - failedAttack(before.purse, combatLevel(s.stats)));
  assert.equal(deposit(s, 1000, now), 'The Vault refuses a Bloodmarked shade.');
  for (let i = 0; i < 3; i++) resolveAttack(s, target.bot, 1, now);
  assert.equal(s.pk!.grudges, 0);
  assert.ok(typeof resolveAttack(s, target.bot, 0, now) === 'string', 'no grudges left');
});

test('a bot Bloodmarks itself from the same aggression that paces its Infamy and raids', () => {
  const bots = makeBots(42, T0);
  for (const b of bots) {
    assert.equal(botMarkedUntil(b, raidsFrom(b) - 1), 0, 'never marked before it can raid');
    if (aggressionOf(b) <= 0) { assert.equal(botMarkedUntil(b, T0 + 1000 * HOUR), 0); continue; }
    const until = botMarkedUntil(b, raidsFrom(b) + HOUR);
    assert.ok(until === 0 || until > raidsFrom(b));
  }
  const top = bots.filter(b => aggressionOf(b) > .3);
  assert.ok(top.some(b => botMarked(b, raidsFrom(b) + 1000 * HOUR)), 'an aggressive bot is sometimes marked');
  // A mark never outlasts MARK_HOURS past the moment it was drawn.
  const b = bots.find(b => aggressionOf(b) > .5)!;
  const now = raidsFrom(b) + 500 * HOUR;
  if (botMarked(b, now)) assert.ok(botMarkedUntil(b, now) <= now + MARK_HOURS * HOUR);
  assert.ok(botInfamy(b, now) >= 0);
});

test('the Vault takes 1% (at least 1) and gives back for free', () => {
  const s = shadeAt(20);
  s.purse = 1000;
  assert.equal(deposit(s, 1000, T0), null);
  assert.equal(s.vault, 990); assert.equal(s.purse, 0);
  s.purse = 50; deposit(s, 50, T0);
  assert.equal(s.vault, 1039);
  assert.equal(withdraw(s, 2000), null);
  assert.equal(s.purse, 1039); assert.equal(s.vault, 0);
});
