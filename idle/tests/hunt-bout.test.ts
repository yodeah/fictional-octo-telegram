// The live hunt's arena bout (rules/huntBout.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { enemyFighter, lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { enemies } from '../src/rules/enemies.ts';
import { boutTime, planBout } from '../src/rules/huntBout.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js');

test('GIVEN a hunted enemy WHEN its bout is planned THEN the shade wins, even against a stronger one', () => {
  const shade = shadeFighter(sampleShade('Shade', 10, 'blade'));
  for (const enemy of [enemies[0], enemies[enemies.length - 1]]) {
    const bout = planBout(sim, lineup(shade, enemyFighter(enemy!)), 7, enemy!.zone);
    const duel = sim.createBattle(bout.slots, bout.seed, enemy!.zone);
    while (duel.winner === null && duel.time < 150) { sim.step(duel, 1 / 60); duel.events.length = 0; }
    assert.equal(duel.winner, 0, enemy!.name);
    assert.equal(duel.time, bout.kill);
  }
});

test('GIVEN a hunt cycle WHEN the bout is timed THEN the enemy falls at the kill and time never runs backwards', () => {
  for (const [ttk, kill] of [[20, 30], [2, 12], [60, 15]]) {
    assert.equal(boutTime(ttk!, ttk!, kill!), kill);
    let last = 0;
    for (let t = 0; t < ttk! + 8; t += .05) {
      const at = boutTime(t, ttk!, kill!);
      assert.ok(at >= last - 1e-9);
      last = at;
    }
  }
});
