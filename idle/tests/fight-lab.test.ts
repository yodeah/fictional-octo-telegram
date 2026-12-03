// The range and dash design in numbers (docs/fighting-plan.md). Uses the balance lab, tools/fight-lab.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DASH_STAT, dashCharges, enemyCharges } from '../src/rules/build.ts';
import { enemies } from '../src/rules/enemies.ts';
import { weapons as ruleWeapons } from '../src/rules/gear.ts';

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

test('dash charges: one for everyone, one more for each of Ranged and Magic at 20 points', () => {
  assert.equal(DASH_STAT, 20);
  assert.equal(dashCharges({ r: 1, m: 1 }), 1);
  assert.equal(dashCharges({ r: 19, m: 19 }), 1);
  assert.equal(dashCharges({ r: 20, m: 1 }), 2);
  assert.equal(dashCharges({ r: 1, m: 20 }), 2);
  assert.equal(dashCharges({ r: 99, m: 99 }), 3);
});

test('enemies: melee have one charge, shooters and casters two from level 30, the Pit champions are fixed', () => {
  for (const e of enemies) {
    const n = enemyCharges(e);
    if (e.champion) assert.equal(n, e.kit === 'sagittarius' ? 3 : 2, e.id);
    else assert.equal(n, ruleWeapons[e.weapon].style !== 'melee' && e.level >= 30 ? 2 : 1, e.id);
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
});

test('Fight Sim shooters win about half their bouts against blades and archer mirrors end', () => {
  const r = lab.shooters(2);
  assert.ok(r.average > .4 && r.average < .7, `average ${r.average}`);
  for (const [w, rate] of Object.entries(r.rates) as [string, number][]) assert.ok(rate >= .2 && rate <= .85, `${w} ${rate}`);
  assert.ok(r.mirror < 40, `mirror ${r.mirror} s`);
});
