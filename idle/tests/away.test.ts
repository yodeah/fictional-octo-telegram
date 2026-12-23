import assert from 'node:assert/strict';
import test from 'node:test';
import { awayLinks, foldRaids, mostValuableDrop } from '../src/rules/away.ts';
import { DELVE_LEVEL } from '../src/rules/catacombs.ts';
import { value } from '../src/rules/gear.ts';
import type { RaidRecord } from '../src/rules/raid.ts';
import { newShade } from '../src/rules/shade.ts';
import { rarityOf, uniques } from '../src/rules/uniques.ts';

const NOW = Date.UTC(2026, 11, 23);
const shade = () => newShade('Test', 'blade', NOW, 1);
const unique = (rarity: string) => uniques.find(u => u.rarity === rarity)!.key;

test('the best find goes by rarity before price', () => {
  const plate = 'plate@3', rare = unique('rare');
  assert.equal(rarityOf(plate), null);
  assert.ok(value(plate) > 0);
  assert.equal(mostValuableDrop([plate, rare]), rare);
  assert.equal(mostValuableDrop([rare, unique('epic'), plate]), unique('epic'));
  assert.equal(mostValuableDrop([unique('epic'), unique('legendary')]), unique('legendary'));
  assert.equal(mostValuableDrop(['scrap.1', 'scrap.3']), 'scrap.3');
  assert.equal(mostValuableDrop([]), undefined);
});

test('raids by one rival fold into one line with the net obols', () => {
  const raid = (bot: string, gold: number): RaidRecord =>
    ({ at: NOW, bot, cl: 5, won: gold > 0, draw: false, gold, infamy: 0, seed: 1, map: 'temple', slots: [] });
  const folded = foldRaids([raid('Senna', 900), raid('Varro', -50), raid('Senna', 1000), raid('Senna', -20)]);
  assert.deepEqual(folded.map(r => [r.bot, r.raids.length, r.gold]), [['Senna', 3, 1880], ['Varro', 1, -50]]);
});

test('links show what is waiting, most useful first, and at most three', () => {
  const quiet = shade();
  quiet.hunt = 'shade';
  quiet.unspent = 0;
  assert.deepEqual(awayLinks(quiet, NOW).map(l => l.tab), []);

  const busy = shade();
  busy.unspent = 2;
  busy.level = DELVE_LEVEL;
  assert.equal(awayLinks(busy, NOW)[0].label, 'Spend 2 stat points');
  assert.ok(awayLinks(busy, NOW).some(l => l.tab === 'catacombs'));
  busy.kills = 3;
  const links = awayLinks(busy, NOW);
  assert.equal(links.length, 3);
  assert.equal(links[0].tab, 'shade');
  assert.match(links[1].label, /is ready$/);
});
