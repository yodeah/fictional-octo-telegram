import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleShade } from '../src/rules/build.ts';
import { exportCode, importCode } from '../src/rules/saveCode.ts';

test('a save code round-trips a shade, accents included', () => {
  const s = sampleShade('Élan the Unburied', 30, 'blade', 7);
  s.purse = 12345;
  const code = exportCode(s);
  assert.match(code, /^AO1\.[A-Za-z0-9_-]+$/);
  const back = importCode(code);
  assert.deepEqual(back, JSON.parse(JSON.stringify(s)));
  assert.deepEqual(importCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `), JSON.parse(JSON.stringify(s)), 'wrapped lines and spaces are fine');
});

test('bad codes say what is wrong', () => {
  assert.match(importCode('hello') as string, /not an Ash & Obol save code/);
  assert.match(importCode('AO1.@@@') as string, /damaged/);
  const partial = 'AO1.' + btoa(JSON.stringify({ v: 1, name: 'x' }));
  assert.match(importCode(partial) as string, /not a complete gladiator/);
});
