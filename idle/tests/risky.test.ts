import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleShade } from '../src/rules/build.ts';
import { steadiness } from '../src/rules/combat.ts';
import { pointsAt } from '../src/rules/curve.ts';
import { enemies } from '../src/rules/enemies.ts';
import { advance, DANGER, fallChance, FALL_FULL, FALL_MAX, FALL_MIN, huntInfo, QUICK_KILLS, shadeHunt, SHORE_SECONDS, startHunt, STEADY_CUT, stopHunt } from '../src/rules/farm.ts';
import { combatOf, newShade, spendByPreset, type Shade } from '../src/rules/shade.ts';

const T0 = Date.UTC(2026, 10, 30, 12);

function level5(): Shade {
  const s = newShade('Test', 'blade', T0, 7);
  s.level = 5; s.unspent = pointsAt(5); spendByPreset(s, 'blade');
  s.equip = { weapon: 'sword@1', armor: 'leather@1', shield: null, charm: null };
  return s;
}
const riskyFor = (s: Shade) => enemies.find(e => huntInfo(combatOf(s), e).risky)!;

test('every enemy past the danger line is a risky hunt, never a locked one', () => {
  const s = level5();
  for (const e of enemies) {
    const info = huntInfo(combatOf(s), e);
    assert.equal(info.risky, info.hurtShare > DANGER, e.id);
    assert.equal(info.dangerous, info.risky, e.id);
    assert.equal(info.fall > 0, info.risky, e.id);
  }
  assert.ok(riskyFor(s), 'a level-5 blade has a risky target');
  assert.equal(fallChance(DANGER), .02);
  assert.equal(fallChance(FALL_FULL), .25);
  assert.ok(fallChance(1.5) > .25 && fallChance(1.5) < fallChance(2));
  assert.equal(fallChance(50), FALL_MAX);
});

test("GIVEN a risky hunt WHEN the shade falls THEN the run's obols and items are lost, XP stays and it wakes on the shore", () => {
  const s = level5();
  s.purse = 1000;
  s.pack['scrap.bronze'] = 3;
  const enemy = riskyFor(s);
  assert.equal(startHunt(s, enemy, T0), null);
  assert.deepEqual(s.run, { gold: 0, drops: {} });
  const xp = s.totalXp;
  const report = advance(s, 6 * 3600, T0 + 6 * 3600e3);
  assert.ok(report.fell, 'six hours at a few percent per kill ends in a fall');
  assert.equal(s.hunt, null);
  assert.equal(s.run, null);
  assert.equal(s.purse, 1000, 'every obol the run won is gone');
  assert.equal(s.pack['scrap.bronze'], 3, 'items from before the run stay');
  assert.equal(Object.keys(s.pack).length, 1, 'items won on the run are gone');
  assert.equal(s.totalXp - xp, report.xp, 'XP is kept');
  assert.equal(s.log[0]!.kind, 'fall');
  assert.ok(s.shore! > T0 && s.shore! <= T0 + 6 * 3600e3 + SHORE_SECONDS * 1000);
  assert.match(startHunt(s, enemy, s.shore! - 1)!, /shore/);
  assert.equal(startHunt(s, enemies[0]!, s.shore!), null);
});

test('stopping a risky hunt keeps what it won', () => {
  const s = level5();
  const enemy = riskyFor(s);
  const info = huntInfo(combatOf(s), enemy);
  // Find a roll that survives the first kill.
  for (let seed = 1; ; seed++) {
    s.rng = seed;
    startHunt(s, enemy, T0);
    advance(s, info.cycle + .01, T0 + info.cycle * 1000);
    if (s.hunt) break;
  }
  assert.ok(s.run!.gold > 0);
  const purse = s.purse;
  stopHunt(s);
  assert.equal(s.run, null);
  assert.equal(s.purse, purse);
});

test('risky kills pay a premium so the risk is worth taking', () => {
  const s = level5();
  const safe = Math.max(...enemies.map(e => huntInfo(combatOf(s), e)).filter(i => !i.dangerous).map(i => i.xpPerHour));
  assert.ok(huntInfo(combatOf(s), riskyFor(s)).xpPerHour > safe * 1.2);
});

test('Defence heals faster between hunt kills, so a Blade build keeps up with a glass cannon on safe hunts', async () => {
  const { combatant, DEF_MEND } = await import('../src/rules/combat.ts');
  const { huntInfo, REST_RATE } = await import('../src/rules/farm.ts');
  const { enemies } = await import('../src/rules/enemies.ts');
  const gear = { weapon: 'sword@3', shield: 'round@3', armor: 'leather@3', charm: null };
  const glass = combatant(40, { a: 25, s: 25, d: 1, r: 1, m: 1 }, gear);
  const blade = combatant(40, { a: 17, s: 17, d: 15, r: 1, m: 1 }, gear);
  assert.equal(blade.mend, 1 + DEF_MEND * 15);
  const foe = enemies.find(e => e.id === 'cultist')!;
  const info = huntInfo(blade, foe);
  assert.ok(Math.abs(info.rest - info.hurt / (REST_RATE * blade.mend! * blade.hp)) < 1e-9);
  const best = (me: typeof glass) => Math.max(...enemies.filter(e => !e.slayer && e.level <= 50)
    .map(e => huntInfo(me, e)).filter(h => !h.risky).map(h => h.xpPerHour));
  assert.ok(best(blade) >= best(glass), `Blade ${best(blade)} XP/h vs glass cannon ${best(glass)}`);
});

/** A blade of `level` with `share` of its points in Defence and the rest split between Attack and Strength. */
function steadyBlade(level: number, share: number): Shade {
  const s = sampleShade('Test', level, 'blade');
  const d = Math.round(pointsAt(level) * share), rest = pointsAt(level) - d;
  s.stats = { a: 1 + Math.floor(rest / 2), s: 1 + Math.ceil(rest / 2), d: 1 + d, r: 1, m: 1 };
  s.kills = QUICK_KILLS;
  return s;
}

test('GIVEN equal levels WHEN Defence is higher THEN the fall chance is lower', () => {
  for (const [level, id] of [[40, 'thrall'], [40, 'duelist'], [62, 'warden']] as const) {
    const enemy = enemies.find(e => e.id === id)!;
    const [light, sturdy] = [.1, .4].map(share => shadeHunt(steadyBlade(level, share), enemy));
    assert.ok(light!.risky && sturdy!.risky, id);
    assert.ok(sturdy!.fall < light!.fall, `${id}: ${sturdy!.fall} against ${light!.fall}`);
    assert.ok(sturdy!.eased > light!.eased && light!.eased > 0, id);
  }
});

test('steadiness is full at trained Defence half the level, floors at 1% and leaves safe hunts alone', () => {
  assert.equal(steadiness({ d: 1 }, 1), 0, 'the starting point alone steadies nothing');
  assert.equal(steadiness({ d: 11 }, 40), .5);
  assert.equal(steadiness({ d: 21 }, 40), 1);
  assert.equal(steadiness({ d: 99 }, 40), 1);
  assert.equal(fallChance(FALL_FULL, 1), .25 * (1 - STEADY_CUT));
  assert.equal(fallChance(DANGER, 1), FALL_MIN);
  const s = steadyBlade(40, .4);
  for (const e of enemies) {
    const info = shadeHunt(s, e);
    if (!info.risky) assert.deepEqual([info.fall, info.eased], [0, 0], e.id);
    else assert.ok(info.fall >= FALL_MIN, e.id);
  }
});
