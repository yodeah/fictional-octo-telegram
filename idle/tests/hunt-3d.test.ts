// The game's hunts in 3D: who stands in for whom, a bout that fits the kill, and the page that plays it (public/engine/hunt-3d.js) on the real models and rules.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { SolidHunt, HuntStage } from '../src/adapters/huntStage.ts';
import { huntClock, playHunt } from '../src/fight/hitStop.ts';
import { defaultAppearance } from '../src/rules/appearance.ts';
import { sampleShade } from '../src/rules/build.ts';
import { enemies, enemyById } from '../src/rules/enemies.ts';
import { foes, huntFigures, metals, type FigureMan, type FigureShape, type FigureWeapon, type HuntFigures } from '../src/rules/figures.ts';
import { MAX_TIER } from '../src/rules/gear.ts';
import { boutTime, planSolid, SOLID_RATE, type HuntTrial, type Lives } from '../src/rules/huntBout.ts';
import { browser, chip } from './showcase-harness.ts';

const shade = (equip: object = {}, appearance: object = {}) => {
  const one = sampleShade('Lucan', 5, 'blade');
  Object.assign(one.equip, { weapon: 'sword@1', reserve: null, shield: null, armor: null, head: null }, equip);
  one.appearance = { ...defaultAppearance, ...appearance };
  return one;
};
const goblin = enemyById('shade')!;

test('GIVEN a shade with a sword WHEN his hunt is cast in 3D THEN he keeps his colors, shield and clothes, and every enemy of the game has a fighter', () => {
  const bare = huntFigures(shade(), goblin, false)!;
  assert.deepEqual(bare, {
    hero: { name: 'Lucan', weapon: 'sword', shield: 'none', hair: 'cropped', paint: { skin: '#ab704c', hair: '#241923', metal: metals[0] }, torso: false, arms: false, feet: false, head: false },
    foe: { man: 'goblin', name: 'Restless Shade' }
  });
  const clad = huntFigures(shade({ shield: 'buckler@1', armor: 'leather@1', head: 'hood@1' }, { hair: 'Shaved' }), goblin, false)!.hero;
  assert.deepEqual([clad.shield, clad.torso, clad.arms, clad.feet, clad.head, clad.hair], ['astrid', true, true, true, true, 'bald']);
  assert.equal(huntFigures(shade({ shield: 'tower@1' }, { hair: 'Braided' }), goblin, false)!.hero.shield, 'varro');
  for (const enemy of enemies) assert.ok(huntFigures(shade(), enemy, false), enemy.name);
  assert.deepEqual(Object.keys(foes).sort(), enemies.map(e => e.id).sort());
});

test('GIVEN a shade nobody has modelled yet WHEN his hunt is cast THEN it stays in 2D, and the weapon that does the killing decides', () => {
  assert.equal(huntFigures(shade({ weapon: 'sling@1' }), goblin, false), null);
  assert.equal(huntFigures(shade(), { ...goblin, id: 'nobody' }, false), null);
  const both = shade({ weapon: 'sling@1', reserve: 'axe@1' });
  assert.equal(huntFigures(both, goblin, false), null);
  assert.equal(huntFigures(both, goblin, true)!.hero.weapon, 'axe');
  // A named blade is the kind of weapon it is made from.
  assert.equal(huntFigures(shade({ weapon: 'widow@1' }), goblin, false)!.hero.weapon, 'sword');
  delete both.appearance;
  assert.equal(huntFigures(both, goblin, true)!.hero.hair, 'cropped');
});

test('GIVEN a woman or a nonbinary shade WHEN the hunt is cast THEN each has a body of their own, and all else is as for a man', () => {
  const look = (gender: string) => huntFigures(shade({ weapon: 'spear@2', armor: 'leather@1' }, { gender, hair: 'Braided' }), goblin, false)!.hero, man = look('Man');
  assert.ok(!('body' in man));
  assert.deepEqual(look('Woman'), { ...man, body: 'woman' });
  assert.deepEqual(look('Nonbinary'), { ...man, body: 'between' });
});

test('GIVEN empty hands WHEN the hunt is cast THEN the shade boxes, without a metal to show, in every body', () => {
  for (const gender of ['Man', 'Woman', 'Nonbinary']) {
    const { hero } = huntFigures(shade({ weapon: null }, { gender }), goblin, false)!;
    assert.equal(hero.weapon, 'fists');
    assert.ok(!('metal' in hero.paint) && !('shape' in hero));
  }
  // Nothing in the second hand either, when that would have hit harder.
  assert.equal(huntFigures(shade({ reserve: null }), goblin, true)!.hero.weapon, 'fists');
});

test('GIVEN a weapon made of others’ pieces WHEN its hunt is cast THEN it has the moves it is fought with, its own shape and the metal of its tier', () => {
  const held = (weapon: string) => { const { weapon: moves, shape, paint } = huntFigures(shade({ weapon }), goblin, false)!.hero; return [moves, shape, paint.metal]; };
  assert.deepEqual(held('spear@1'), ['knight', 'spear', metals[0]]);
  assert.deepEqual(held('mace@3'), ['axe', 'mace', metals[2]]);
  assert.deepEqual(held('greatsword@8'), ['knight', undefined, metals[7]]);
  for (const bow of ['bow@4', 'longbow@4']) assert.deepEqual(held(bow), ['bow', undefined, metals[3]], bow);
  // Whatever does magic is carried as a staff.
  for (const staff of ['staff@2', 'reedwand@2', 'cinderstaff@2']) assert.deepEqual(held(staff), ['wizard', undefined, metals[1]], staff);
  assert.equal(metals.length, MAX_TIER);
});

/** Plays a plan to its end, however often it yields. */
function planned(start: (seed: number, life: Lives) => HuntTrial, seed: number, ttk: number, hurt = .4) {
  for (const work = planSolid(start, seed, ttk, hurt); ;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

test('GIVEN trials with known blows WHEN a bout is planned THEN the enemy’s life ends with the blow nearest the kill, and another seed is tried only if none is near', () => {
  const seeds: number[] = [];
  const trial = (blows: Record<number, [number, number][]>) => (seed: number): HuntTrial => {
    seeds.push(seed);
    let steps = 0;
    return {
      get time() { return steps / 10; },
      get lost() { return [this.time * 2, (blows[seed] ?? []).filter(([at]) => at <= this.time).at(-1)?.[1] ?? 0]; },
      step: () => { steps++; return 0; }
    };
  };
  // 5.2 s and 30 of his life are nearest to five seconds. The shade loses 40% of his.
  assert.deepEqual(planned(trial({ 7: [[2, 12], [5.2, 30.5], [5.7, 41]] }), 7, 5), { seed: 7, life: [Math.ceil(10.4 / .4), 30], kill: 5.2 });
  assert.deepEqual(seeds.splice(0), [7]);
  // Nothing near in the first two: the third has it. What heals him back does not count twice.
  assert.equal(planned(trial({ 1: [[1, 9]], 2: [[9, 9]], 3: [[2, 9], [3, 4], [4, 8], [4.9, 20]] }), 1, 5)!.seed, 3);
  assert.deepEqual(seeds.splice(0), [1, 2, 3]);
  // Never near: the nearest of all of them. Never a blow: nothing.
  assert.equal(planned(trial({ 2: [[8, 9]] }), 1, 5)!.kill, 8);
  assert.equal(planned(trial({}), 1, 5), null);
  assert.equal(planned(() => ({ time: 99, lost: [], step: () => 0 }), 1, 5), null);
});

test('GIVEN a kill in 3D WHEN the bout is timed THEN it never runs faster than blows may look, and begins later instead', () => {
  assert.equal(boutTime(0, 4, 8, SOLID_RATE), 8 - 4 * 1.15);
  assert.equal(boutTime(4, 4, 8, SOLID_RATE), 8);
  assert.equal(boutTime(0, 10, 5, SOLID_RATE), 0);
});

const at = browser({ gl: chip().gl, width: 360 });
at.run('hunt-3d');
const stage = at.scope.HadesHunt3D as HuntStage;
const figures = (man: FigureMan, weapon: FigureWeapon = 'sword', shield: 'varro' | 'astrid' | 'none' = 'astrid', shape?: FigureShape): HuntFigures => ({
  hero: { name: 'Lucan', weapon, ...shape && { shape }, shield, hair: 'cropped', paint: { skin: '#edc3a4', hair: '#c9c3b8', metal: '#c8894a' }, torso: true, arms: false, feet: false, head: false }, foe: { man, name: 'Somebody' }
});
/** One kill as the hunt window shows it, picture by picture. Answers with when he fell. */
function hunt(one: SolidHunt, seed: number, ttk: number, cycle = ttk + 6) {
  const plan = planned(one.bout, seed, ttk)!, bout = one.bout(plan.seed, plan.life), clock = huntClock();
  one.show(bout);
  let fell = NaN;
  for (let t = 0; t < cycle; t += 1 / 30) {
    one.draw(playHunt(bout, plan.kill, clock, t, ttk, true, SOLID_RATE));
    if (bout.winner !== null && Number.isNaN(fell)) fell = t;
  }
  assert.equal(bout.winner, 0, 'the shade wins');
  return { fell, plan, bout };
}

test('GIVEN every fighter an enemy may be WHEN he is hunted THEN he falls as the kill lands, at nearly the blows’ own speed', async () => {
  for (const man of new Set(Object.values(foes))) {
    const one = await stage.open(figures(man));
    for (const [seed, ttk] of [[3, 9], [4, 16]] as const) {
      const { fell, plan, bout } = hunt(one, seed, ttk);
      assert.ok(Math.abs(fell - ttk) < .1, `${man}: ${fell} for ${ttk}`);
      assert.ok(plan.kill >= ttk * .85 && plan.kill <= ttk * 1.2, `${man}: ${plan.kill} for ${ttk}`);
      const [mine = 0] = bout.lost, share = mine / plan.life[0];
      assert.ok(mine === 0 || Math.abs(share - .4) < .05, `${man}: the kill costs him ${share}`);
    }
    one.leave();
  }
});

test('GIVEN every weapon a shade can show WHEN he hunts a goblin THEN he wins on time, also in the quick first kills', async () => {
  const sets: [FigureWeapon, 'varro' | 'astrid' | 'none', FigureShape?][] = [['sword', 'none'], ['sword', 'varro', 'khopesh'], ['axe', 'astrid', 'mace'], ['flail', 'varro'], ['hammer', 'none'],
    ['crossbow', 'none'], ['bow', 'none'], ['knight', 'none', 'spear'], ['wizard', 'none'], ['fists', 'astrid']];
  for (const [weapon, shield, shape] of sets) {
    const one = await stage.open(figures('goblin', weapon, shield, shape));
    for (const ttk of [3, 4, 12]) {
      const { fell } = hunt(one, 20 + ttk, ttk);
      assert.ok(Math.abs(fell - ttk) < .1, `${weapon}: ${fell} for ${ttk}`);
    }
    one.leave();
  }
});

test('GIVEN a woman and a nonbinary shade WHEN they hunt THEN the page draws them in their own bodies, and they win on time as he does', async () => {
  for (const body of ['woman', 'between'] as const) for (const weapon of ['bow', 'axe'] as const) {
    const { hero, foe } = figures('goblin', weapon), one = await stage.open({ hero: { ...hero, body }, foe }), { fell } = hunt(one, 24, 4);
    assert.ok(Math.abs(fell - 4) < .1, `${body} with ${weapon}: ${fell}`);
    assert.ok(at.fetched.includes(`models/${body}-${weapon}.bin`), `${body} with ${weapon}`);
    one.leave();
  }
});

test('GIVEN the hunt’s page WHEN it is opened again after a failed download THEN it asks for the arena anew, and the page lists every script it runs', async () => {
  const fresh = browser({ gl: chip().gl, broken: 'arena.json' });
  fresh.run('hunt-3d');
  const own = fresh.scope.HadesHunt3D as HuntStage;
  await assert.rejects(own.open(figures('goblin')), /arena.json/);
  fresh.on.broken = '';
  const one = await own.open(figures('goblin'));
  hunt(one, 1, 4);
  const html = readFileSync(new URL('../public/hunt-3d.html', import.meta.url), 'utf8'), scripts = [...html.matchAll(/src="\.\/(engine\/[\w-]+\.js)"/g)].map(found => found[1]!);
  for (const name of scripts) assert.ok(existsSync(new URL(`../public/${name}`, import.meta.url)), name);
  const showcase = readFileSync(new URL('../public/showcase.html', import.meta.url), 'utf8');
  const wanted = [...showcase.matchAll(/src="\.\/(engine\/[\w-]+\.js)"/g)].map(found => found[1]!).filter(name => !/showcase(-creator|-picker|-tune)?\.js$/.test(name));
  assert.deepEqual(scripts, [...wanted, 'engine/hunt-3d.js'], 'a new script of the showcase belongs here too');
});

test('GIVEN a device that crawls with everything left out WHEN it has for some seconds THEN the hunt says so, and a pause does not count', async () => {
  const slow = browser({ gl: chip().gl });
  slow.run('hunt-3d');
  let now = 0;
  slow.scope.performance = { now: () => now };
  const one = await (slow.scope.HadesHunt3D as HuntStage).open(figures('goblin'));
  one.show(one.bout(1, [500, 500]));
  const draw = (gap: number, seconds: number) => { for (let t = 0; t < seconds; t += gap / 1000) { now += gap; one.draw(gap / 1000); } };
  draw(16, 3);
  assert.equal(one.slow, false);
  draw(70, 30);
  assert.equal(one.slow, true);
  const fast = await (slow.scope.HadesHunt3D as HuntStage).open(figures('skeleton'));
  fast.show(fast.bout(1, [500, 500]));
  draw(400, 2);
});
