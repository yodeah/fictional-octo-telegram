// Signature effects: one rule of its own for each named unique weapon (rules/uniques.ts).
// Each has an arena half, carried into a rated bout as `stats.sig` (rules/build.ts) and resolved by
// engine/sim.js, and a hunt half, folded into the idle formulas (rules/combat.ts, rules/farm.ts).
// The two halves are tuned to the same size with tools/signatures.ts. Pure data.

/** What engine/sim.js does with a signature. Only rated bouts read it. */
export interface SimSignature {
  kind: 'bleed' | 'burn' | 'undertow' | 'chill' | 'smoke' | 'reap' | 'behead' | 'whistle' | 'clearSight'
    | 'rattle' | 'cadence' | 'standard' | 'arc' | 'toll';
  name: string;
  /** Share of a clean hit dealt again over `secs` (bleed, burn), or healed (reap). */
  share?: number;
  secs?: number;
  /** Burns only from heavy blows. */
  heavyOnly?: boolean;
  /** Burning blows also go through half the armor. */
  pierce?: boolean;
  /** Share of the burn the wielder heals. */
  heal?: number;
  /** undertow: pull toward the wielder; smoke: accuracy lost; behead: life share below which it bites. */
  pull?: number;
  accuracy?: number;
  below?: number;
  /** Damage multiplier when it applies (behead, cadence, standard, arc's own bolt). */
  bonus?: number;
  /** Extra critical chance (whistle), share a glance deals (clearSight), chance to arc. */
  chance?: number;
  /** rattle: bonus per hit in a row, its cap and how long the chain lasts; cadence: every nth hit. */
  step?: number;
  max?: number;
  window?: number;
  every?: number;
  stance?: number;
  color?: string;
}

/** What the signature is worth in the idle formulas. */
export interface HuntSignature {
  /** Damage multiplier (damage over time, chains, rhythm). */
  power?: number;
  /** Multiplier on the enemy's damage a second (slows, chills, smoke, pins). */
  foeDps?: number;
  /** Share of the damage dealt healed back during the fight. */
  leech?: number;
  /** Extra critical chance. */
  crit?: number;
  /** Share of damage a glance deals instead of 25%. */
  glance?: number;
  /** Damage multiplier once the enemy is below this share of its life (Infinity: finished there). */
  execute?: { below: number; bonus: number };
  /** Blows meet half the armor. */
  pierce?: boolean;
  /** Obols a kill multiplier. */
  obols?: number;
}

export interface Signature { sim: SimSignature; hunt: HuntSignature; summary: string }

/** By unique weapon type (gear.ts). */
export const signatures: Record<string, Signature> = {
  bonesaw: {
    sim: { kind: 'bleed', name: 'Serrated', share: .25, secs: 3 },
    hunt: { power: 1.1 },
    summary: 'Clean hits make the foe bleed for 25% more over 3 s.'
  },
  ribbow: {
    sim: { kind: 'rattle', name: 'Rattling volley', step: .1, max: .5, window: 3 },
    hunt: { power: 1.16 },
    summary: 'Each clean shot in a row hits 10% harder, up to 50%. The chain breaks after 3 s without a hit.'
  },
  tidecaller: {
    sim: { kind: 'undertow', name: 'Undertow', pull: .5, secs: 1.6, stance: 1.35 },
    hunt: { foeDps: .8 },
    summary: 'Clean hits drag the foe off balance toward you (35% more stance damage) and slow them for 1.6 s.'
  },
  eagle: {
    sim: { kind: 'standard', name: 'Eagle’s point', bonus: 1.12, stance: 1.25 },
    hunt: { power: 1.06 },
    summary: 'Hits with the very tip deal 12% more and 25% more stance damage, and drive the foe back.'
  },
  vitis: {
    sim: { kind: 'cadence', name: 'Beat time', every: 3, bonus: 1.3, stance: 1.8 },
    hunt: { power: 1.09 },
    summary: 'Every third clean hit deals 30% more and nearly double the stance damage.'
  },
  censer: {
    sim: { kind: 'smoke', name: 'Pyre smoke', accuracy: .3, secs: 2.5 },
    hunt: { foeDps: .88 },
    summary: 'Clean hits fill the foe’s eyes with smoke: 30% less accuracy for 2.5 s.'
  },
  needle: {
    sim: { kind: 'whistle', name: 'Last note', chance: .22 },
    hunt: { crit: .22 },
    summary: 'Critical hits come 22% more often.'
  },
  slagmaul: {
    sim: { kind: 'burn', name: 'Molten slag', share: .25, secs: 3, heavyOnly: true, color: '#ff8a2a' },
    hunt: { power: 1.1 },
    summary: 'Heavy blows leave burning slag: 25% more as fire over 3 s.'
  },
  bellows: {
    sim: { kind: 'burn', name: 'White-hot', share: .25, secs: 2, pierce: true, color: '#fff0c0' },
    hunt: { power: 1.06, pierce: true },
    summary: 'Bolts go through half the armor and burn for 25% more over 2 s.'
  },
  slagsight: {
    sim: { kind: 'clearSight', name: 'Clear sight', chance: .75 },
    hunt: { glance: .75 },
    summary: 'A shot that misses its mark still deals 75% instead of 25%.'
  },
  rimeheart: {
    sim: { kind: 'chill', name: 'Rime', secs: .7 },
    hunt: { foeDps: .85 },
    summary: 'Every clean hit chills the foe for 0.7 s: slower steps, slower blows.'
  },
  headsman: {
    sim: { kind: 'behead', name: 'Headsman’s due', below: .2 },
    // Many kills land from above the mark, so the hunt counts a smaller share.
    hunt: { execute: { below: .12, bonus: Infinity } },
    summary: 'A clean hit that leaves the foe below 20% life finishes them.'
  },
  stormrod: {
    sim: { kind: 'arc', name: 'Chain lightning', chance: .22, bonus: .5, color: '#bfe6ff' },
    hunt: { power: 1.13 },
    summary: '22% of clean hits arc for another 50% as lightning, to a second foe when there is one.'
  },
  harvest: {
    sim: { kind: 'reap', name: 'Reap', share: .15 },
    hunt: { leech: .15 },
    summary: 'Heals 15% of the damage it deals.'
  },
  charonsdue: {
    sim: { kind: 'toll', name: 'Moored', secs: 1.1 },
    hunt: { foeDps: .93, obols: 1.25 },
    summary: 'Clean shots moor the foe in place for 1.1 s. Hunts pay 25% more obols a kill.'
  },
  lanternblade: {
    sim: { kind: 'burn', name: 'Lantern flame', share: .35, secs: 3, heal: .6, color: '#ffd76a' },
    hunt: { power: 1.1, leech: .06 },
    summary: 'Clean hits set the foe alight for 35% more over 3 s, and the flame heals you for most of it.'
  },
  // The hundred (docs/items-100.md).
  flotsam: {
    sim: { kind: 'rattle', name: 'Shipwreck', step: .08, max: .4, window: 3 },
    hunt: { power: 1.12 },
    summary: 'Each clean hit in a row lands 8% harder, up to 40%. The chain breaks after 3 s without a hit.'
  },
  spatha: {
    sim: { kind: 'bleed', name: 'Salt in the wound', share: .2, secs: 3 },
    hunt: { power: 1.08 },
    summary: 'Clean hits make the foe bleed for 20% more over 3 s.'
  },
  knucklebone: {
    sim: { kind: 'rattle', name: 'Knucklebones', step: .1, max: .4, window: 3.5 },
    hunt: { power: 1.12 },
    summary: 'Each clean shot in a row hits 10% harder, up to 40%. The chain breaks after 3.5 s without a hit.'
  },
  leister: {
    sim: { kind: 'undertow', name: 'Barbed tines', pull: .4, secs: 1.4, stance: 1.3 },
    hunt: { foeDps: .84 },
    summary: 'Clean hits hook the foe toward you (30% more stance damage) and slow them for 1.4 s.'
  },
  barnacle: {
    sim: { kind: 'cadence', name: 'Breakers', every: 3, bonus: 1.3, stance: 1.6 },
    hunt: { power: 1.09 },
    summary: 'Every third clean hit deals 30% more and 60% more stance damage.'
  },
  tribune: {
    sim: { kind: 'cadence', name: 'Drill', every: 2, bonus: 1.12, stance: 1.3 },
    hunt: { power: 1.12 },
    summary: 'Every second clean hit deals 12% more and 30% more stance damage.'
  },
  scourge: {
    sim: { kind: 'bleed', name: 'Knotted lash', share: .12, secs: 3 },
    hunt: { power: 1.1 },
    summary: 'Clean hits make the foe bleed for 12% more over 3 s.'
  },
  pyretongue: {
    sim: { kind: 'burn', name: 'Pyre tongue', share: .18, secs: 3, color: '#ff9a3a' },
    hunt: { power: 1.1 },
    summary: 'Clean hits set the foe alight for 18% more over 3 s.'
  },
  huskbreaker: {
    sim: { kind: 'burn', name: 'Cracked crust', share: .2, secs: 3, color: '#ff7a2a' },
    hunt: { power: 1.1 },
    summary: 'Clean hits crack the foe’s crust and burn for 20% more over 3 s.'
  },
  kilnaxe: {
    sim: { kind: 'rattle', name: 'Ringing glaze', step: .1, max: .4, window: 3 },
    hunt: { power: 1.12 },
    summary: 'Each clean hit in a row lands 10% harder, up to 40%. The chain breaks after 3 s without a hit.'
  },
  chainhook: {
    sim: { kind: 'undertow', name: 'Hook and haul', pull: .55, secs: 1.5, stance: 1.35 },
    hunt: { foeDps: .82 },
    summary: 'Clean hits haul the foe toward you (35% more stance damage) and slow them for 1.5 s.'
  },
  anviltongue: {
    sim: { kind: 'burn', name: 'Anvil heat', share: .25, secs: 3, color: '#ffb050' },
    hunt: { power: 1.1 },
    summary: 'Clean hits sear the foe for 25% more over 3 s.'
  },
  wisp: {
    sim: { kind: 'smoke', name: 'Smoke wisp', accuracy: .25, secs: 2.5 },
    hunt: { foeDps: .82 },
    summary: 'Clean hits leave smoke in the foe’s eyes: 25% less accuracy for 2.5 s.'
  },
  twinfang: {
    sim: { kind: 'whistle', name: 'Second fang', chance: .2 },
    hunt: { crit: .2 },
    summary: 'Critical hits come 20% more often.'
  },
  sootbow: {
    sim: { kind: 'clearSight', name: 'Soot sight', chance: .65 },
    hunt: { glance: .65 },
    summary: 'A shot that misses its mark still deals 65% instead of 25%.'
  },
  cindersling: {
    sim: { kind: 'burn', name: 'Live coal', share: .18, secs: 2.5, color: '#ff8a2a' },
    hunt: { power: 1.11 },
    summary: 'Clean shots burn for 18% more over 2.5 s.'
  },
  keening: {
    sim: { kind: 'smoke', name: 'Keening', accuracy: .3, secs: 3 },
    hunt: { foeDps: .86 },
    summary: 'Clean hits fill the foe’s ears with keening: 30% less accuracy for 3 s.'
  },
  wintergrove: {
    sim: { kind: 'chill', name: 'Winter grove', secs: .6 },
    hunt: { foeDps: .8 },
    summary: 'Every clean hit chills the foe for 0.6 s: slower steps, slower blows.'
  },
  hoarfrost: {
    sim: { kind: 'chill', name: 'Hoarfrost', secs: .5 },
    hunt: { foeDps: .89 },
    summary: 'Every clean shot chills the foe for 0.5 s: slower steps, slower blows.'
  },
  mattock: {
    sim: { kind: 'cadence', name: 'Dig', every: 3, bonus: 1.35, stance: 1.8 },
    hunt: { power: 1.1 },
    summary: 'Every third clean hit deals 35% more and nearly double the stance damage.'
  },
  lychgate: {
    sim: { kind: 'burn', name: 'Grave-light', share: .32, secs: 3, heal: .5, color: '#b8ffc8' },
    hunt: { power: 1.08, leech: .04 },
    summary: 'Clean hits light the foe with grave-fire for 32% more over 3 s, and the fire heals you for half of it.'
  },
  turnkey: {
    sim: { kind: 'toll', name: 'Locked in', secs: .9 },
    hunt: { foeDps: .92, obols: 1.15 },
    summary: 'Clean hits lock the foe in place for 0.9 s. Hunts pay 15% more obols a kill.'
  },
  shackle: {
    sim: { kind: 'toll', name: 'Shackled', secs: 1 },
    hunt: { foeDps: .93, obols: 1.1 },
    summary: 'Clean shots shackle the foe in place for 1 s. Hunts pay 10% more obols a kill.'
  },
  thunderhead: {
    sim: { kind: 'arc', name: 'Thunderhead', chance: .2, bonus: .5, color: '#d0e0ff' },
    hunt: { power: 1.12 },
    summary: '20% of clean hits arc for another 50% as lightning, to a second foe when there is one.'
  },
  squall: {
    sim: { kind: 'arc', name: 'Squall', chance: .2, bonus: .45, color: '#c8e8ff' },
    hunt: { power: 1.1 },
    summary: '20% of clean shots arc for another 45% as lightning, to a second foe when there is one.'
  },
  gleaner: {
    sim: { kind: 'reap', name: 'Glean', share: .14 },
    hunt: { leech: .14 },
    summary: 'Heals 14% of the damage it deals.'
  },
  orchard: {
    sim: { kind: 'bleed', name: 'Pruning', share: .3, secs: 3 },
    hunt: { power: 1.12 },
    summary: 'Clean hits make the foe bleed for 30% more over 3 s.'
  },
  sanddrinker: {
    sim: { kind: 'reap', name: 'Drinks the sand', share: .08 },
    hunt: { leech: .16 },
    summary: 'Heals 8% of the damage it deals.'
  },
  dawnstring: {
    sim: { kind: 'rattle', name: 'First light', step: .12, max: .6, window: 3 },
    hunt: { power: 1.14 },
    summary: 'Each clean shot in a row hits 12% harder, up to 60%. The chain breaks after 3 s without a hit.'
  },
  brokenstair: {
    sim: { kind: 'burn', name: 'The climb', share: .3, secs: 3, heavyOnly: true, heal: .4, color: '#ffe0a0' },
    hunt: { power: 1.1, leech: .04 },
    summary: 'Heavy blows burn for 30% more over 3 s, and the burn heals you for part of it.'
  }
};

/** The signature of a weapon key or type, if it is a named unique that has one. */
export function signatureOf(key: string | null | undefined): Signature | null {
  if (!key) return null;
  const type = key.split('@')[0]!;
  return Object.hasOwn(signatures, type) ? signatures[type]! : null;
}
