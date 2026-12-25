import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { awayLinks, foldRaids, mergeAway, mostValuableDrop, obolChange, type AwayReport } from '../src/rules/away.ts';
import { makeBots } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';
import { DELVE_LEVEL } from '../src/rules/catacombs.ts';
import { value } from '../src/rules/gear.ts';
import { catchUp, emptyReport, huntInfo, startHunt } from '../src/rules/farm.ts';
import { enemies } from '../src/rules/enemies.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { catchUpWithRaids, type RaidRecord } from '../src/rules/raid.ts';
import { combatOf, newShade, PACK_SLOTS, type Shade } from '../src/rules/shade.ts';
import { fill } from './fill.ts';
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

test('GIVEN a shade with things waiting WHEN the away links are built THEN at most three show, most useful first', () => {
  const quiet = shade();
  quiet.hunt = 'shade';
  quiet.unspent = 0;
  assert.deepEqual(awayLinks(quiet, NOW).map(l => l.tab), []);

  const busy = shade();
  busy.unspent = 2;
  busy.level = DELVE_LEVEL;
  assert.equal(awayLinks(busy, NOW)[0]!.label, 'Spend 2 stat points');
  assert.ok(awayLinks(busy, NOW).some(l => l.tab === 'catacombs'));
  busy.kills = 3;
  const links = awayLinks(busy, NOW);
  assert.equal(links.length, 3);
  assert.equal(links[0]!.tab, 'shade');
  assert.match(links[1]!.label, /is ready$/);
});

const HOUR = 3600000;
const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;

/** A catch-up as the store makes it: the report and the purse the shade left with. */
function absence(s: Shade, until: number): AwayReport {
  const purseBefore = s.purse;
  return { ...catchUp(s, until), raids: [], purseBefore };
}

/** A shade with a fat purse, so bots raid it while it is away. */
function rich(hunt: string | null): Shade {
  const s = sampleShade('Ledger', 55, 'blade', 11);
  s.created = NOW - 200 * HOUR;
  s.purse = 300000;
  s.lastSeen = NOW - 18 * HOUR;
  s.hunt = hunt;
  return s;
}

function raided(s: Shade): AwayReport {
  const purseBefore = s.purse;
  const { report, raids } = catchUpWithRaids(s, makeBots(s.seed, s.created), NOW, sim);
  return { ...report, raids, purseBefore };
}

test('a hunt that paid less than the raids took shows as a net loss', () => {
  const raid: RaidRecord = { at: NOW, bot: 'Senna', cl: 30, won: false, draw: false, gold: -9354, infamy: 0, seed: 1, map: 'temple', slots: [] };
  const report: AwayReport = { ...emptyReport(28), gold: 6245, raids: [raid], purseBefore: 55000 };
  assert.deepEqual(obolChange(report, 51891), { net: -3109, hunt: 6245, sales: 0, raids: -9354, lost: 0, since: 0 });
});

test('hunting with raids, and raids alone, add up to the change in the purse', () => {
  for (const hunt of ['centurion', null]) {
    const s = rich(hunt);
    const report = raided(s);
    assert.ok(report.raids.length > 0);
    const c = obolChange(report, s.purse);
    assert.equal(c.net, s.purse - 300000);
    assert.equal(c.since, 0, 'every obol is accounted for');
    assert.equal(c.net, c.hunt + c.sales + c.raids - c.lost);
    assert.equal(c.hunt > 0, hunt !== null);
  }
});

test('a draw moves nothing', () => {
  const draw: RaidRecord = { at: NOW, bot: 'Senna', cl: 30, won: false, draw: true, gold: 0, infamy: 0, seed: 1, map: 'temple', slots: [] };
  const c = obolChange({ ...emptyReport(28), raids: [draw], purseBefore: 500 }, 500);
  assert.deepEqual(c, { net: 0, hunt: 0, sales: 0, raids: 0, lost: 0, since: 0 });
});

test('sales from a full Pack are counted apart from the hunt', () => {
  const s = newShade('Test', 'blade', NOW, 1);
  s.pack = fill(PACK_SLOTS);
  s.hunt = 'shade';
  s.lastSeen = NOW;
  const report = absence(s, NOW + 24 * HOUR);
  const c = obolChange(report, s.purse);
  assert.ok(c.sales > 0 && c.hunt > 0);
  assert.equal(c.since, 0);
});

test('a fall takes back what the run won before the absence too', () => {
  const s = newShade('Test', 'blade', NOW, 7);
  s.purse = 1000;
  s.lastSeen = NOW;
  const enemy = enemies.find(e => e.zone === 'temple' && !e.slayer && huntInfo(combatOf(s), e).risky)!;
  assert.equal(startHunt(s, enemy, NOW), null);
  // As if the open game had already won this much on the run.
  s.run!.gold = 400;
  s.purse += 400;
  const report = absence(s, NOW + 6 * HOUR);
  assert.ok(report.fell);
  const c = obolChange(report, s.purse);
  assert.equal(c.net, -400);
  assert.equal(c.lost, c.hunt + c.sales + 400);
  assert.equal(c.since, 0);
});

test('two absences before the report is closed count from the first, with play between shown apart', () => {
  const s = newShade('Test', 'blade', NOW, 1);
  s.purse = 100;
  s.hunt = 'shade';
  s.lastSeen = NOW;
  const first = absence(s, NOW + HOUR);
  assert.equal(obolChange(first, s.purse).since, 0);
  s.purse += 17; // the open game hunts on
  s.lastSeen = NOW + HOUR + 60000;
  const second = absence(s, NOW + 2 * HOUR);
  const merged = mergeAway(first, second);
  const c = obolChange(merged, s.purse);
  assert.equal(merged.purseBefore, 100);
  assert.equal(c.net, s.purse - 100);
  assert.equal(c.hunt, first.gold + second.gold);
  assert.equal(c.since, 17);
});
