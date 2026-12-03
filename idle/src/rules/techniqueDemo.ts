// Stages each technique for the Techniques page: a sample shade who has just that technique fights an
// enemy in the arena sim, and the first seed in which it fires is the clip. The clip runs from a
// moment before the technique to a moment after, then loops. Pure data: no DOM, and the save is
// never touched. The sim is passed in (engine/sim.js), like the rest of the rules.

import { defaultAppearance, skinTones, hairColors, type Appearance } from './appearance.ts';
import { activeBook, grimoires } from './magic.ts';
import { fighterFrom, lineup, enemyFighter, type LineupSlot } from './build.ts';
import { maxHP } from './curve.ts';
import { enemyById } from './enemies.ts';
import { tierForLevel } from './gear.ts';
import { milestone, milestones, type MilestoneId } from './milestones.ts';
import { hash } from './rng.ts';
import type { Stats } from './combat.ts';

const STEP = 1 / 60;
const LEVEL = 60;
const SEEDS = 120;
const SEARCH_LIMIT = 45;
/** Seconds of the clip before and after the moment the technique fires. */
export const LEAD = 2, TAIL = 2.2;
export const DEMO_MAP = 'temple';

interface DemoEvent { type: string; who?: number; by?: number; name?: string; heavy?: boolean }
interface DemoDuel { time: number; winner: number | null; events: DemoEvent[] }
export interface DemoSim {
  createBattle(slots: LineupSlot[], seed: number, map: string): DemoDuel;
  step(duel: DemoDuel, dt: number): void;
}

interface Setup {
  weapon: string; shield?: string; armor?: string; foe: string;
  /** Share of the shade's life it fights with; some techniques need it hurt. */
  hp?: number;
  /** Matches the sim event that shows the technique at work, when it has no callout of its own. */
  find?: (e: DemoEvent) => boolean;
}

const blade: Setup = { weapon: 'sword', shield: 'round', foe: 'centurion' };
const bow: Setup = { weapon: 'bow', shield: 'buckler', foe: 'centurion' };
const staff: Setup = { weapon: 'staff', armor: 'robes', foe: 'legionary' };
const guard: Setup = { weapon: 'sword', shield: 'round', foe: 'reaper' };
const heavy: Setup = { weapon: 'maul', foe: 'legionary' };

const setups: Record<MilestoneId, Setup> = {
  bash: { ...blade, find: e => e.type === 'bash' && e.who === 0 },
  drivingBash: { ...blade, find: e => e.type === 'bash' && e.who === 0 },
  counterBash: blade,
  shieldbreaker: blade,
  lastStand: { ...guard, hp: .3 },
  sureCut: blade,
  findTheGap: blade,
  mastersTiming: blade,
  heavyHand: { ...heavy, find: e => e.type === 'hit' && e.by === 0 && !!e.heavy },
  followThrough: heavy,
  sunder: { ...heavy, find: e => e.type === 'block' && e.who === 1 },
  earthshaker: heavy,
  brace: guard,
  steadyGuard: guard,
  secondWind: { ...guard, hp: .6 },
  holdFast: guard,
  snapDraw: bow,
  pinningShot: bow,
  deadeye: bow,
  ashStep: staff,
  ward: staff,
  echo: staff
};

/** A shade with just this technique: every stat comfortably high, the ones it asks for at their mark. */
function stagedFighter(id: MilestoneId, appearance: Appearance, name: string) {
  const setup = setups[id], { rank, shield } = milestones[id] as { rank: Partial<Stats>; shield?: true };
  const stats: Stats = { a: 25, s: 25, d: 25, r: 25, m: 25 };
  for (const [key, value] of Object.entries(rank) as [keyof Stats, number][]) stats[key] = Math.max(stats[key], value);
  if (setup.weapon === 'bow') stats.r = Math.max(stats.r, 45);
  if (setup.weapon === 'staff') stats.m = Math.max(stats.m, 45);
  const t = tierForLevel(LEVEL);
  const loadout = {
    weapon: `${setup.weapon}@${t}`, shield: setup.shield ? `${setup.shield}@${t}` : null,
    armor: `${setup.armor ?? 'leather'}@${t}`, charm: null
  };
  const spells = setup.weapon === 'staff' ? grimoires[activeBook(undefined, stats.m)].spells : undefined;
  const fighter = fighterFrom(name, LEVEL, stats, loadout, Math.round(maxHP(LEVEL) * (setup.hp ?? 1)), spells);
  const { entry } = fighter;
  entry.stats!.milestones = { [id]: milestone(id).name, ...(shield ? { bash: milestone('bash').name } : null) };
  entry.appearance = { skin: skinTones[appearance.skin], hair: appearance.hair, color: hairColors[appearance.color], gender: appearance.gender, bare: false, unarmed: false };
  return fighter;
}

/** The two fighters of a technique's clip, with the shade wearing this appearance. */
export function demoSlots(id: MilestoneId, appearance: Appearance = defaultAppearance, name = 'Your shade'): LineupSlot[] {
  return lineup(stagedFighter(id, appearance, name), enemyFighter(enemyById(setups[id].foe)!));
}

export interface Demo { id: MilestoneId; seed: number; at: number; start: number; end: number; found: boolean }

/** Searches the seeds for the first bout where the technique fires, and returns the clip around it. */
export function findDemo(sim: DemoSim, id: MilestoneId): Demo {
  const slots = demoSlots(id), { find } = setups[id], name = milestone(id).name;
  const matches = find ?? ((e: DemoEvent) => e.type === 'technique' && e.who === 0 && e.name === name);
  const base = hash(`demo:${id}`) >>> 0;
  for (let i = 0; i < SEEDS; i++) {
    const seed = (base + i) >>> 0, duel = sim.createBattle(slots, seed, DEMO_MAP);
    while (duel.winner === null && duel.time < SEARCH_LIMIT) {
      sim.step(duel, STEP);
      const hit = duel.events.some(matches);
      duel.events.length = 0;
      // A bout that is already over by the time of the technique has no tail to show.
      if (hit && duel.winner === null) return { id, seed, at: duel.time, start: Math.max(0, duel.time - LEAD), end: duel.time + TAIL, found: true };
    }
  }
  return { id, seed: base, at: LEAD, start: 0, end: LEAD + TAIL, found: false };
}

/** The enemy a technique's clip is fought against. */
export const foeName = (id: MilestoneId) => enemyById(setups[id].foe)!.name;
