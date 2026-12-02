import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('the pacing tool runs every profile for a few days without errors', () => {
  const out = execFileSync(process.execPath, ['tools/pacing.js', '--days', '3'], { encoding: 'utf8' });
  assert.match(out, /26 profiles/);
  assert.match(out, /Miner \+ smith only/);
  assert.match(out, /Strength only/);
});
