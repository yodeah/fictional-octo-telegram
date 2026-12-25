import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, autoEquip } from '../src/rules/farm.ts';
import { closestRaid, type RaidRecord } from '../src/rules/raid.ts';
import { enemies } from '../src/rules/enemies.ts';
import { newShade } from '../src/rules/shade.ts';

const hunter = () => {
  const s = newShade('Ada', 'blade', 0, 1);
  s.hunt = enemies[0]!.id;
  s.kills = 50;
  s.equip.weapon = 'sword@1';
  return s;
};

test('auto-equip is off unless asked', () => {
  const s = hunter();
  s.pack = { 'leather@1': 1 };
  assert.deepEqual(autoEquip(s, 0), []);
  assert.equal(s.equip.armor ?? null, null);
});

test('auto-equip fills empty slots with gear that helps the hunt', () => {
  const s = hunter();
  s.autoEquip = true;
  s.pack = { 'leather@1': 3, 'buckler@1': 2 };
  const put = autoEquip(s, 0);
  assert.ok(put.includes('leather@1'));
  assert.equal(s.equip.armor, 'leather@1');
  assert.equal(s.pack['leather@1'], 2);
  assert.ok(s.log.some(l => l.text.startsWith('Put on')));
  // Nothing left to gain: a second pass changes nothing.
  assert.deepEqual(autoEquip(s, 0), []);
});

test('time away puts on new loot and says so in the report', () => {
  const s = hunter();
  s.autoEquip = true;
  s.lastSeen = 0;
  const report = advance(s, 8 * 3600, 8 * 3600000);
  const looted = Object.keys(report.drops).some(k => k.startsWith('leather') || k.startsWith('buckler'));
  if (looted) assert.ok(report.equipped?.length, 'looted armor or a shield was not put on');
  for (const key of report.equipped ?? []) assert.ok(Object.values(s.equip).includes(key) || s.pack[key]);
});

const raid = (bot: string, won: boolean, margin?: number, draw = false): RaidRecord =>
  ({ at: 0, bot, cl: 10, won, draw, gold: 0, infamy: 0, seed: 1, map: 'temple', slots: [], margin });

test('the closest raid is the decided one with the least life left', () => {
  assert.equal(closestRaid([]), null);
  const near = raid('Near', false, .05);
  assert.equal(closestRaid([raid('Easy', true, .8), near, raid('Still', false, 0, true)]), near);
  const still = raid('Still', false, 0, true);
  assert.equal(closestRaid([still]), still);
  const old = raid('Old', true);
  assert.equal(closestRaid([still, old]), old);
});
