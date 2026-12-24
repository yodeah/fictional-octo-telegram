import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equip, newShade, spendByPreset, type Path } from '../src/rules/shade.ts';
import { nextUnlock, previewHunt, previewText, statPreview } from '../src/rules/statPreview.ts';
import type { StatKey } from '../src/rules/gear.ts';
import { shadeHunt } from '../src/rules/farm.ts';
import { enemies } from '../src/rules/enemies.ts';

function shadeWith(path: Path, weapon: string) {
  const s = newShade('Ada', path, 0, 1);
  spendByPreset(s, path);
  s.pack[weapon] = 1;
  assert.equal(equip(s, weapon), null);
  s.hunt = 'shade';
  return s;
}

for (const [path, weapon, damage, idle] of [['blade', 'sword@1', 's', 'm'], ['bow', 'bow@1', 'r', 's'], ['staff', 'staff@1', 'm', 's']] as [Path, string, StatKey, StatKey][]) {
  test(`a ${path} gains from its damage stat, Attack and Defence, and nothing from another style`, () => {
    const s = shadeWith(path, weapon);
    for (const stat of [damage, 'a'] as StatKey[]) assert.ok(statPreview(s, stat).xp > 0, stat);
    assert.ok(statPreview(s, 'd').hurt < 0);
    assert.equal(previewText(statPreview(s, idle)), 'Nothing on this hunt');
  });
}

test('measuring leaves the shade alone, and idle shades use the strongest safe enemy here', () => {
  const s = shadeWith('blade', 'sword@1');
  s.hunt = null;
  const before = JSON.stringify(s);
  statPreview(s, 's');
  assert.equal(previewHunt(s).current, false);
  assert.equal(JSON.stringify(s), before);
});

test('the text shows one decimal under 10% and never a zero', () => {
  assert.equal(previewText({ xp: 1.84, hurt: -12.4, madeSafe: false }), '+1.8% XP/h · 12% less life lost a kill');
  assert.equal(previewText({ xp: .04, hurt: -3, madeSafe: false }), '3.0% less life lost a kill');
  assert.equal(previewText({ xp: .04, hurt: -.01, madeSafe: false }), 'Nothing on this hunt');
});

test('on a risky hunt the Defence line leads with the lower fall chance, and safe hunts have none', () => {
  const s = shadeWith('blade', 'sword@1');
  s.level = 20;
  s.kills = 100;
  s.stats = { a: 16, s: 16, d: 6, r: 1, m: 1 };
  const risky = enemies.find(e => { const info = shadeHunt(s, e); return info.risky && info.fall < .5; })!;
  const preview = statPreview(s, 'd', risky);
  assert.ok(preview.fall!.next < preview.fall!.now);
  const [from, to] = [preview.fall!.now, preview.fall!.next].map(p => (p * 100).toFixed(1));
  assert.ok(previewText(preview).startsWith(`Fall chance ${from}% → ${to}% · `), previewText(preview));

  const safe = enemies.find(e => !shadeHunt(s, e).risky)!;
  assert.equal(statPreview(s, 'd', safe).fall, undefined);
  assert.doesNotMatch(previewText(statPreview(s, 'd', safe)), /Fall/);
});

test('a fall chance that would read the same is left out', () => {
  const risky = { xp: 2, hurt: -1, madeSafe: false, fall: { now: .9, next: .9 } };
  assert.equal(previewText(risky), '+2.0% XP/h · 1.0% less life lost a kill');
  assert.equal(previewText({ ...risky, xp: 0, hurt: 0, fall: { now: .1044, next: .1013 } }), 'Fall chance 10.4% → 10.1%');
});

test('the next unlock is the nearest one, and weapon metals follow the damage stat', () => {
  const s = shadeWith('blade', 'sword@1');
  s.stats = { a: 1, s: 8, d: 9, r: 1, m: 1 };
  assert.deepEqual(nextUnlock(s, 's'), { name: 'Iron weapons', points: 2, technique: undefined });
  assert.equal(nextUnlock(s, 'd')!.points, 1);
  assert.equal(nextUnlock(s, 'a')!.name, 'Dash');
  assert.equal(nextUnlock(s, 'm')!.name, 'Winter Vigil');
  s.stats.m = 12;
  assert.equal(nextUnlock(s, 'm')!.name, 'Ash Step');
});
