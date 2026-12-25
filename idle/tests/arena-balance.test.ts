// Weapon balance as the game plays it (tools/arena-balance.ts): rated level-30 sample shades of the
// path that fits each weapon, every melee and ranged weapon and each staff spellbook against all the
// others. Seeded, so this fails only when the sim, the data or the rules change. If a change moves a
// weapon out of the band on purpose, rerun the tool and retune its damage in data.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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

test('GIVEN two named weapons WHEN the balance tool runs THEN it tables both and their spread', () => {
  const tool = fileURLToPath(new URL('../tools/arena-balance.ts', import.meta.url));
  const out = execFileSync(process.execPath, [tool, '1', '30', 'sica', 'spatha'], { encoding: 'utf8' });
  assert.match(out, /^sica .*spatha/m);
  assert.match(out, /^spatha .*sica/m);
  assert.match(out, /spread: top \s*\d+%, bottom \s*\d+%/);
});

test('GIVEN a named set or no names WHEN the balance tool runs THEN it tables that set or the melee weapons', () => {
  const tool = fileURLToPath(new URL('../tools/arena-balance.ts', import.meta.url));
  const rows = (...args: string[]) => execFileSync(process.execPath, [tool, '1', '30', ...args], { encoding: 'utf8' })
    .split('\n').slice(2).filter(line => / s +\d+%$/.test(line)).map(line => line.split(' ')[0]).sort();
  assert.deepEqual(rows('ranged'), [...rangedWeapons, ...staves].sort());
  assert.deepEqual(rows(), [...meleeWeapons].sort());
});
