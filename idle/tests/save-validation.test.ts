import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { importCode } from '../src/rules/saveCode.ts';
import { decodeShade, readBackup, readShade, saveState } from '../src/rules/saveSafe.ts';
import { choosePreset, newShade, type Shade } from '../src/rules/shade.ts';
import { catchUpWithRaids } from '../src/rules/raid.ts';
import { makeBots } from '../src/rules/bots.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { beginDelve } from '../src/rules/delve.ts';
import { leave } from '../src/rules/catacombs.ts';
import { restock } from '../src/rules/shop.ts';

const current: Shade = JSON.parse(readFileSync(new URL('./fixtures/saves/v1-current.json', import.meta.url), 'utf8'));
const Sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;
const code = (raw: string) => 'AO1.' + Buffer.from(raw).toString('base64url');
const backup = (raw: string) => `{"at":100,"save":${raw}}`;

function reject(raw: string) {
  assert.equal(readShade(raw), null, raw);
  assert.equal(readBackup(backup(raw)), null, raw);
  assert.match(String(importCode(code(raw))), /not a complete gladiator/);
  assert.deepEqual(saveState(raw, backup(raw)), { state: 'damaged', raw, backup: null });
}

test('GIVEN an unknown future version WHEN the three readers try it THEN the raw bytes survive and import explains the version', () => {
  const raw = JSON.stringify({ ...current, v: 2 });
  assert.equal(decodeShade(raw), 'future');
  assert.equal(readShade(raw), null);
  assert.equal(readBackup(backup(raw)), null);
  assert.match(String(importCode(code(raw))), /newer version/);
  assert.deepEqual(saveState(raw, null), { state: 'damaged', raw, backup: null });
});

test('GIVEN a v1 save WHEN mandatory fields are missing or invalid THEN all readers refuse it', () => {
  for (const key of ['name', 'path', 'created', 'seed', 'rng', 'level', 'xp', 'totalXp', 'stats',
    'unspent', 'auto', 'purse', 'equip', 'pack', 'hunt', 'carry', 'lastSeen', 'shop', 'log', 'kills', 'earned']) {
    const raw = Object.fromEntries(Object.entries(current).filter(([field]) => field !== key));
    reject(JSON.stringify(raw));
  }
  for (const fields of [
    { path: 'other' }, { auto: 'unknown' }, { pointBudget: 2 }, { level: 0 }, { level: 101 }, { level: 1.5 },
    { unspent: -1 }, { purse: -2 }, { lastSeen: 'yesterday' }, { carry: -1 }, { shop: { day: 0, stock: [] } },
    { log: [{}] }, { stats: { ...current.stats, a: 0 } }, { stats: { ...current.stats, d: 100 } },
    { stats: { ...current.stats, m: '1' } }, { pack: { 'sword@1': 0 } }, { pack: { 'sword@1': 2.5 } },
    { pack: { 'bad@1': 1 } }, { equip: {} }, { equip: { ...current.equip, weapon: 'round@1' } },
    { equip: { ...current.equip, reserve: 'leather@1' } }, { equip: { ...current.equip, boots: null } },
    { seen: { items: [] } }, { location: 'nowhere' }, { hunt: 'missing' }, { hunt: 'thrall' },
    { task: { enemy: 'missing', left: 1, total: 3 } }, { run: { gold: 0, drops: { 'sword@1': -1 } } },
    { wager: { n: 1, around: 30, side: 2, stake: 40, payout: 90 } },
    { wager: { n: 1, around: 30, side: 0, stake: -1, payout: 90 } },
    { wager: { n: 1, around: 30, side: 0, stake: 10, payout: 20, cands: 0 } }
  ]) reject(JSON.stringify({ ...current, ...fields }));
  reject(JSON.stringify(current).replace('"carry":1.5', '"carry":1e999'));
});

test('GIVEN a live Catacombs room WHEN its references are damaged THEN no reader accepts a broken run', () => {
  const run = current.delve;
  assert.ok(run?.door);
  for (const fields of [
    { v: 2 }, { dungeon: 4 }, { room: -1 }, { length: 0 }, { phase: 'unknown' }, { path: [] },
    { door: null }, { door: { ...run.door, layout: 'missing' } }, { door: { ...run.door, waves: [['missing']] } },
    { door: { ...run.door, waves: null } },
    { boons: [{ id: 'missing', rank: 0 }] }, { champion: null }, { champion: { name: 'Élan', entry: {} } }
  ]) reject(JSON.stringify({ ...current, delve: { ...run, ...fields } }));
});

test('GIVEN a new shade with a signed seed WHEN restored THEN missing optional slots and zero stock still load', () => {
  const shade = newShade('Signed', 'blade', 100, -1);
  delete shade.equip.head;
  shade.shop.stock['sword@1'] = 0;
  assert.deepEqual(readShade(JSON.stringify(shade)), shade);
  assert.equal(readBackup(backup(JSON.stringify(shade)).replace('"at":100', '"at":1e999')), null);
});

test('GIVEN a populated workshop and a run on the landing WHEN restored THEN queued work and the run survive', () => {
  const shade = structuredClone(current);
  shade.delve = null;
  shade.miningXp = 40;
  shade.mine = { tier: 1, started: 100, nextAt: 6100, pending: 2 };
  shade.creel = { tier: 1, started: 100, struck: 1 };
  shade.forge = [{ type: 'sword', tier: 1, qty: 3, made: 0, cost: 4, ms: 18000, started: 100, nextAt: 18100 }];
  shade.quests = ['learn-smithing'];
  shade.book = 'ember';
  shade.task = { enemy: 'shade', total: 15, left: 3 };
  shade.run = { gold: 3, drops: { 'scrap.1': 1 } };
  shade.pit = { n: 1, bouts: 1, won: 0, staked: 1, returned: 0, best: 0 };
  shade.wager = { n: 1, around: 30, side: 0, stake: 40, payout: 90, cands: 32 };
  restock(shade, shade.lastSeen);
  assert.equal(beginDelve(shade, 1, shade.lastSeen), null);
  assert.deepEqual(readShade(JSON.stringify(shade)), JSON.parse(JSON.stringify(shade)));
  assert.ok(shade.delve);
  leave(shade.delve);
  assert.deepEqual(readShade(JSON.stringify(shade)), JSON.parse(JSON.stringify(shade)));
});

test('GIVEN a run at a font or boss WHEN restored THEN the room references are kept', () => {
  const shade = structuredClone(current);
  const run = shade.delve;
  assert.ok(run?.door);
  run.room = run.length - 1;
  run.phase = 'doors';
  run.path = ['fight', 'fight', 'fight', 'font'];
  run.door = { kind: 'font', layout: 'temple', creatures: [], waves: [] };
  assert.deepEqual(readShade(JSON.stringify(shade)), shade);
  run.phase = 'fight';
  reject(JSON.stringify(shade));
  run.path.push('boss');
  run.room++;
  run.door = { kind: 'boss', layout: 'temple-gate', creatures: ['gate-hound'], waves: [['gate-hound']] };
  run.phase = 'over';
  run.end = 'cleared';
  run.boons = [{ id: 'heavy', rank: 1 }];
  shade.catacombs = { runs: 1, best: [5, 0, 0], cleared: [1], waiting: { 1: 12 } };
  assert.deepEqual(readShade(JSON.stringify(shade)), shade);
  delete run.end;
  reject(JSON.stringify(shade));
});

test('GIVEN invalid optional data or a refund that overflows WHEN read THEN all sources refuse the candidate', () => {
  for (const fields of [
    { miningXp: -1 }, { book: 'missing' }, { rations: 9 }, { forged: { 'sword@1': -1 } },
    { locked: [null] }, { quests: [null] }, { pit: {} }, { mine: { tier: 0 } }, { forge: [{ ms: 0 }] },
    { otherShops: { elsewhere: {} } }, { appearance: { ...current.appearance, hair: [] } },
    { pointBudget: undefined, purse: Number.MAX_SAFE_INTEGER, wager: { n: 1, around: 30, side: 0, stake: 1, payout: 2 } }
  ]) reject(JSON.stringify({ ...current, ...fields }));
});

test('GIVEN a Gloam record and a raid WHEN restored THEN the replay is kept and damaged references are rejected', () => {
  const champion = current.delve?.champion;
  assert.ok(champion);
  const raid = { at: 100, bot: 'Probe', cl: 10, won: false, draw: false, gold: -5, infamy: 0,
    map: 'temple', seed: 1, slots: [{ ...champion, team: 0 }, { ...champion, team: 1 }] };
  const shade = { ...current, raids: [raid], sworn: 1, ladder1v1: 5 };
  assert.deepEqual(readShade(JSON.stringify(shade)), shade);
  for (const fields of [
    { sworn: -1 }, { ladder1v1: 0 }, { raids: [{ ...raid, map: 'missing' }] },
    { pk: { ...current.pk, energyAt: null } }, { pk: { ...current.pk, robbed: [] } },
    { catacombs: { ...current.catacombs, best: [] } }, { seen: { ...current.seen, errands: 1 } },
    { delve: { ...current.delve, paid: true } }, { lastSeen: Number.MAX_SAFE_INTEGER }
  ]) reject(JSON.stringify({ ...shade, ...fields }));
});

test('GIVEN a shade raided while away WHEN the save is read again after each visit THEN it is never called damaged', () => {
  const HOUR = 3600e3, start = 1782000000000, shade = newShade('Nyx', 'blade', start - 240 * HOUR, 3);
  Object.assign(shade, { level: 30, unspent: 37, purse: 5000, lastSeen: start });
  choosePreset(shade, 'blade');
  restock(shade, start);
  const bots = makeBots(shade.seed, shade.created);
  let raids = 0;
  for (let visit = 1; visit <= 12; visit++) {
    raids += catchUpWithRaids(shade, bots, start + visit * 8 * HOUR, Sim).raids.length;
    const raw = JSON.stringify(shade);
    assert.deepEqual(readShade(raw), JSON.parse(raw), `visit ${visit} after ${raids} raids`);
  }
  assert.ok(raids > 0, 'somebody raided him');
  assert.ok(shade.raids!.some(raid => !Number.isInteger(raid.at)), 'a raid falls between two milliseconds');
});

test('GIVEN a save with a time that no clock can show WHEN it is read THEN it is refused', () => {
  for (const time of [-1, 8640000000000001, '1782000000000', null]) reject(JSON.stringify({ ...current, lastSeen: time }));
});
