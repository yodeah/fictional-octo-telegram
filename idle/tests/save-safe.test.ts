import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleShade } from '../src/rules/build.ts';
import { nextBackup, REMIND_EVERY, remindDue, saveState } from '../src/rules/saveSafe.ts';

const shade = sampleShade('Varro', 12, 'blade', 7);
const raw = JSON.stringify(shade);
const DAY = 24 * 3600 * 1000;
const NOW = 100 * DAY;
const good = nextBackup(raw, shade, null, NOW)!;

test('no save is told apart from a damaged one', () => {
  assert.equal(saveState(null, null).state, 'none');
  assert.equal(saveState(null, good).state, 'none');
  const ok = saveState(raw, null);
  assert.equal(ok.state === 'ok' && ok.shade.name, 'Varro');
  for (const broken of ['{broken', '', 'null', '{"v":2,"level":1}', '{"v":1,"level":3}']) assert.equal(saveState(broken, null).state, 'damaged', broken);
});

test('a damaged save offers only a backup that reads', () => {
  const state = saveState('{broken', good);
  assert.ok(state.state === 'damaged' && state.backup);
  assert.equal(state.raw, '{broken');
  assert.equal(state.backup.at, NOW);
  assert.equal(state.backup.shade.name, 'Varro');
  for (const bad of [null, '{broken', 'null', '{"at":1}', '{"at":1,"save":{"v":1}}', `{"save":${raw}}`]) {
    const none = saveState('{broken', bad);
    assert.equal(none.state === 'damaged' && none.backup, null, String(bad));
  }
});

test('the backup is renewed once a day, or when it is unreadable or another gladiator', () => {
  assert.equal(nextBackup(raw, shade, good, NOW + DAY - 1), null);
  assert.ok(nextBackup(raw, shade, good, NOW + DAY));
  assert.ok(nextBackup(raw, shade, '{broken', NOW));
  const other = { ...shade, created: shade.created + 1 };
  assert.ok(nextBackup(JSON.stringify(other), other, good, NOW + 1));
});

test('the save code note waits for level 10 and stays quiet for 14 days', () => {
  assert.equal(remindDue(9, null, NOW), false);
  assert.equal(remindDue(10, null, NOW), true);
  assert.equal(remindDue(30, String(NOW), NOW + REMIND_EVERY - 1), false);
  assert.equal(remindDue(30, String(NOW), NOW + REMIND_EVERY), true);
  assert.equal(remindDue(30, 'nonsense', NOW), true);
});
