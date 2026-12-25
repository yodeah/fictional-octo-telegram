import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleShade } from '../src/rules/build.ts';
import { exportCode, importCode } from '../src/rules/saveCode.ts';
import { readBackup, readShade } from '../src/rules/saveSafe.ts';
import { newShade } from '../src/rules/shade.ts';

const codeFor = (data: unknown) => 'AO1.' + Buffer.from(JSON.stringify(data)).toString('base64url');

test('GIVEN a shade missing equipment WHEN its code is pasted THEN the importer refuses the unreadable save', () => {
  const { equip, ...partial } = newShade('Probe', 'blade', 100, 1);
  assert.ok(equip);
  assert.equal(readShade(JSON.stringify(partial)), null);
  assert.match(String(importCode(codeFor(partial))), /not a complete gladiator/);
});

test('GIVEN damaged or incomplete data WHEN decoded THEN all three readers reject the candidate', () => {
  const shade = newShade('Probe', 'blade', 100, 1);
  for (const data of [
    null, [], { ...shade, v: 0 }, { ...shade, name: null }, { ...shade, level: null },
    { ...shade, purse: '25' }, { ...shade, stats: null }, { ...shade, pack: [] },
    { ...shade, equip: null }, { ...shade, seen: null, pointBudget: null, log: null, wager: { stake: 40 } }
  ]) {
    const raw = JSON.stringify(data);
    assert.equal(readShade(raw), null, raw);
    assert.equal(readBackup(JSON.stringify({ at: 100, save: data })), null, raw);
    assert.match(String(importCode(codeFor(data))), /not a complete gladiator/);
  }
  for (const bytes of [Buffer.from('{'), Buffer.from([255])]) {
    assert.match(String(importCode('AO1.' + bytes.toString('base64url'))), /damaged/);
  }
});

test('GIVEN legacy training and an open Pit stake WHEN imported and reloaded twice THEN the refund and rebuild happen once', () => {
  const shade = newShade('Legacy', 'blade', 100, 1);
  delete shade.pointBudget;
  delete shade.location;
  delete shade.seen;
  delete shade.equip.head;
  shade.level = 21;
  shade.stats = { a: 21, s: 25, d: 25, r: 1, m: 1 };
  shade.unspent = 0;
  shade.hunt = 'shade';
  shade.equip.weapon = 'sword@3+2';
  shade.wager = { n: 1, around: 21, side: 0, stake: 40, payout: 90 };
  const imported = importCode(exportCode(shade));
  assert.ok(typeof imported !== 'string');
  assert.deepEqual(imported, readShade(JSON.stringify(shade)));
  assert.deepEqual(imported, readBackup(JSON.stringify({ at: 100, save: shade }))?.shade);
  assert.equal(imported.purse, 65);
  assert.equal(imported.wager, null);
  assert.equal(imported.freeRebuild, true);
  assert.equal(imported.hunt, null);
  assert.equal(imported.location, 'temple');
  assert.deepEqual(imported.seen?.items, { 'sword@3+2': 1 });
  assert.deepEqual(imported.pack, { 'sword@3+2': 1 });
  const reloaded = readShade(JSON.stringify(imported));
  assert.deepEqual(reloaded, imported);
  assert.deepEqual(readShade(JSON.stringify(reloaded)), imported);
});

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
