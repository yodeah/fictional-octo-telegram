// Who a hunt is fought by in 3D: a shade and an enemy go in, two of the showcase's figures come out. Only looks: names, numbers and drops stay those
// of the game. A shade who has no figure yet is shown in the 2D arena.

import { defaultAppearance, hairColors, skinTones, type Appearance } from './appearance.ts';
import type { Enemy, LocationId } from './enemies.ts';
import { item } from './gear.ts';
import type { Shade } from './shade.ts';

/** What he holds, by the names of the showcase's line-up (engine/showcase-lineup.js). */
export type FigureWeapon = 'sword' | 'axe' | 'flail' | 'hammer' | 'crossbow' | 'bow' | 'knight' | 'wizard' | 'fists';
/** The weapons made of other ones' pieces, by their names in engine/live-forge.js. */
export type FigureShape = 'rapier' | 'khopesh' | 'katar' | 'warhammer' | 'mace' | 'falx' | 'spear' | 'trident' | 'glaive';
export type FigureShield = 'varro' | 'astrid' | 'none';
/** The showcase's fighters, by the same names. */
export type FigureMan = 'goblin' | 'skeleton' | 'lesser' | 'sword' | 'axe' | 'flail' | 'hammer' | 'blades' | 'crossbow' | 'knight' | 'wizard' | 'demon';

export interface HeroFigure {
  name: string; weapon: FigureWeapon; shape?: FigureShape; shield: FigureShield;
  hair: 'cropped' | 'braided' | 'bald'; paint: { skin: string; hair: string; metal?: string };
  torso: boolean; arms: boolean; feet: boolean; head: boolean;
  /** Whose body it is, if not the man's: hers, or a build between the two. */
  body?: 'woman' | 'between';
  /** What he wears that has a file of its own (engine/live-garment.js), in the metal of its tier. Without it, or until it is there, he is in leather. */
  garments?: { name: string; metal: string }[];
}
export interface HuntFigures { hero: HeroFigure; foe: { man: FigureMan; name: string } }

// Each weapon by the moves it is fought with, and its shape where that is not the sculpted one (engine/live-forge.js). What is missing here, as the sling
// is, has no figure yet.
interface Held { weapon: FigureWeapon; shape?: FigureShape }
const HELD: Partial<Record<string, Held>> = {
  sword: { weapon: 'sword' }, gladius: { weapon: 'sword' }, rapier: { weapon: 'sword', shape: 'rapier' }, khopesh: { weapon: 'sword', shape: 'khopesh' },
  katar: { weapon: 'sword', shape: 'katar' }, axe: { weapon: 'axe' }, hammer: { weapon: 'axe', shape: 'warhammer' }, mace: { weapon: 'axe', shape: 'mace' },
  flail: { weapon: 'flail' }, maul: { weapon: 'hammer' }, greatsword: { weapon: 'knight' }, falx: { weapon: 'knight', shape: 'falx' },
  spear: { weapon: 'knight', shape: 'spear' }, tidelance: { weapon: 'knight', shape: 'spear' }, trident: { weapon: 'knight', shape: 'trident' },
  glaive: { weapon: 'knight', shape: 'glaive' }, heavycrossbow: { weapon: 'crossbow' }, crossbow: { weapon: 'crossbow' }, bow: { weapon: 'bow' }, longbow: { weapon: 'bow' }
};
const STAFF: Held = { weapon: 'wizard' }, BARE: Held = { weapon: 'fists' };
/** The metals by their tier, as they look on a blade: Bronze first, Lantern-gold last. */
export const metals = ['#c8894a', '#a2a9b2', '#cfd8e0', '#57506a', '#d9683f', '#58a69c', '#7468c8', '#f2c455'];
/** The items that have a garment, by their type, and its name in public/models. */
const GARMENTS: Partial<Record<string, string>> = { plate: 'plate' };
const ROUND = ['round', 'buckler'];
const HAIR: Record<Appearance['hair'], HeroFigure['hair']> = { Cropped: 'cropped', Braided: 'braided', Shaved: 'bald' };

// The monsters' looks need not match their names: everybody gets one of the fighters there are, the plain ones first.
export const foes: Record<string, FigureMan> = {
  shade: 'goblin', reaver: 'lesser', archer: 'skeleton', lurker: 'axe', legionary: 'flail', centurion: 'sword',
  cultist: 'wizard', husk: 'lesser', thrall: 'hammer', duelist: 'blades', marksman: 'crossbow', banshee: 'wizard',
  revenant: 'knight', warden: 'hammer', gaoler: 'flail', wraith: 'wizard', reaper: 'demon', murmillo: 'sword', sagittarius: 'crossbow'
};

/** The places there are in 3D, by their names in engine/showcase-arena.js, and the one each zone's hunts take place at. */
export type HuntArena = 'lava' | 'skull';
export const arenas: Record<LocationId, HuntArena> = { temple: 'lava', forge: 'skull', garden: 'lava' };

/** The weapon a shade fights this hunt with: the secondary one if that hits harder (`swapped`), and its fists if it has none. */
function heldBy(shade: Shade, swapped: boolean): (Held & { metal?: string }) | null {
  const held = item((swapped ? shade.equip.reserve : shade.equip.weapon) ?? '');
  if (held?.kind !== 'weapon') return BARE;
  const figure = held.def.style === 'magic' ? STAFF : HELD[held.def.base ?? held.type];
  return figure ? { ...figure, metal: metals[held.tier - 1]! } : null;
}

function shieldOf(shade: Shade): FigureShield {
  const worn = item(shade.equip.shield ?? '');
  return worn?.kind !== 'shield' ? 'none' : ROUND.includes(worn.type) ? 'astrid' : 'varro';
}

function garmentsOf(shade: Shade): NonNullable<HeroFigure['garments']> {
  const worn = item(shade.equip.armor ?? '');
  if (worn?.kind !== 'armor') return [];
  const name = GARMENTS[worn.type];
  return name ? [{ name, metal: metals[worn.tier - 1]! }] : [];
}

/** Both of them, or null while the shade has no figure: a weapon nobody made yet. */
export function huntFigures(shade: Shade, enemy: Enemy, swapped: boolean): HuntFigures | null {
  const { skin, hair, color, gender } = shade.appearance ?? defaultAppearance, held = heldBy(shade, swapped), man = foes[enemy.id];
  if (!held || !man) return null;
  const clad = !!shade.equip.armor, { metal, ...weapon } = held, garments = garmentsOf(shade);
  return {
    hero: {
      name: shade.name, ...weapon, shield: shieldOf(shade), hair: HAIR[hair], paint: { skin: skinTones[skin], hair: hairColors[color], ...metal && { metal } },
      torso: clad, arms: clad, feet: clad, head: !!shade.equip.head, ...garments.length > 0 && { garments },
      ...gender !== 'Man' && { body: gender === 'Woman' ? 'woman' as const : 'between' as const }
    },
    foe: { man, name: enemy.name }
  };
}
