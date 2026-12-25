// Boons: before a Gloam attack, a raid or a Pit bout each side draws one blessing for that bout. The
// draw comes from the bout's seed, so a replay of the same bout gets the same boons. The engine's
// `boons` in engine/data.js holds the numbers; this file names and describes them for the app.

import type { LineupSlot } from './build.ts';
import { hash } from './rng.ts';

export interface Boon { name: string; text: string; color: string }

export const BOONS: Record<string, Boon> = {
  ember: { name: 'Ember Stride', color: '#ff8a3a', text: 'The first blow within 1.6 s of a dash, roll or blink sets the foe burning for 40% of its damage over 3 s.' },
  storm: { name: 'Storm Chain', color: '#9fd8ff', text: 'Every third clean blow throws lightning at the nearest foe for 35% of its damage.' },
  leech: { name: 'Blood Thirst', color: '#ff5a6e', text: 'Heals 12% of the damage your clean blows deal.' },
  ward: { name: 'Ash Ward', color: '#d9d2c4', text: 'Starts the bout behind a ward that absorbs 8% of your life.' },
  fury: { name: 'Red Fury', color: '#ff4a3a', text: 'Blows deal 20% more while you are below half life.' },
  swift: { name: 'Swift Shade', color: '#a8e8d8', text: 'One more dash, roll or blink charge.' }
};
export const BOON_KEYS = Object.keys(BOONS);

/** The boon a side draws for the bout with this seed. */
export const boonFor = (seed: number, team: number) => BOON_KEYS[(hash(`${seed}:boon:${team}`) >>> 0) % BOON_KEYS.length]!;

/** The same lineup with each side's boon for this bout; teammates share their side's. */
export const withBoons = (slots: LineupSlot[], seed: number): LineupSlot[] =>
  slots.map(s => ({ ...s, entry: { ...s.entry, boon: boonFor(seed, s.team) } }));

/** The boons a lineup carries, one per side: [left, right], null where a side has none. */
export const boonsOf = (slots: LineupSlot[]): [Boon | null, Boon | null] => {
  const of = (team: number) => {
    const key = slots.find(s => s.team === team)?.entry.boon;
    return key ? BOONS[key] ?? null : null;
  };
  return [of(0), of(1)];
};
