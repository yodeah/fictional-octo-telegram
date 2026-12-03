// Weapon balance as the game plays it (tools/arena-balance.ts): rated level-30 sample shades of the
// path that fits each weapon, every melee and ranged weapon and each staff spellbook against all the
// others. Seeded, so this fails only when the sim, the data or the rules change. If a change moves a
// weapon out of the band on purpose, rerun the tool and retune its damage in data.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matrix, meleeWeapons, rangedWeapons, staves } from '../tools/arena-balance.ts';

test('no weapon or spellbook wins much more or less than half its bouts against the rest', () => {
  const { rows } = matrix([...meleeWeapons, ...rangedWeapons, ...staves], 6, 30);
  const avgs = rows.map(r => r.avg);
  const mean = avgs.reduce((s, x) => s + x, 0) / avgs.length;
  const sd = Math.sqrt(avgs.reduce((s, x) => s + (x - mean) ** 2, 0) / avgs.length);
  for (const r of rows) assert.ok(r.avg >= .3 && r.avg <= .7, `${r.weapon} wins ${(100 * r.avg).toFixed(0)}%`);
  assert.ok(sd < .09, `spread ${(100 * sd).toFixed(1)} points`);
  for (const r of rows) {
    assert.ok(r.draws < .1, `${r.weapon} draws ${(100 * r.draws).toFixed(0)}%`);
    assert.ok(r.seconds < 30, `${r.weapon} bouts last ${r.seconds.toFixed(0)} s`);
  }
});
