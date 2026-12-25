// PvE zones and the enemies in them (plan §1, §4). Each enemy reuses a sim kit, so a later milestone
// can show the hunt in the arena renderer.

import { combatant, type Combatant, type Stats } from './combat.ts';
import { schoolForKit } from './magic.ts';
import { maxHP } from './curve.ts';
import { tierForLevel, weapons, type StatKey } from './gear.ts';
import { uniqueDrops } from './uniques.ts';

export interface Enemy {
  id: string; name: string; level: number; zone: LocationId; kit: string;
  weapon: string; shield: string | null; armor: string;
  charm: StatKey; champion?: string[];
  /** Slayer rank needed to hunt it. These pay more XP and drop soul essence. */
  slayer?: number;
}

export const zones = [
  { id: 'temple', name: 'Drowned Temple', blurb: 'Flooded halls where the newly dead wash up.', arrival: 'The ferry scrapes the flooded steps. Beyond the broken pillars, the horn is already sounding.' },
  { id: 'forge', name: 'Molten Forge', blurb: 'Slag pits and the thralls who stoke them.', arrival: 'The Ferry Bell rings once in the foundry. Deep in the smoke, the hammers answer.' },
  { id: 'garden', name: 'Elysian Garden', blurb: 'Pale terraces kept by the oldest of the dead.', arrival: 'The stair ends under cold olive trees. The moon lights the terraces, but every path leads back to the sand.' }
] as const;

export type LocationId = typeof zones[number]['id'];

export const enemies: [Enemy, ...Enemy[]] = [
  { id: 'shade', name: 'Restless Shade', level: 1, zone: 'temple', kit: 'raider', weapon: 'axe', shield: 'buckler', armor: 'leather', charm: 'a' },
  { id: 'reaver', name: 'Shade Reaver', level: 5, zone: 'temple', kit: 'raider', weapon: 'axe', shield: 'buckler', armor: 'pelt', charm: 's' },
  { id: 'archer', name: 'Bone Archer', level: 10, zone: 'temple', kit: 'huntress', weapon: 'bow', shield: 'buckler', armor: 'leather', charm: 'r' },
  { id: 'lurker', name: 'Mire Lurker', level: 13, zone: 'temple', kit: 'huntress', weapon: 'trident', shield: 'buckler', armor: 'pelt', charm: 'a', slayer: 3 },
  { id: 'legionary', name: 'Drowned Legionary', level: 16, zone: 'temple', kit: 'hoplite', weapon: 'spear', shield: 'tower', armor: 'plate', charm: 'd' },
  { id: 'centurion', name: 'Drowned Centurion', level: 23, zone: 'temple', kit: 'hoplite', weapon: 'sword', shield: 'scutum', armor: 'segmentata', charm: 'd' },
  { id: 'cultist', name: 'Ember Cultist', level: 30, zone: 'forge', kit: 'emberpriest', weapon: 'staff', shield: null, armor: 'robes', charm: 'm' },
  { id: 'husk', name: 'Cinder Husk', level: 34, zone: 'forge', kit: 'breaker', weapon: 'hammer', shield: 'round', armor: 'scale', charm: 's', slayer: 6 },
  { id: 'thrall', name: 'Forge Thrall', level: 37, zone: 'forge', kit: 'breaker', weapon: 'maul', shield: null, armor: 'plate', charm: 's' },
  { id: 'duelist', name: 'Hollow Duelist', level: 44, zone: 'forge', kit: 'duelist', weapon: 'katar', shield: 'round', armor: 'leather', charm: 'a' },
  { id: 'marksman', name: 'Slag Marksman', level: 51, zone: 'forge', kit: 'marksman', weapon: 'crossbow', shield: null, armor: 'cuirass', charm: 'r' },
  { id: 'banshee', name: 'Pale Banshee', level: 55, zone: 'forge', kit: 'frostmage', weapon: 'staff', shield: null, armor: 'mantle', charm: 'm', slayer: 10 },
  { id: 'revenant', name: 'Frost Revenant', level: 58, zone: 'garden', kit: 'frostmage', weapon: 'staff', shield: null, armor: 'robes', charm: 'm' },
  { id: 'warden', name: 'Grave Warden', level: 66, zone: 'garden', kit: 'executioner', weapon: 'glaive', shield: null, armor: 'plate', charm: 'd' },
  { id: 'gaoler', name: 'Chained Gaoler', level: 70, zone: 'garden', kit: 'executioner', weapon: 'flail', shield: 'tower', armor: 'plate', charm: 'd', slayer: 14 },
  { id: 'wraith', name: 'Storm Wraith', level: 74, zone: 'garden', kit: 'stormmage', weapon: 'staff', shield: null, armor: 'robes', charm: 'm' },
  { id: 'reaper', name: 'Garden Reaper', level: 82, zone: 'garden', kit: 'raider', weapon: 'falx', shield: null, armor: 'pelt', charm: 's' },
  { id: 'murmillo', name: 'Pit Champion', level: 90, zone: 'garden', kit: 'murmillo', weapon: 'gladius', shield: 'scutum', armor: 'leather', charm: 'a', champion: ['gladius', 'pilum'] },
  { id: 'sagittarius', name: 'Pit Champion Archer', level: 98, zone: 'garden', kit: 'sagittarius', weapon: 'recurve', shield: null, armor: 'leather', charm: 'r', champion: ['recurve', 'sica'] }
];

export const enemyById = (id: string) => enemies.find(e => e.id === id);

/** Enemies wear gear one tier below what their level allows. */
export const enemyTier = (e: Enemy) => Math.max(1, tierForLevel(e.level) - 1);

// The first shade is frail enough to fight bare-handed on arrival. 75% of the original 68, matching
// maxHP's own reduction so the bare-handed odds against it are unchanged.
// The number is fixed, not derived from maxHP: if you change that formula or level scaling, update it here.
export const enemyHP = (e: Enemy) => e.id === 'shade' ? 51 : Math.round(.6 * maxHP(e.level));

/** Keep the opening enemies familiar, then pace stat growth against the one-point budget. */
export function enemyStats(e: Enemy): Stats {
  const stat = Math.min(e.level, 10 + Math.round((e.level - 10) * .42));
  return { a: stat, s: stat, d: stat, r: stat, m: stat };
}

/** An enemy has 60% of a shade's life, with the opening Restless Shade as the exception. */
export function enemyCombatant(e: Enemy): Combatant {
  const t = enemyTier(e);
  return combatant(e.level, enemyStats(e), {
    weapon: `${e.weapon}@${t}`, shield: e.shield ? `${e.shield}@${t}` : null, armor: `${e.armor}@${t}`, charm: null
  }, enemyHP(e), schoolForKit[e.kit]);
}

export const xpPerKill = (level: number) => Math.round(10 + 4 * level + .04 * level * level);
export const goldPerKill = (level: number) => 1 + Math.floor(level / 2);
/** Charm drops grow with the enemy: +2 at the bottom, +6 from the Pit Champions. */
export const charmAmount = (e: Enemy) => e.champion ? 6 : Math.min(5, 2 + Math.floor(e.level / 25));

export interface DropLine { key: string; chance: number }

/** Each kill rolls every line once. */
/** Odds per kill of a weapon with one socket, and with three. */
export const SOCKET_ODDS = [1 / 1500, 1 / 15000];

export function dropTable(e: Enemy): DropLine[] {
  const t = enemyTier(e), top = tierForLevel(e.level);
  const types = [e.weapon, e.shield, e.armor].filter((x): x is string => !!x && !['gladius', 'recurve'].includes(x));
  const lines: DropLine[] = [{ key: `scrap.${t}`, chance: 1 / 8 }];
  if (e.slayer) lines.push({ key: 'essence', chance: 1 / 12 });
  for (const type of types) lines.push({ key: `${type}@${t}`, chance: 1 / 60 / types.length });
  if (top > t) for (const type of types) lines.push({ key: `${type}@${top}`, chance: 1 / 250 / types.length });
  lines.push({ key: `charm.${e.charm}${charmAmount(e)}`, chance: 1 / 2000 });
  // A rare copy of the enemy's own weapon with empty gem sockets, in its metal.
  const w = weapons[e.weapon];
  if (w && !w.champion && !w.base) {
    lines.push({ key: `${e.weapon}@${t}!.`, chance: SOCKET_ODDS[0]! }, { key: `${e.weapon}@${t}!...`, chance: SOCKET_ODDS[1]! });
  }
  for (const type of e.champion ?? []) lines.push({ key: `${type}@8`, chance: 1 / 400 });
  // Named uniques (rules/uniques.ts): each comes from one or two enemies only.
  lines.push(...uniqueDrops(e.id));
  return lines;
}
