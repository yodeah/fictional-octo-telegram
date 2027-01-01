import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, chip, open } from './showcase-harness.ts';

test('GIVEN a changed fighter WHEN a real 3D bout opens THEN attributes alter health, stamina, speed, recovery and tactics independently', async () => {
  const { scope, show } = await open({ search: '?bout=sword-hammer&view=3d', drawn: false, gl: chip().gl, tuned: {
    'sword/attributes.vitality': 90, 'sword/attributes.endurance': 90, 'sword/attributes.agility': 90,
    'sword/attributes.mastery': 90, 'sword/attributes.intelligence': 90
  } });
  // Open the same lineup anew, without a previous render having stepped it.
  const bout = scope.HadesShowcaseBout.start(show.line, show.cast, 123);
  const [red, blue] = bout.duel.fighters;
  assert.equal(red.maxHP, Math.round(920 * 1.4));
  assert.equal(red.hp, red.maxHP);
  assert.equal(red.maxEnergy, 140);
  assert.equal(red.recoveryTempo, 1.4);
  assert.equal(red.tactics, 1.4);
  assert.equal(blue.maxHP, 725);
  assert.equal(blue.recoveryTempo, 1);
  assert.equal(blue.energy, 100);
  red.energy = blue.energy = 20;
  bout.step(() => {});
  assert.ok(Math.abs(red.kit.speed - 3.9 * 1.4) < 1e-8);
  assert.ok(Math.abs(red.energy - (20 + 15.4 / 60)) < 1e-8);
  assert.ok(Math.abs(blue.energy - (20 + 11 / 60)) < 1e-8);
  // Recovery has a faster clock, while contact and the active portion keep the original clock.
  red.action = { t: .6, windup: .3, active: .1, recover: 2, shape: 'arc', kind: 'attack', blow: 'slash', weapon: 'gladius:slash', angle: 0 };
  blue.action = null;
  scope.HadesSim.step(bout.duel, 1 / 60);
  assert.ok(Math.abs(red.action.t - (.6 + 1.4 / 60)) < 1e-8);
  red.action.t = .2;
  scope.HadesSim.step(bout.duel, 1 / 60);
  assert.ok(Math.abs(red.action.t - (.2 + 1 / 60)) < 1e-8);
});

test('GIVEN fighter attributes WHEN blow modifiers are resolved THEN strength, ranged and magic affect their own attacks and defence resists them', () => {
  const { scope } = browser(), { defaults, hit } = scope.HadesShowcaseAttributes;
  const by = { attributes: { ...defaults(), strength: 90, ranged: 70, magic: 10 }, weapon: 'heavycrossbow', action: null as { magic: string } | null };
  const to = { attributes: defaults() };
  const blow = { damage: 100, stance: 20 };
  const duel = { random: () => { throw new Error('neutral precision should not consume a roll'); } };
  const apply = (more: object = {}) => hit(duel, by, to, { ...blow, ...more });
  assert.deepEqual([apply().damage, apply().stance], [140, 28]);
  assert.equal(apply({ projectile: true }).damage, 120);
  by.weapon = 'wizardstaff';
  assert.equal(apply({ projectile: true }).damage, 60);
  by.action = { magic: 'sunburst' };
  assert.equal(apply().damage, 60);
  to.attributes.defence = 90;
  assert.ok(Math.abs(apply().damage - 60 / 1.4) < 1e-8);
  assert.equal(apply().stance, 12 / 1.4);
});

test('GIVEN opposing attack and agility WHEN contact is resolved THEN precision produces glances or critical potential without eliminating contact', () => {
  const { scope } = browser(), { defaults, hit } = scope.HadesShowcaseAttributes;
  const by = { attributes: { ...defaults(), attack: 10 }, weapon: 'gladius' };
  const to = { attributes: { ...defaults(), agility: 90 } };
  const blow = { damage: 20, stance: 20 };
  const apply = (value: number, sure = false) => hit({ random: () => value }, by, to, { ...blow, sure });
  assert.deepEqual([apply(.1).damage, apply(.1).stance, apply(.1).glance], [5, 10, true]);
  assert.equal(apply(.9).damage, 20);
  assert.equal(apply(.1, true).damage, 20);
  by.attributes.attack = 99;
  to.attributes.agility = 1;
  assert.equal(apply(.1).criticalBonus, 98 * .003);
});

test('GIVEN a strong defender WHEN a melee blow, a bolt or a spell hits him THEN he keeps his balance better and loses the same life', () => {
  const { scope } = browser(), { defaults, hit } = scope.HadesShowcaseAttributes;
  const by = { attributes: defaults(), weapon: 'gladius', action: null as { magic: string } | null };
  const taken = (strength: number, defence: number, more: object = {}) =>
    hit({ random: () => 1, time: 0 }, by, { attributes: { ...defaults(), strength, defence } }, { damage: 20, stance: 30, ...more });
  for (const more of [{}, { projectile: true }]) {
    const weak = taken(1, 50, more), usual = taken(50, 50, more), strong = taken(99, 50, more);
    assert.deepEqual([weak.damage, usual.damage, strong.damage], [20, 20, 20]);
    assert.ok(Math.abs(weak.stance - 30 / .755) < 1e-8 && usual.stance === 30 && Math.abs(strong.stance - 30 / 1.245) < 1e-8);
  }
  by.action = { magic: 'sunburst' };
  assert.ok(Math.abs(taken(99, 50).stance - 30 / 1.245) < 1e-8);
  // Defence counts for twice as much, and the two add to each other.
  assert.ok(taken(50, 99).stance < taken(99, 50).stance);
  assert.ok(Math.abs(taken(99, 99).stance - 30 / (1.49 * 1.245)) < 1e-8);
});

test('GIVEN an agile fighter WHEN he is staggered or in ice THEN no blow glances off him until he has recovered', () => {
  const { scope } = browser(), { defaults, hit } = scope.HadesShowcaseAttributes;
  const by = { attributes: defaults(), weapon: 'gladius' }, to = { attributes: { ...defaults(), agility: 99 }, stunnedUntil: 2 };
  const at = (time: number) => hit({ random: () => 0, time }, by, to, { damage: 20, stance: 20 });
  assert.deepEqual([at(1).glance, at(1).damage], [false, 20]);
  assert.deepEqual([at(2).glance, at(2).damage], [true, 5]);
});

test('GIVEN real 3D bouts in which every blow glances WHEN they are played THEN each is told as a glance and neither throws, hauls nor freezes anyone', async () => {
  interface Told { type: string; who: number; glance?: boolean; critical?: boolean }
  interface Blow { down: number; slams?: object; impact: { push: number; stagger: number }; line: { freezes?: number } }
  async function play(bout: string, glance: boolean) {
    const { scope, show } = await open({ search: `?bout=${bout}&view=3d`, drawn: false, gl: chip().gl });
    const { duel, step } = scope.HadesShowcaseBout.start(show.line, show.cast, 7), { hit } = scope.HadesShowcaseAttributes;
    // Whoever is staggered evades nothing, here either.
    if (glance) duel.adjustHit = (...given: [unknown, unknown, { stunnedUntil: number }, unknown]) => ({ ...hit(...given), glance: given[2].stunnedUntil <= duel.time });
    const seen = { hits: 0, reels: 0, ice: 0, push: 0 };
    while (duel.winner === null && duel.time < 60) {
      const broken = new Set<number>(), hit = new Set<number>(), before = duel.fighters.map((f: { stunnedUntil: number }) => f.stunnedUntil);
      step((e: Told, blow?: Blow) => {
        if (['stagger', 'guardbreak'].includes(e.type)) broken.add(e.who);
        if (e.type === 'freeze' && hit.has(e.who)) seen.ice++;
        if (e.type !== 'hit' || !blow || blow.slams || !!e.glance !== glance) return;
        seen.hits++;
        seen.push = Math.max(seen.push, blow.impact.push);
        assert.ok(!(glance && e.critical));
        hit.add(e.who);
      });
      // His balance may still break, of which the game tells after the hit itself.
      for (const who of hit) if (!broken.has(who) && duel.fighters[who].stunnedUntil > before[who]) seen.reels++;
    }
    return seen;
  }
  const [grazed, struck, cold, ice] = await Promise.all([play('hammer-sword', true), play('hammer-sword', false), play('wizard-sword', true), play('wizard-sword', false)]);
  assert.ok(grazed.hits > 3 && struck.hits > 3 && cold.hits > 3);
  assert.equal(grazed.reels, 0);
  assert.ok(struck.reels > 0 && grazed.push < struck.push);
  assert.equal(cold.ice, 0);
  assert.ok(ice.ice > 0);
});

test('GIVEN high strength and low strength in separate real bouts WHEN the same contact lands THEN health and stance lost reflect the attributes', async () => {
  const { scope, show } = await open({ search: '?bout=hammer-blades&view=3d', drawn: false, gl: chip().gl });
  function damage(strength: number, defence: number) {
    const line = show.line.map((one: { attributes: object }, i: number) => ({
      ...one, attributes: { ...one.attributes, ...(i ? { defence } : { strength }) }
    }));
    const { duel } = scope.HadesShowcaseBout.start(line, show.cast, 42);
    const [by, to] = duel.fighters;
    duel.random = () => .5;
    const before = to.hp;
    scope.HadesSimDamage.strike(duel, by, to, { damage: 20, stance: 20, style: 'melee', dirX: 1, dirY: 0, unblockable: true, block: 0 });
    return [before - to.hp, to.stance];
  }
  const low = damage(1, 50), high = damage(99, 50), resisted = damage(99, 99);
  assert.ok(high[0]! > low[0]! && high[1]! > low[1]!);
  assert.ok(resisted[0]! < high[0]! && resisted[1]! < high[1]!);
});

test('GIVEN two 3D fighters with altered attributes WHEN the same seeded bout is played to its end THEN the simulation resolves a winner and real attacks', async () => {
  const { scope, show } = await open({ search: '?bout=hammer-sword&view=3d', drawn: false, gl: chip().gl, tuned: {
    'hammer/attributes.strength': 90, 'hammer/attributes.vitality': 90, 'hammer/attributes.endurance': 80,
    'hammer/attributes.mastery': 80, 'hammer/attributes.intelligence': 90
  } });
  const { duel, step } = scope.HadesShowcaseBout.start(show.line, show.cast, 11);
  let hits = 0;
  while (duel.winner === null && duel.time < 180) step((event: { type: string }) => { if (event.type === 'hit') hits++; });
  assert.ok(duel.winner !== null && hits > 0, `winner ${duel.winner}, hits ${hits}`);
  assert.ok(duel.fighters.every((fighter: { hp: number; maxHP: number }) => fighter.hp >= 0 && fighter.hp <= fighter.maxHP));
});
