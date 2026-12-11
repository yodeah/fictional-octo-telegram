import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { errands } from '../src/rules/errands.ts';
import { armors, FERRY_CHARM, helms, HOOD, item, MAX_TIER, relics, shields, weapons } from '../src/rules/gear.ts';
import { apprenticeships } from '../src/rules/skillUnlocks.ts';
import { uniques } from '../src/rules/uniques.ts';

// The UI looks pictures up by name (ItemView.tsx and GuideArt.ts), so a missing file only shows as a
// plain icon or an empty frame. These follow the same lookups.
const names = (dir: string) => new Set(readdirSync(new URL(`../src/ui/art/${dir}/`, import.meta.url)).map(f => f.replace(/\.jpg$/, '')));
const items = names('items'), chronicle = names('chronicle');

function hasItemArt(key: string) {
  const it = item(key);
  if (!it) return false;
  if (it.kind === 'weapon' || it.kind === 'shield' || it.kind === 'armor' || it.kind === 'head')
    return [`${it.type}@${it.tier}`, `${it.type}@1`, it.type].some(k => items.has(k));
  if (it.kind === 'scrap') return items.has(key) || chronicle.has(`ore-${it.tier}`);
  if (it.kind === 'charm') return items.has(key) || items.has(`charm.${it.stat}`);
  return items.has(key);
}

test('every gear type, unique and supply has a painting', () => {
  const keys = [
    ...Object.keys({ ...weapons, ...shields, ...armors, ...helms }).map(type => `${type}@1`),
    ...uniques.map(u => u.key), ...Object.keys(relics).map(r => `relic.${r}`),
    ...'asdrm'.split('').map(s => `charm.${s}1`), FERRY_CHARM, HOOD, 'essence', 'gem.r', 'gem.s', 'gem.o',
    ...Array.from({ length: MAX_TIER }, (_, i) => [`fish.${i + 1}`, `food.${i + 1}`, `scrap.${i + 1}`]).flat()
  ];
  assert.deepEqual(keys.filter(k => !hasItemArt(k)), []);
});

test('every quest and ore has a chronicle picture', () => {
  const active: Record<string, string> = { supper: 'supper-active', seam: 'seam-active', blade: 'blade-active' };
  const wanted = [
    'landing-active', 'repair', 'tollkeeper', 'last-ember', 'last-ember-active', 'infernal-gate',
    ...errands.flatMap(e => [active[e.id] ?? e.art ?? e.id, e.art ?? e.id]),
    ...apprenticeships.map(q => `learn-${q.skill}`),
    ...Array.from({ length: MAX_TIER }, (_, i) => `ore-${i + 1}`)
  ];
  assert.deepEqual(wanted.filter(id => !chronicle.has(id)), []);
});
