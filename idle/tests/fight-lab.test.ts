// The range and dash design in numbers (docs/fighting-plan.md). Uses the balance lab, tools/fight-lab.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { enemyCharges } from '../src/rules/build.ts';
import { enemies } from '../src/rules/enemies.ts';
import { weapons as ruleWeapons } from '../src/rules/gear.ts';
import { dashCharges, DASH_STAT } from '../src/rules/milestones.ts';

const load = createRequire(import.meta.url);
const lab = load('../../tools/fight-lab.js');
const { weapons } = load('../public/engine/data.js');
const reach = (w: string) => weapons[w].reach;

test('a long weapon hits harder with its tip than its shaft, and a short one the reverse', () => {
  for (const w of ['spear', 'trident', 'rapier', 'glaive']) {
    const shaft = lab.probe(w, Math.max(.95, reach(w) * .4)), tip = lab.probe(w, reach(w) * .95);
    assert.ok(shaft.hits && tip.hits, w);
    assert.ok(tip.damage > shaft.damage * 1.3, `${w}: tip ${tip.damage} against shaft ${shaft.damage}`);
    assert.ok(tip.stance > shaft.stance, `${w} stance`);
  }
  for (const w of ['gladius', 'sica', 'katar']) {
    const close = lab.probe(w, Math.max(.95, reach(w) * .5)), far = lab.probe(w, reach(w) * .98);
    assert.ok(close.damage > far.damage * 1.05, `${w}: close ${close.damage} against far ${far.damage}`);
  }
});

test('weapons with no range keep one damage at every distance', () => {
  for (const w of ['sword', 'axe', 'mace']) {
    assert.equal(lab.probe(w, .95).damage, lab.probe(w, reach(w) * .95).damage, w);
  }
});

test('a stab reaches at least 20% further than the sword slash, and the long ones 40%', () => {
  assert.ok(reach('rapier') >= reach('sword') * 1.2);
  for (const w of ['spear', 'trident']) assert.ok(reach(w) >= reach('sword') * 1.4, w);
});

test('one dash unlocks at 10 Attack, Ranged or Magic', () => {
  assert.equal(DASH_STAT, 10);
  assert.equal(dashCharges({ a: 9, r: 9, m: 9 }), 0);
  assert.equal(dashCharges({ a: 10, r: 1, m: 1 }), 1);
  assert.equal(dashCharges({ a: 1, r: 10, m: 1 }), 1);
  assert.equal(dashCharges({ a: 1, r: 1, m: 10 }), 1);
  assert.equal(dashCharges({ a: 99, r: 99, m: 99 }), 1);
});

test('GIVEN every enemy WHEN its charges are counted THEN melee has one, shooters and casters two from level 30', () => {
  for (const e of enemies) {
    const n = enemyCharges(e);
    if (e.champion) assert.equal(n, e.kit === 'sagittarius' ? 3 : 2, e.id);
    else assert.equal(n, ruleWeapons[e.weapon]!.style !== 'melee' && e.level >= 30 ? 2 : 1, e.id);
  }
  const marksman = enemies.find(e => e.id === 'marksman')!;
  assert.equal(enemyCharges(marksman), 2);
  assert.equal(enemyCharges(enemies.find(e => e.id === 'archer')!), 1);
});

test('the sim gives a fighter the charges its entry asks for', () => {
  const { createBattle } = load('../public/engine/sim.js');
  const duel = createBattle([{ entry: { ...lab.entry('sword'), charges: 3 }, team: 0, name: 'A' }, { entry: lab.entry('sword'), team: 1, name: 'B' }], 1, 'temple');
  assert.equal(duel.fighters[0].maxCharges, 3);
  assert.equal(duel.fighters[1].maxCharges, 2, 'the Fight Sim kits keep their own 2');
  const novice = createBattle([{ entry: { ...lab.entry('sword'), charges: 0 }, team: 0, name: 'A' }, { entry: lab.entry('sword'), team: 1, name: 'B' }], 1, 'temple');
  assert.equal(novice.fighters[0].maxCharges, 0);
  assert.equal(novice.fighters[0].charges, 0);
});

test('Fight Sim shooters win about half their bouts against blades and archer mirrors end', () => {
  const r = lab.shooters(2);
  assert.ok(r.average > .4 && r.average < .7, `average ${r.average}`);
  for (const [w, rate] of Object.entries(r.rates) as [string, number][]) assert.ok(rate >= .2 && rate <= .85, `${w} ${rate}`);
  assert.ok(r.mirror < 40, `mirror ${r.mirror} s`);
});

test('a long thrust lunges: its tip reaches 30% past the sword, and only thrusts step', () => {
  const tip = (w: string) => reach(w) + (weapons[w].lunge || 0);
  for (const w of ['rapier', 'spear', 'trident']) assert.ok(tip(w) >= reach('sword') * 1.3, w);
  assert.ok(weapons.sword.alt.lunge > 0, 'the sword Lunge steps');
  for (const w of Object.keys(weapons)) {
    if (weapons[w].lunge) assert.equal(weapons[w].shape, 'thrust', w);
    if (weapons[w].alt.lunge) assert.equal(weapons[w].alt.shape, 'thrust', `${w} alt`);
  }
});

test('a rapier stepping in lands from past its reach, and stops at the body', () => {
  const { createBattle, step } = load('../public/engine/sim.js');
  // A blow covers its reach plus the target's body radius (0.46): the first gap is out of reach standing
  // still and only the step brings it in; the second is past the step too.
  for (const [gap, lands] of [[reach('rapier') + .46 + .12, true], [reach('rapier') + .46 + weapons.rapier.lunge + .15, false]] as const) {
    const duel = createBattle([{ entry: lab.entry('rapier'), team: 0, name: 'A' }, { entry: lab.entry('sword'), team: 1, name: 'B' }], 3, 'temple');
    const [att, dummy] = duel.fighters;
    att.x = -gap / 2; att.y = 0; dummy.x = gap / 2; dummy.y = 0;
    dummy.frozenUntil = 1e9; dummy.hp = dummy.maxHP = 1e6;
    att.kit.speed = 0; att.charges = 0; att.altReady = 1e9; att.readyAt = 0;
    att.facing = 0;
    // Start the thrust by hand: the AI would walk in first.
    att.action = { id: 99, kind: 'attack', weapon: 'rapier', shape: 'thrust', reach: reach('rapier'), spread: weapons.rapier.spread, t: 0, windup: .2, active: .1, recover: .3, hit: false, angle: 0, fatigue: 1, alt: false, lunge: weapons.rapier.lunge, lunged: 0 };
    const start = att.x;
    let hit = false;
    for (let t = 0; t < .35; t += 1 / 60) {
      step(duel, 1 / 60);
      for (const e of duel.events) if (e.type === 'hit' && e.by === 0) hit = true;
      duel.events.length = 0;
    }
    assert.equal(hit, lands, `gap ${gap}`);
    assert.ok(att.x - start > weapons.rapier.lunge * .8, `stepped ${att.x - start}`);
    assert.ok(dummy.x - att.x > .9, 'never into the body');
  }
});
