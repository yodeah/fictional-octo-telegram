// The Cinder Pit: pairs, odds, stakes and settlement (rules/pit.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { sampleShade } from '../src/rules/build.ts';
import { candidatesFor, CANDIDATES, HOUSE_CUT, maxStake, nextCard, oddsFrom, payoutOf, pitCard, pitRecord, placeWager, PIT_MAP, settle, trialOdds } from '../src/rules/pit.ts';
import { runBout, type SimApi } from '../src/rules/arena/index.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as SimApi;
const shadeAt = (level: number) => { const s = sampleShade('Bettor', level, 'blade', 7); s.purse = 5000; return s; };

test('the same save draws the same pair, and the next card a new one', () => {
  const shade = shadeAt(30);
  const a = pitCard(shade), b = pitCard(shadeAt(30));
  assert.deepEqual(a.fighters.map(f => f.name), b.fighters.map(f => f.name));
  assert.equal(a.seed, b.seed);
  const later = pitCard(shade, 1);
  assert.notEqual(later.seed, a.seed);
  for (let n = 0; n < 30; n++) {
    const card = pitCard(shade, n);
    assert.notEqual(card.fighters[0].name, card.fighters[1].name);
    for (const f of card.fighters) assert.ok(Math.abs(f.level - 30) <= 6, `${f.name} level ${f.level}`);
    assert.ok(Math.abs(card.fighters[0].level - card.fighters[1].level) <= 1);
    assert.notEqual(card.fighters[0].name.split(' ')[0], card.fighters[1].name.split(' ')[0]);
  }
});

test('GIVEN Pit odds WHEN priced THEN they pay less than fair by the house cut', () => {
  const [left, right] = oddsFrom(12, 24);
  assert.equal(left, right);
  assert.ok(Math.abs(left - (1 - HOUSE_CUT) * 2) < .01, String(left));
  const [fav, dog] = oddsFrom(18, 24);
  assert.ok(fav < dog && fav >= 1.05);
  // Every open side returns at most 90% of a fair price; a near-certain winner takes no bets.
  for (let w = 0; w <= 24; w++) {
    const odds = oddsFrom(w, 24), p = Math.min(.94, Math.max(.06, (w + 1) / 26));
    for (const [price, q] of [[odds[0], p], [odds[1], 1 - p]]) {
      assert.ok(price === 0 || price! >= 1.05 && price! * q! <= 1 - HOUSE_CUT + 1e-9, `wins ${w}: ${price}`);
    }
  }
  assert.deepEqual(oddsFrom(24, 24).map(x => x > 0), [false, true]);
  const shade = shadeAt(5);
  assert.match(placeWager(shade, 0, 10, [0, 9])!, /no bets/);
});

test('stakes come out of the purse and are capped by level', () => {
  const shade = shadeAt(10);
  const odds: [number, number] = [1.8, 1.8];
  assert.match(placeWager(shade, 0, 0, odds)!, /at least/);
  assert.match(placeWager(shade, 0, maxStake(shade) + 1, odds)!, /at most/);
  shade.purse = 30;
  assert.match(placeWager(shade, 0, 40, odds)!, /do not have/);
  assert.equal(placeWager(shade, 1, 30, odds), null);
  assert.equal(shade.purse, 0);
  assert.deepEqual(shade.wager, { n: 0, around: 10, side: 1, stake: 30, payout: 54, cands: CANDIDATES });
  assert.match(placeWager(shade, 0, 1, odds)!, /still being fought/);
  nextCard(shade);
  assert.equal(pitRecord(shade).n, 0, 'no skipping while a wager is open');
});

test('GIVEN a wager on a drawn card WHEN it is settled THEN the bout on the card seed pays and the next pair is up', () => {
  const shade = shadeAt(25);
  const card = pitCard(shade);
  const winner = runBout(sim, card.slots, card.seed, PIT_MAP);
  assert.notEqual(winner, null);
  // A lopsided pair can leave the favourite unpriced; this test is about settling, not the price.
  const odds = trialOdds(sim, card, 8).map(x => x || 1.1) as [number, number];
  assert.equal(placeWager(shade, winner as 0 | 1, 100, odds), null);
  const payout = shade.wager!.payout;
  // Levelling up mid-bout does not change the pair that was backed.
  shade.level += 3;
  const done = settle(shade, sim, 0)!;
  assert.equal(done.winner, winner);
  assert.equal(done.returned, payout);
  assert.equal(shade.purse, 5000 - 100 + payout);
  assert.equal(shade.wager, null);
  assert.deepEqual(pitRecord(shade), { n: 1, bouts: 1, won: 1, staked: 100, returned: payout, best: payout - 100 });
  assert.equal(settle(shade, sim, 0), null, 'nothing left to settle');

  const loser = shadeAt(25);
  placeWager(loser, (1 - (winner as number)) as 0 | 1, 100, odds);
  assert.equal(settle(loser, sim, 0)!.returned, 0);
  assert.equal(loser.purse, 4900);
});

test('a saved Pit wager from before the Magic update keeps its winner', () => {
  const shade = shadeAt(20);
  shade.wager = { n: 6, around: 20, side: 0, stake: 20, payout: 42 };
  const result = settle(shade, sim, 0);
  assert.equal(result?.winner, 0);
  assert.equal(result?.returned, 42);
});

test('a wager saved before evened-out pairs replays the first draw', () => {
  const shade = shadeAt(40);
  const first = pitCard(shade, 3, 40, 1);
  assert.equal(pitCard(shade, 3, 40, candidatesFor({ n: 3, around: 40, side: 0, stake: 1, payout: 2 })).fighters[0].name, first.fighters[0].name);
  assert.equal(candidatesFor(null), CANDIDATES);
});

test('GIVEN odds of two decimals WHEN a stake wins THEN it pays the exact product, rounded down', () => {
  assert.equal(payoutOf(100, 1.15), 115);
  for (let cents = 105; cents <= 1500; cents++) for (const stake of [7, 10, 50, 100, 500, 5000]) {
    assert.equal(payoutOf(stake, cents / 100), Number(BigInt(stake) * BigInt(cents) / 100n), `${stake} at ${cents / 100}`);
  }
});

test('the payout shown before a bet is what a win pays, and a draw returns the stake', () => {
  assert.equal(payoutOf(140, 1.3), 182);
  assert.equal(payoutOf(7, 1.3), 9, 'rounded down to whole obols');
  const shade = shadeAt(25);
  assert.equal(placeWager(shade, 0, 140, [1.3, 2]), null);
  assert.equal(shade.wager!.payout, payoutOf(140, 1.3));
  const draw: SimApi = { createBattle: () => ({ winner: null, time: 150, events: [] }), step: () => {} };
  assert.equal(settle(shade, draw, 0)!.returned, 140);
  assert.equal(shade.purse, 5000);
});
