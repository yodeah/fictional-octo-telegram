// PK in the Gloam (rules/pk.ts): energy, Bloodmark, protection, brackets, gold and the Vault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { aggressionOf, botAt, botInfamy, makeBots, raidsFrom } from '../src/rules/bots.ts';
import { lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { xpToNext } from '../src/rules/curve.ts';
import type { PkState } from '../src/rules/shade.ts';
import { runBout, type SimApi } from '../src/rules/arena/index.ts';
import {
  attackSeed, botFighter, botGoldTaken, gloamTargets, botMarked, botMarkedUntil, botProtected, botPurse, bracket, deposit, factor, failedAttack,
  goldTaken, inRange, marked, pkInfamy, pkState, pkXp, resolveAttack, shadeProtected, swornCut, withdraw, MARK_HOURS, ENERGY_MAX, energyIn, claimDailyEnergy, DAILY_ENERGY
} from '../src/rules/pk.ts';

import { spendEnergy } from '../src/rules/energy.ts';
import { allLikelyToBeatYou, inOrder, rankRivals, trialBout, trialCount, trialSlots } from '../src/rules/odds.ts';
import { swornCandidates, swornFighter, swornFor } from '../src/rules/ladder.ts';
import { withBoons } from '../src/rules/boons.ts';
import { hash } from '../src/rules/rng.ts';

const HOUR = 3600000, T0 = Date.UTC(2026, 10, 28, 12);
const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;
const shadeAt = (level: number) => { const s = sampleShade('Hunter', level, 'blade', 7); s.created = T0 - 100 * HOUR; s.purse = 10000; return s; };

test('brackets, factors and rewards follow the plan table at CL 50', () => {
  assert.equal(bracket(30), 4); assert.equal(bracket(50), 5); assert.equal(bracket(100), 10);
  assert.equal(factor(50, 60), 1.5); assert.equal(factor(50, 50), 1); assert.equal(factor(50, 52), 1.2);
  assert.ok(inRange(50, 50) && inRange(50, 100)); assert.ok(!inRange(50, 49), 'nobody below your level');
  assert.equal(pkInfamy(50, 60), 15); assert.equal(pkInfamy(50, 50), 10);
});

test('a win pays a share of your own level, and a far stronger target counts only two brackets up', () => {
  assert.equal(pkXp(10, 10), Math.round(.3 * xpToNext(10)));
  assert.equal(pkXp(10, 14), Math.round(.3 * xpToNext(14) * factor(10, 14)));
  assert.equal(pkXp(10, 56), Math.round(.3 * xpToNext(18) * 1.5));
  assert.ok(pkXp(10, 56) < 2 * xpToNext(10), 'no skipping ahead on a far stronger target');
});

test('gold taken is capped and 2.5× when marked', () => {
  assert.equal(goldTaken(35000, 48, false), 3500);
  assert.equal(goldTaken(35000, 48, true), 8750);
  assert.equal(goldTaken(72600, 50, false), 5000);
  assert.equal(failedAttack(10000, 30), 500);
  assert.equal(failedAttack(100000, 30), 3000);
});

test('the first visit each UTC day adds 2 Energy, above the cap, and spending it brings you back down', () => {
  const s = shadeAt(40);
  const day = 24 * HOUR, d0 = Math.floor(T0 / day) * day;
  assert.equal(claimDailyEnergy(s, d0), 0, 'the first day only starts the clock');
  assert.equal(claimDailyEnergy(s, d0 + day), DAILY_ENERGY);
  assert.equal(pkState(s, d0 + day).energy, ENERGY_MAX + DAILY_ENERGY);
  assert.equal(claimDailyEnergy(s, d0 + day + HOUR), 0, 'once a day');
  assert.equal(pkState(s, d0 + day + 50 * HOUR).energy, ENERGY_MAX + DAILY_ENERGY, 'the bonus is not trimmed');
  s.pk!.energy = 2; s.pk!.energyAt = d0 + 2 * day;
  assert.equal(claimDailyEnergy(s, d0 + 2 * day), DAILY_ENERGY);
  assert.equal(s.pk!.energy, 4);
});

test('GIVEN a point on its way WHEN the daily bonus is claimed THEN the wait for it goes on', () => {
  const s = shadeAt(40);
  const day = 24 * HOUR, d1 = (Math.floor(T0 / day) + 1) * day;
  Object.assign(pkState(s, T0), { energy: 1, energyAt: d1 - 2 * HOUR, bonusDay: d1 / day - 1 });
  assert.equal(claimDailyEnergy(s, d1), DAILY_ENERGY);
  assert.equal(energyIn(s, d1), HOUR);
  assert.equal(pkState(s, d1 + HOUR).energy, 1 + DAILY_ENERGY + 1);
  // A bonus that fills the bar stops the clock, and the next point spent starts it again.
  Object.assign(s.pk!, { energy: 5, energyAt: d1 + 22 * HOUR });
  assert.equal(claimDailyEnergy(s, d1 + day), DAILY_ENERGY);
  assert.equal(energyIn(s, d1 + day), 0);
  assert.ok(spendEnergy(s, 2, d1 + 30 * HOUR));
  assert.equal(energyIn(s, d1 + 30 * HOUR), 3 * HOUR);
});

test('energy returns one point every 3 h, stops at 6 and wastes nothing it can not hold', () => {
  const s = shadeAt(40);
  assert.equal(pkState(s, T0).energy, ENERGY_MAX);
  s.pk!.energy = 1; s.pk!.energyAt = T0;
  assert.equal(pkState(s, T0 + 2.9 * HOUR).energy, 1);
  assert.equal(pkState(s, T0 + 3 * HOUR).energy, 2);
  assert.equal(energyIn(s, T0 + 4 * HOUR), 2 * HOUR, 'the timer keeps its place');
  assert.equal(pkState(s, T0 + 100 * HOUR).energy, ENERGY_MAX);
  assert.equal(energyIn(s, T0 + 100 * HOUR), 0);
});

test('a save from the daily grudges keeps what was left as energy', () => {
  const s = shadeAt(40);
  s.pk = { grudges: 2, day: 1, markedUntil: 0, attacked: false, n: 0, won: 0, lost: 0, taken: 0, robbed: {} } as unknown as PkState;
  assert.equal(pkState(s, T0).energy, 2);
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

test('an attack spends energy, marks you 12 h and applies the bout; Vault refuses the marked', () => {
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
  assert.equal(s.pk!.energy, ENERGY_MAX - 1);
  assert.ok(marked(s, now + 11.9 * HOUR) && !marked(s, now + 12.1 * HOUR));
  assert.notEqual(attackSeed(s), seed, 'the next attack draws a new seed');
  if (winner === 0) {
    assert.ok(r.gold > 0 && s.purse === before.purse + r.gold && s.totalXp > before.totalXp && s.infamy! > 0);
    assert.ok(botPurse(target, now, s.pk!.robbed[target.bot.id]) === 0, 'a robbed bot starts again from zero');
  } else if (winner === 1) assert.equal(s.purse, before.purse - failedAttack(before.purse, combatLevel(s.stats)));
  assert.equal(deposit(s, 1000, now), 'The Vault refuses a Bloodmarked shade.');
  for (let i = 0; i < ENERGY_MAX - 1; i++) resolveAttack(s, target.bot, 1, now);
  assert.equal(s.pk!.energy, 0);
  assert.ok(typeof resolveAttack(s, target.bot, 0, now) === 'string', 'no energy left');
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

test('attacking with bonus Energy above the cap spends one point and keeps the rest', () => {
  const s = shadeAt(40);
  const bots = makeBots(s.seed, s.created);
  const now = T0;
  const target = bots.map(b => botAt(b, now)).find(v => v && !botProtected(v, now) && inRange(combatLevel(s.stats), v.cl))!;
  pkState(s, now);
  s.pk!.energy = ENERGY_MAX + DAILY_ENERGY;
  const r = resolveAttack(s, target.bot, 0, now);
  assert.ok(typeof r !== 'string', String(r));
  assert.equal(s.pk!.energy, ENERGY_MAX + DAILY_ENERGY - 1);
  assert.equal(pkState(s, now + HOUR).energy, ENERGY_MAX + DAILY_ENERGY - 1, 'still above the cap, nothing trimmed');
  assert.equal(energyIn(s, now + HOUR), 0, 'no timer runs while at or above the cap');
});

test('GIVEN the bot world WHEN the Gloam lists targets THEN the nearest shades show with some marked ones', () => {
  let seen = 0;
  for (const level of [12, 20, 30]) for (let seed = 1; seed <= 5; seed++) for (let q = 0; q < 4; q++) {
    const now = T0 + q * 6 * HOUR, bots = makeBots(seed, now - 100 * HOUR);
    const myCL = combatLevel(shadeAt(level).stats);
    const list = gloamTargets(bots, now, myCL, {});
    const levels = bots.map(b => botAt(b, now)).filter(v => v && !botProtected(v, now) && inRange(myCL, v.cl)).map(v => v!.cl);
    assert.equal(list.length, Math.min(12, levels.length));
    assert.equal(new Set(list.map(t => t.v.bot.id)).size, list.length, 'no duplicates');
    assert.ok(list.filter(t => t.marked).length <= list.length / 3, `marked at level ${level}, seed ${seed}`);
    assert.equal(list[0]!.v.cl, Math.min(...levels), 'the nearest shade is in it');
    assert.deepEqual(list.map(t => t.v.cl), list.map(t => t.v.cl).sort((a, b) => a - b));
    seen += list.filter(t => t.marked).length;
  }
  assert.ok(seen > 0, 'marked shades still appear');
});

test('a Bloodmarked rival pays more, in the list and in the bout', () => {
  assert.equal(botGoldTaken(10000, 40, false), 1000);
  assert.equal(botGoldTaken(10000, 40, true), 1500);
  assert.equal(botGoldTaken(100000, 40, true), 6000);
  const bots = makeBots(1, T0 - 100 * HOUR);
  const myCL = combatLevel(shadeAt(20).stats);
  const t = gloamTargets(bots, T0, myCL, {}).find(x => x.marked && x.purse > 100)!;
  const out = resolveAttack(shadeAt(20), t.v.bot, 0, T0);
  assert.ok(typeof out !== 'string');
  assert.equal(out.gold, botGoldTaken(t.purse, t.v.cl, true));
  assert.ok(out.gold > goldTaken(t.purse, t.v.cl, false));
});

test('GIVEN a 2v2 target WHEN attacked or practised THEN both use the same line-up', () => {
  const s = shadeAt(30), bots = makeBots(s.seed, s.created), myCL = combatLevel(s.stats);
  const v = gloamTargets(bots, T0, myCL, {})[0]!.v;
  const ally = swornFighter(swornCandidates(bots, T0, myCL).find(b => b.id !== v.bot.id)!, T0)!;
  const slots = trialSlots(s, v, ally);
  assert.deepEqual(slots.map(x => x.team), [0, 0, 1, 1]);
  assert.deepEqual(slots.map(x => x.name), [s.name, ally.name, v.bot.name, swornFor(v.bot.name, v.level, s.seed).name]);
  assert.equal(trialSlots(s, v).length, 2, 'alone stays 1v1');
  const seed = hash(`${s.seed}:odds:${v.bot.id}:0`) >>> 0;
  assert.equal(trialBout(sim, s, v, 0, ally), runBout(sim, withBoons(slots, seed), seed, v.hunting.zone) === 0);
  assert.equal(trialCount(ally), 4); assert.equal(trialCount(null), 8);
});

test('a 2v2 win pays 60% of the obols and the same XP and Infamy', () => {
  const bots = makeBots(1, T0 - 100 * HOUR);
  const myCL = combatLevel(shadeAt(20).stats);
  const t = gloamTargets(bots, T0, myCL, {}).find(x => x.purse > 100)!;
  const alone = resolveAttack(shadeAt(20), t.v.bot, 0, T0), both = shadeAt(20);
  const out = resolveAttack(both, t.v.bot, 0, T0, true);
  assert.ok(typeof alone !== 'string' && typeof out !== 'string');
  assert.equal(out.gold, swornCut(alone.gold));
  assert.equal(out.gold, Math.floor(alone.gold * .6));
  assert.deepEqual([out.xp, out.infamy], [alone.xp, alone.infamy]);
  assert.equal(both.purse, 10000 + out.gold);
  assert.equal(both.pk!.taken, out.gold);
});

test('the Gloam lists the best expected take first, breaking ties by XP', () => {
  const r = (id: number, wins: number, gold: number, xp = 100) => ({ id, wins, gold, xp });
  // A sure small purse beats a rich long shot once losing costs obols.
  const rivals = [r(1, 1, 1000), r(2, 8, 100), r(3, 4, 400), r(4, 0, 5000)];
  assert.deepEqual(rankRivals(rivals, 8, 200), [2, 3, 1, 4]);
  assert.deepEqual(rankRivals(rivals, 8, 0), [3, 1, 2, 4], 'with nothing to lose the long shot climbs');
  assert.deepEqual(rankRivals([r(1, 4, 100, 50), r(2, 4, 100, 90)], 8, 10), [2, 1]);
  assert.deepEqual(rankRivals([r(1, 0, 0, 900), r(2, 8, 0, 100)], 8, 0), [2, 1], 'empty purses: the one you can beat leads');
});

test('the Gloam warns when every rival is likely to beat you', () => {
  const r = (wins: number) => ({ id: wins, wins, gold: 10, xp: 10 });
  assert.ok(allLikelyToBeatYou([r(0), r(2)], 8));
  assert.ok(!allLikelyToBeatYou([r(0), r(3)], 8));
  assert.ok(allLikelyToBeatYou([r(1)], 4));
  assert.ok(!allLikelyToBeatYou([r(2)], 4));
  assert.ok(!allLikelyToBeatYou([], 8));
});

test('a settled Gloam order holds, with newcomers after it', () => {
  assert.deepEqual(inOrder([1, 2, 3, 4], [3, 1], n => n), [3, 1, 2, 4]);
  assert.deepEqual(inOrder([1, 2], [], n => n), [1, 2]);
});
