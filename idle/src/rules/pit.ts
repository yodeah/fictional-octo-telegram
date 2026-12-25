// The Cinder Pit: wagers on bouts between two of the damned, drawn at random near your level and
// fought on the Molten Forge. The odds come from trial bouts in the sim with a house cut, and the
// bout itself runs on a seed drawn from the save, so reloading never rerolls a fight. The sim is
// passed in (engine/sim.js), so these rules stay free of the DOM.

import { combatant, combatLevel, dps, type Combatant } from './combat.ts';
import { archetypes, statsFor } from './bots.ts';
import { fighterFrom, lineup, type LineupSlot, type SimFighter } from './build.ts';
import { itemName, tierForLevel } from './gear.ts';
import { hash, Rng } from './rng.ts';
import { note, type Shade } from './shade.ts';
import { withBoons } from './boons.ts';
import { BOUT_STEP } from './arena/index.ts';

export const PIT_MAP = 'forge';
export const HOUSE_CUT = .1;
export const TRIALS = 24;
export const BOUT_LIMIT = 150;

export interface PitFighter {
  name: string; level: number; cl: number; build: string;
  weapon: string; shield: string | null; armor: string; sim: SimFighter;
  /** The idle formula's view of the fighter, used to pick evenly matched pairs. */
  rating: Combatant;
}
export interface PitCard { n: number; seed: number; fighters: [PitFighter, PitFighter]; slots: LineupSlot[] }
/** A stake on one side of card n, drawn around level `around`; payout is what a win returns, stake included. */
export interface Wager {
  n: number; around: number; side: 0 | 1; stake: number; payout: number;
  /** How many pairs were tried when the card was drawn; wagers saved before evened-out pairs omit it and replay the first draw. */
  cands?: number;
}
export interface PitRecord { n: number; bouts: number; won: number; staked: number; returned: number; best: number }

export interface SimApi {
  createBattle(slots: LineupSlot[], seed: number, map: string): { winner: number | null; time: number; events: unknown[]; fighters?: { team: number; hp: number; maxHP: number }[] };
  step(duel: unknown, dt: number): void;
}

const firsts = ['Brakka', 'Ixa', 'Morrow', 'Tarsk', 'Vell', 'Grue', 'Seline', 'Harrow', 'Kael', 'Dregg', 'Yssa', 'Corr',
  'Ruthven', 'Nim', 'Askel', 'Thrane', 'Ulla', 'Fenwick', 'Mord', 'Zara', 'Holt', 'Esk', 'Vosk', 'Lyra', 'Gath', 'Orla'];
const titles = ['the Flayed', 'Cinderborn', 'of the Ninth Pit', 'Ashtongue', 'the Chained', 'Brimjaw', 'Smoulder',
  'the Unforgiven', 'Hookhand', 'Coalheart', 'the Branded', 'Sulphur-Eyed', 'of the Burning Ferry', 'Slagback',
  'the Twice-Burned', 'Embermaw', 'Pitborn', 'the Unrepentant'];

export const pitRecord = (shade: Shade): PitRecord => shade.pit ?? { n: 0, bouts: 0, won: 0, staked: 0, returned: 0, best: 0 };

function damned(rng: Rng, level: number, rival?: PitFighter): PitFighter {
  let first = '', title = '';
  do { first = rng.pick(firsts); title = rng.pick(titles); } while (rival && (rival.name.startsWith(first + ' ') || rival.name.endsWith(' ' + title)));
  const name = `${first} ${title}`;
  let pick = rng.float(), arch = archetypes[0];
  for (const a of archetypes) { if (pick < a.share) { arch = a; break; } pick -= a.share; }
  const kit = rng.pick(arch.kits);
  const tier = Math.max(1, tierForLevel(level) - (rng.chance(.15) ? 1 : 0));
  const stats = statsFor(level, arch.split);
  const weapon = `${kit.weapon}@${tier}`, shield = kit.shield ? `${kit.shield}@${tier}` : null, armor = `${kit.armor}@${tier}`;
  const sim = fighterFrom(name, level, stats, { weapon, shield, armor, charm: null });
  // House builds have fixed starting mana independent of the player's spellbook.
  sim.entry.stats.mana = 70 + stats.m / 2;
  return {
    name, level, cl: combatLevel(stats), build: arch.name, weapon, shield, armor,
    sim, rating: combatant(level, stats, { weapon, shield, armor, charm: null })
  };
}

/** How lopsided a pair looks by the idle formula: 0 for an even fight, larger for a rout. */
const mismatch = (a: PitFighter, b: PitFighter) => {
  const toKillB = b.rating.hp / Math.max(1e-6, dps(a.rating, b.rating));
  const toKillA = a.rating.hp / Math.max(1e-6, dps(b.rating, a.rating));
  return Math.abs(Math.log(toKillB / toKillA));
};
/** Pairs tried per card; the most evenly matched is the one on the sand. */
export const CANDIDATES = 32;
/** The candidate count that draws a wager's card the way it was drawn when it was placed. */
export const candidatesFor = (wager?: Wager | null) => wager ? wager.cands ?? 1 : CANDIDATES;

/** The pair on the sand: the same for the same save, card number and level. */
export function pitCard(shade: Shade, n = pitRecord(shade).n, around = shade.level, candidates = CANDIDATES): PitCard {
  // The first within five levels of you, the second within one of the first: close enough to bet on.
  const clampLevel = (x: number) => Math.max(1, Math.min(100, x));
  let best: [PitFighter, PitFighter] | null = null, bestScore = Infinity;
  for (let k = 0; k < candidates; k++) {
    const rng = new Rng(hash(k === 0 ? `${shade.seed}:pit:${n}` : `${shade.seed}:pit:${n}:${k}`));
    const a = damned(rng, clampLevel(around + rng.int(11) - 5));
    const b = damned(rng, clampLevel(a.level + rng.int(3) - 1), a);
    const score = mismatch(a, b);
    if (score < bestScore) { best = [a, b]; bestScore = score; }
  }
  const [a, b] = best!;
  const seed = hash(`${shade.seed}:pit:${n}:bout`) >>> 0;
  return { n, seed, fighters: [a, b], slots: withBoons(lineup(a.sim, b.sim), seed) };
}

export const gearLine = (f: PitFighter) => [f.weapon, f.shield, f.armor].filter((k): k is string => !!k).map(itemName).join(' · ');

/** Runs a bout to its end without drawing it. Returns the winning side, or null for a draw. */
export function runBout(sim: SimApi, slots: LineupSlot[], seed: number, map = PIT_MAP): number | null {
  return boutResult(sim, slots, seed, map).winner;
}

/** Runs a bout to the end. `margin` is the share of life the winning side has left (0 for a draw):
 * the smaller it is, the closer the fight. */
export function boutResult(sim: SimApi, slots: LineupSlot[], seed: number, map = PIT_MAP): { winner: number | null; margin: number } {
  const duel = sim.createBattle(slots, seed, map);
  while (duel.winner === null && duel.time < BOUT_LIMIT) {
    sim.step(duel, BOUT_STEP);
    duel.events.length = 0;
  }
  const side = (duel.fighters ?? []).filter(f => f.team === duel.winner);
  const max = side.reduce((sum, f) => sum + f.maxHP, 0);
  const margin = duel.winner === null || !max ? 0 : side.reduce((sum, f) => sum + Math.max(0, f.hp), 0) / max;
  return { winner: duel.winner, margin };
}

/** Seeds for the trial bouts behind the odds, never the bout's own. */
export const trialSeed = (card: PitCard, i: number) => (hash(`${card.seed}:trial:${i}`) >>> 0);

/** Odds from trial wins by the left side: what each side returns per obol staked, after the cut.
 * A side so likely to win that it would pay under 1.05 takes no bets (0), so the cut always holds. */
export function oddsFrom(leftWins: number, trials: number): [number, number] {
  const p = Math.min(.94, Math.max(.06, (leftWins + 1) / (trials + 2)));
  const price = (q: number) => { const x = Math.floor((1 - HOUSE_CUT) / q * 100) / 100; return x < 1.05 ? 0 : x; };
  return [price(p), price(1 - p)];
}

export function trialOdds(sim: SimApi, card: PitCard, trials = TRIALS): [number, number] {
  let left = 0;
  for (let i = 0; i < trials; i++) {
    const w = runBout(sim, card.slots, trialSeed(card, i));
    left += w === 0 ? 1 : w === null ? .5 : 0;
  }
  return oddsFrom(left, trials);
}

export const maxStake = (shade: Shade) => Math.max(10, 50 * shade.level);

/** What a winning stake returns, stake included, in whole obols. */
export const payoutOf = (stake: number, odds: number) => Math.floor(stake * odds);

/** Takes the stake from the purse and records the wager. Returns an error to show, or null. */
export function placeWager(shade: Shade, side: 0 | 1, stake: number, odds: [number, number]): string | null {
  if (shade.wager) return 'Your last wager is still being fought.';
  const amount = Math.floor(stake);
  if (!(amount >= 1)) return 'Stake at least one obol.';
  if (amount > shade.purse) return 'You do not have that many obols.';
  if (amount > maxStake(shade)) return `The Pit takes at most ${maxStake(shade)} obols from a shade of your level.`;
  if (!odds[side]) return 'The bookmaker takes no bets on so sure a thing.';
  shade.purse -= amount;
  shade.wager = { n: pitRecord(shade).n, around: shade.level, side, stake: amount, payout: payoutOf(amount, odds[side]), cands: CANDIDATES };
  return null;
}

/** Moves on to the next pair without a stake. */
export function nextCard(shade: Shade) {
  if (shade.wager) return;
  const rec = pitRecord(shade);
  shade.pit = { ...rec, n: rec.n + 1 };
}

export interface Settlement { winner: number | null; returned: number; wager: Wager }

/** Pays out the open wager from the bout's result and moves to the next pair. */
export function settle(shade: Shade, sim: SimApi, now: number): Settlement | null {
  const wager = shade.wager;
  if (!wager) return null;
  const card = pitCard(shade, wager.n, wager.around, candidatesFor(wager));
  const winner = runBout(sim, card.slots, card.seed);
  const returned = winner === null ? wager.stake : winner === wager.side ? wager.payout : 0;
  const rec = pitRecord(shade);
  shade.purse += returned;
  shade.pit = {
    n: Math.max(rec.n, wager.n) + 1, bouts: rec.bouts + 1, won: rec.won + (winner === wager.side ? 1 : 0),
    staked: rec.staked + wager.stake, returned: rec.returned + returned, best: Math.max(rec.best, returned - wager.stake)
  };
  shade.wager = null;
  const backed = card.fighters[wager.side].name;
  note(shade, now, returned > wager.stake ? 'rare' : 'info', winner === null
    ? `The Cinder Pit called a draw. Your ${wager.stake} obols came back.`
    : returned ? `${backed} won in the Cinder Pit: +${returned - wager.stake} obols.`
      : `${backed} fell in the Cinder Pit. Your ${wager.stake} obols burned.`);
  return { winner, returned, wager };
}
