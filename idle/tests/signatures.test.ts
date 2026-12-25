// Signature effects (rules/signatures.ts) as tools/signatures.ts measures them. Seeded, so this fails
// only when the sim, the data or the rules change. If a change moves a signature out of its band on
// purpose, rerun `node tools/signatures.ts 96` and retune its numbers in rules/signatures.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { arenaValue, huntValue, sampleFor, signatureWeapons } from '../tools/signatures.ts';
import { shadeFighter } from '../src/rules/build.ts';
import { combatant } from '../src/rules/combat.ts';
import { weapons } from '../src/rules/gear.ts';
import { signatures } from '../src/rules/signatures.ts';
import { uniqueWeapon } from '../src/rules/uniques.ts';

const load = createRequire(import.meta.url);
const sim = load('../public/engine/sim.js');

test('every unique weapon has a signature, and only uniques do', () => {
  const unique = Object.keys(weapons).filter(uniqueWeapon);
  assert.deepEqual([...unique].sort(), Object.keys(signatures).sort());
  assert.equal(signatureWeapons.length, unique.length);
  for (const [type, s] of Object.entries(signatures)) {
    assert.ok(s.summary.length > 10, type);
    assert.ok(Object.keys(s.hunt).length, `${type} does nothing on hunts`);
  }
});

test('GIVEN a signature weapon WHEN either combat model reads it THEN the signature applies', () => {
  const shade = sampleFor('bonesaw@1');
  assert.equal(combatant(shade.level, shade.stats, shade.equip).sig, signatures.bonesaw!.hunt);
  assert.equal(shadeFighter(shade).entry.stats.sig, signatures.bonesaw!.sim);
  const spare = { ...shade, equip: { ...shade.equip, weapon: 'axe@1', reserve: 'bonesaw@1' } };
  assert.equal(shadeFighter(spare).entry.stats.sig, undefined);
  assert.equal(shadeFighter(spare).entry.stats.reserve?.sig, signatures.bonesaw!.sim);
  assert.equal(combatant(spare.level, spare.stats, spare.equip).alt?.sig, signatures.bonesaw!.hunt);
});

test('each signature helps on hunts without running away', () => {
  for (const key of signatureWeapons) {
    const h = huntValue(key);
    assert.ok(h.sigGain >= 1.03 && h.sigGain <= 1.18, `${key} adds ${((h.sigGain - 1) * 100).toFixed(0)}% XP an hour`);
    assert.ok(h.overCommon > 1.05, `${key} is no better than its common base`);
  }
});

test('each signature fires and wins its arena mirror more often than not, within reason', () => {
  for (const key of signatureWeapons) {
    const a = arenaValue(key, 64);
    // The Headsman's execution is meant to be rare: it needs a clean hit that stops just short of a kill.
    assert.ok(a.fires >= (key.startsWith('headsman') ? .2 : .5), `${key} fires ${a.fires.toFixed(2)} times a bout`);
    assert.ok(a.winRate >= .5 && a.winRate <= .75, `${key} wins ${(100 * a.winRate).toFixed(0)}% of its mirror`);
    assert.ok(a.draws < .1, `${key} draws ${(100 * a.draws).toFixed(0)}%`);
  }
});

test('a bleed can finish a fight, and the kill goes to the wielder', () => {
  const shade = sampleFor('bonesaw@1');
  const a = shadeFighter({ ...shade, name: 'A' }).entry, b = shadeFighter({ ...shade, name: 'B' }).entry;
  delete b.stats.sig;
  let bledOut = 0;
  for (let seed = 1; seed <= 40 && !bledOut; seed++) {
    const duel = sim.createBattle([{ entry: a, team: 0, name: 'A' }, { entry: b, team: 1, name: 'B' }], seed, 'temple');
    while (duel.winner === null && duel.time < 60) {
      sim.step(duel, 1 / 60);
      const types = duel.events.map((e: { type: string }) => e.type);
      // A death in a step with a bleed tick and no blow of its own.
      if (types.includes('death') && types.includes('dot') && !types.includes('hit')) {
        assert.equal(duel.winner, 0);
        bledOut = seed;
      }
      duel.events.length = 0;
    }
  }
  assert.ok(bledOut, 'no bout in 40 ended on a bleed tick');
});

test('wounds stop at the bell', () => {
  for (const key of ['bonesaw@1', 'slagmaul@4', 'lanternblade@8']) {
    const shade = sampleFor(key);
    const a = shadeFighter({ ...shade, name: 'A' }).entry, b = shadeFighter({ ...shade, name: 'B' }).entry;
    for (let seed = 1; seed <= 20; seed++) {
      const duel = sim.createBattle([{ entry: a, team: 0, name: 'A' }, { entry: b, team: 1, name: 'B' }], seed, 'temple');
      let after = 0;
      // The Fight Sim keeps stepping after the winner is called; bleeds and burns must not tick then.
      while (duel.time < 60 && after < 5) {
        sim.step(duel, 1 / 60);
        for (const e of duel.events as { type: string }[]) {
          if (e.type === 'dot') assert.ok(duel.winner === null || after === 0, `${key} seed ${seed}: a wound ticked after the bell`);
        }
        if (duel.winner !== null) after += 1 / 60;
        duel.events.length = 0;
      }
    }
  }
});

test('GIVEN one named unique WHEN the signature tool runs THEN it reports that signature’s figures', () => {
  const tool = fileURLToPath(new URL('../tools/signatures.ts', import.meta.url));
  const out = execFileSync(process.execPath, [tool, '1', 'bonesaw'], { encoding: 'utf8' });
  assert.match(out, /^bonesaw@1 +bleed /m);
});
