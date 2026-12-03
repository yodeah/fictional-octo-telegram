// Melee weapon balance as the game plays it (tools/arena-balance.ts): rated level-30 Blade shades that
// differ only in the weapon. Seeded, so this fails only when the sim, the data or the rules change.
// If a change moves a weapon out of the band on purpose, rerun the tool and retune data.js damage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matrix } from '../tools/arena-balance.ts';

test('no melee weapon wins much more or less than half its bouts against the others', () => {
  const { rows } = matrix(undefined, 8, 30);
  const avgs = rows.map(r => r.avg);
  const mean = avgs.reduce((s, x) => s + x, 0) / avgs.length;
  const sd = Math.sqrt(avgs.reduce((s, x) => s + (x - mean) ** 2, 0) / avgs.length);
  for (const r of rows) assert.ok(r.avg >= .35 && r.avg <= .68, `${r.weapon} wins ${(100 * r.avg).toFixed(0)}%`);
  assert.ok(sd < .08, `spread ${(100 * sd).toFixed(1)} points`);
  for (const r of rows) assert.ok(r.draws < .1, `${r.weapon} draws ${(100 * r.draws).toFixed(0)}%`);
});
