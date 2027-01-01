// Who a hunt is fought by in 3D: a shade and an enemy go in, two of the showcase's figures come out. Only looks: names, numbers and drops stay those
// of the game. A shade who has no figure yet is shown in the 2D arena.

import { defaultAppearance, hairColors, skinTones, type Appearance } from './appearance.ts';
import type { Enemy } from './enemies.ts';
import { item } from './gear.ts';
import type { Shade } from './shade.ts';

/** What he holds, by the names of the showcase's line-up (engine/showcase-lineup.js). */
export type FigureWeapon = 'sword' | 'axe' | 'flail' | 'hammer' | 'crossbow';
export type FigureShield = 'varro' | 'astrid' | 'none';
/** The showcase's fighters, by the same names. */
export type FigureMan = 'goblin' | 'skeleton' | 'lesser' | 'sword' | 'axe' | 'flail' | 'hammer' | 'blades' | 'crossbow' | 'knight' | 'wizard' | 'demon';

export interface HeroFigure {
  name: string; weapon: FigureWeapon; shield: FigureShield;
  hair: 'cropped' | 'braided' | 'bald'; paint: { skin: string; hair: string };
  torso: boolean; arms: boolean; feet: boolean; head: boolean;
}
export interface HuntFigures { hero: HeroFigure; foe: { man: FigureMan; name: string } }

// Each weapon by the moves it is fought with. What is missing here has no figure yet.
const HELD: Partial<Record<string, FigureWeapon>> = {
  sword: 'sword', rapier: 'sword', khopesh: 'sword', gladius: 'sword',
  axe: 'axe', flail: 'flail', maul: 'hammer', heavycrossbow: 'crossbow', crossbow: 'crossbow'
};
const ROUND = ['round', 'buckler'];
const HAIR: Record<Appearance['hair'], HeroFigure['hair']> = { Cropped: 'cropped', Braided: 'braided', Shaved: 'bald' };

// The monsters' looks need not match their names: everybody gets one of the fighters there are, the plain ones first.
export const foes: Record<string, FigureMan> = {
  shade: 'goblin', reaver: 'lesser', archer: 'skeleton', lurker: 'axe', legionary: 'flail', centurion: 'sword',
  cultist: 'wizard', husk: 'lesser', thrall: 'hammer', duelist: 'blades', marksman: 'crossbow', banshee: 'wizard',
  revenant: 'knight', warden: 'hammer', gaoler: 'flail', wraith: 'wizard', reaper: 'demon', murmillo: 'sword', sagittarius: 'crossbow'
};

/** The weapon a shade fights this hunt with: the secondary one if that hits harder (`swapped`). */
function heldBy(shade: Shade, swapped: boolean): FigureWeapon | undefined {
  const held = item((swapped ? shade.equip.reserve : shade.equip.weapon) ?? '');
  return held?.kind === 'weapon' ? HELD[held.def.base ?? held.type] : undefined;
}

function shieldOf(shade: Shade): FigureShield {
  const worn = item(shade.equip.shield ?? '');
  return worn?.kind !== 'shield' ? 'none' : ROUND.includes(worn.type) ? 'astrid' : 'varro';
}

/** Both of them, or null while the shade has no figure: bare hands, a weapon nobody made yet, or any body but a man's. */
export function huntFigures(shade: Shade, enemy: Enemy, swapped: boolean): HuntFigures | null {
  const { skin, hair, color, gender } = shade.appearance ?? defaultAppearance, weapon = heldBy(shade, swapped), man = foes[enemy.id];
  if (!weapon || !man || gender !== 'Man') return null;
  const clad = !!shade.equip.armor;
  return {
    hero: {
      name: shade.name, weapon, shield: shieldOf(shade), hair: HAIR[hair], paint: { skin: skinTones[skin], hair: hairColors[color] },
      torso: clad, arms: clad, feet: clad, head: !!shade.equip.head
    },
    foe: { man, name: enemy.name }
  };
}
