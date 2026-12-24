// The Catacombs in Lanternfall: Energy, the save, pay and the record.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import {
  boonOffers, DELVE_COST, enterDoor, finishRoom, leave, takeBoon, type CatacombSim, type Run
} from '../src/rules/catacombs.ts';
import { pointsAt, xpToNext } from '../src/rules/curve.ts';
import { beginDelve, cantDelve, collectScrap, dungeonLock, resumeDelve, stepDelve, type Delve } from '../src/rules/delve.ts';
import { claimDailyEnergy, DAILY_ENERGY, ENERGY_HOURS, ENERGY_MAX, pkState } from '../src/rules/energy.ts';
import { marked } from '../src/rules/pk.ts';
import { exportCode, importCode } from '../src/rules/saveCode.ts';
import { look, news, seenNow } from '../src/rules/seen.ts';
import { newShade, PACK_SLOTS, spendByPreset, STACK, type Shade } from '../src/rules/shade.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as CatacombSim;
const HOUR = 3600000, T0 = Date.UTC(2026, 0, 1);

function shadeOf(level = 20, seed = 5): Shade {
  const s = newShade('Delver', 'blade', T0, seed);
  s.level = level;
  s.unspent = pointsAt(level);
  spendByPreset(s, 'blade');
  s.equip = { weapon: 'sword@3', shield: 'round@3', armor: 'mail@3', head: null, charm: null };
  return s;
}
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** The next step of the saved run, taken as the screens take it. */
function step(s: Shade, change: (run: Run) => void, now = T0) {
  const next = copy(s.delve!) as Delve;
  change(next);
  return stepDelve(s, next, now);
}
function onward(s: Shade) {
  const run = s.delve!;
  if (run.phase === 'doors') return step(s, r => { enterDoor(r, 0); });
  if (run.phase === 'boon') return step(s, r => { takeBoon(r, 0); });
  return step(s, r => { finishRoom(r, s.delve!.champion, sim); });
}
const playOut = (s: Shade) => { while (s.delve!.phase !== 'over') assert.equal(onward(s), null); };

test('a run costs its Energy once and does not Bloodmark', () => {
  const s = shadeOf();
  assert.equal(beginDelve(s, 1, T0), null);
  assert.equal(pkState(s, T0).energy, ENERGY_MAX - DELVE_COST);
  assert.equal(s.pk!.energyAt, T0, 'spending from a full bar starts the clock');
  assert.match(beginDelve(s, 1, T0)!, /already down there/);
  assert.equal(s.pk!.energy, ENERGY_MAX - DELVE_COST);
  assert.equal(marked(s, T0), false);
  assert.equal(s.pk!.attacked, false);
  assert.equal(pkState(s, T0 + ENERGY_HOURS * HOUR).energy, ENERGY_MAX - DELVE_COST + 1);
});

test('without the Energy, the level or the dungeon before, nothing is spent', () => {
  const low = shadeOf(4);
  assert.match(beginDelve(low, 1, T0)!, /level 5/);
  const s = shadeOf();
  assert.match(beginDelve(s, 2, T0)!, /Clear The Flooded Stair/);
  pkState(s, T0).energy = DELVE_COST - 1;
  assert.match(beginDelve(s, 1, T0)!, /Energy/);
  assert.equal(s.pk!.energy, DELVE_COST - 1);
  assert.equal(s.delve, undefined);
  assert.equal(low.delve, undefined);
  s.catacombs = { cleared: [1], best: [5, 0, 0], runs: 1 };
  assert.equal(dungeonLock(s, 2), null);
});

test('the build is frozen at the top of the stair', () => {
  const s = shadeOf();
  beginDelve(s, 1, T0);
  const worn = copy(s.delve!.champion);
  s.equip.weapon = null;
  s.level = 60;
  playOut(s);
  assert.deepEqual(copy(s.delve!.champion), worn);
  assert.equal(s.delve!.level, 20);
});

test('a run pays once, whether it is cleared, lost or walked out of', () => {
  const ends = new Set<string>();
  for (let seed = 1; seed <= 12 && ends.size < 2; seed++) {
    const s = shadeOf(20, seed);
    beginDelve(s, 1, T0);
    const before = { purse: s.purse, xp: s.totalXp };
    playOut(s);
    const run = s.delve!;
    ends.add(run.end!);
    assert.equal(s.purse, before.purse + run.gold);
    assert.equal(s.totalXp, before.xp + run.xp);
    assert.equal(run.paid, true);
    assert.equal(s.pack['scrap.2'], run.end === 'cleared' ? 12 : undefined);
    assert.equal(s.catacombs!.best[0], run.end === 'fell' ? run.room - 1 : run.room);
    assert.deepEqual(s.catacombs!.cleared, run.end === 'cleared' ? [1] : []);
    assert.match(stepDelve(s, copy(run), T0)!, /already/);
    assert.equal(s.purse, before.purse + run.gold);
  }
  // A shade with no gear falls, keeping half the obols.
  const weak = shadeOf(20, 3);
  weak.equip = { weapon: null, shield: null, armor: null, head: null, charm: null };
  beginDelve(weak, 1, T0);
  const had = weak.purse;
  playOut(weak);
  assert.equal(weak.delve!.end, 'fell');
  assert.equal(weak.purse, had + weak.delve!.gold);

  const out = shadeOf();
  beginDelve(out, 1, T0);
  onward(out); onward(out);
  if (out.delve!.phase === 'boon') onward(out);
  const banked = { ...out.delve! };
  const purse = out.purse;
  const stale = copy(out.delve!);
  leave(stale);
  assert.equal(stepDelve(out, stale, T0), null);
  assert.equal(out.purse, purse + banked.gold);
  assert.equal(out.pack['scrap.2'], undefined);
  assert.match(stepDelve(out, stale, T0)!, /already/, 'a second tap pays nothing');
  assert.equal(out.purse, purse + banked.gold);
  assert.ok(banked.xp > 0 && banked.xp < xpToNext(20));
});

test('a full Pack holds clear rewards at the stair until collected once', () => {
  const s = shadeOf();
  s.pack['scrap.1'] = PACK_SLOTS * STACK;
  beginDelve(s, 1, T0);
  playOut(s);
  assert.equal(s.delve!.end, 'cleared');
  const restored = copy(s);
  assert.equal(restored.catacombs!.waiting![1], 12);
  assert.match(collectScrap(restored, 1, T0)!, /Pack/);
  delete restored.pack['scrap.1'];
  assert.equal(collectScrap(restored, 1, T0), null);
  assert.match(collectScrap(restored, 1, T0)!, /No materials/);
  assert.equal(restored.pack['scrap.2'], 12);
});

test('a reload in any phase goes on with the same run', () => {
  const played = shadeOf();
  beginDelve(played, 1, T0);
  let reloaded = copy(played);
  const seen = new Set<string>();
  while (played.delve!.phase !== 'over') {
    seen.add(played.delve!.phase);
    reloaded = copy(reloaded);
    // A room left mid-fight fights itself; the other phases carry on where they were.
    if (reloaded.delve!.phase === 'fight') {
      assert.ok(resumeDelve(reloaded, sim, T0));
      assert.equal(resumeDelve(reloaded, sim, T0), null);
    } else {
      assert.equal(resumeDelve(reloaded, sim, T0), null);
      assert.equal(onward(reloaded), null);
    }
    onward(played);
    assert.deepEqual(copy(reloaded.delve), copy(played.delve));
  }
  assert.ok(seen.has('doors') && seen.has('fight'));
  assert.equal(reloaded.purse, played.purse);
  assert.equal(reloaded.totalXp, played.totalXp);
});

test('a stale step can not take a boon or a room twice', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = shadeOf(20, seed);
    beginDelve(s, 1, T0);
    onward(s);
    const fighting = copy(s.delve!);
    onward(s);
    if (s.delve!.phase !== 'boon') continue;
    const offered = boonOffers(s.delve!).length;
    onward(s);
    finishRoom(fighting, fighting.champion, sim);
    assert.match(stepDelve(s, fighting, T0)!, /already/);
    assert.equal(s.delve!.boons.length, 1);
    assert.equal(offered, 3);
    return;
  }
  assert.fail('no seed offered a boon after the first room');
});

test('old saves have no run, and a save code carries one', () => {
  const s = shadeOf();
  delete s.pk;
  assert.equal(s.delve, undefined);
  assert.equal(cantDelve(s, 1, T0), null);
  beginDelve(s, 1, T0);
  onward(s);
  const moved = importCode(exportCode(s)) as Shade;
  assert.deepEqual(moved.delve, copy(s.delve));
  assert.ok(resumeDelve(moved, sim, T0));
});

test('the daily Energy bonus still comes, and buys a run from an empty bar', () => {
  const s = shadeOf();
  claimDailyEnergy(s, T0);
  pkState(s, T0).energy = 0;
  assert.equal(claimDailyEnergy(s, T0 + 24 * HOUR), DAILY_ENERGY);
  s.pk!.energy = DAILY_ENERGY;
  assert.equal(beginDelve(s, 1, T0 + 24 * HOUR), null);
});

test('a full Energy bar marks the Catacombs until you look', () => {
  const s = shadeOf();
  s.seen = seenNow(s);
  assert.equal(news(s, T0).catacombs, true);
  s.seen = look(s, 'catacombs')!;
  assert.equal(news(s, T0).catacombs, false);
  beginDelve(s, 1, T0);
  s.seen = look(s, 'hunt') ?? s.seen;
  assert.equal(s.seen.delve, undefined);
  s.delve = null;
  assert.equal(news(s, T0).catacombs, false, 'not full');
  assert.equal(news(s, T0 + 6 * HOUR).catacombs, true);
  const young = shadeOf(4);
  young.seen = seenNow(young);
  assert.equal(news(young, T0).catacombs, false);
});
