// Gear, tiers, charms and materials (plan §1, §3.4, §7). Weapon, shield and armor numbers are the
// the arena engine's own (public/engine/data.js); tests/gear.test.ts checks that they still match.

export type Style = 'melee' | 'ranged' | 'magic';
export type StatKey = 'a' | 's' | 'd' | 'r' | 'm';
export type Slot = 'weapon' | 'shield' | 'armor' | 'head' | 'charm';

export interface WeaponDef {
  name: string; style: Style; damage: number; windup: number; recover: number;
  magicAttack?: number; magicDamage?: number; magicNeeded?: number;
  twoHanded?: boolean; spellPower?: number; factor: number; champion?: boolean;
  /** A quest or Slayer weapon: it moves like this arena weapon and hits with its own damage. */
  base?: string;
}
export interface ShieldDef { name: string; defense: number; factor: number; magicDamage?: number }
export interface ArmorDef {
  name: string; style: Style; power: number; defense: number; evasion: number;
  taken: Record<Style, number>; factor: number;
}

export const weapons: Record<string, WeaponDef> = {
  sword: { name: 'Sword', style: 'melee', damage: 13, windup: .30, recover: .34, factor: 1 },
  spear: { name: 'Spear', style: 'melee', damage: 14, windup: .31, recover: .38, factor: 1 },
  axe: { name: 'Axe', style: 'melee', damage: 19, windup: .40, recover: .44, factor: 1.05 },
  mace: { name: 'Mace', style: 'melee', damage: 15, windup: .35, recover: .40, factor: 1 },
  hammer: { name: 'War hammer', style: 'melee', damage: 16, windup: .47, recover: .46, factor: .95 },
  flail: { name: 'Flail', style: 'melee', damage: 17, windup: .35, recover: .4, factor: 1.1 },
  trident: { name: 'Trident', style: 'melee', damage: 14, windup: .31, recover: .38, factor: 1 },
  maul: { name: 'War maul', style: 'melee', damage: 31, windup: .66, recover: .62, twoHanded: true, factor: 1.3 },
  greatsword: { name: 'Greatsword', style: 'melee', damage: 26, windup: .54, recover: .54, twoHanded: true, factor: 1.3 },
  falx: { name: 'Falx', style: 'melee', damage: 26, windup: .43, recover: .45, twoHanded: true, factor: 1.5 },
  rapier: { name: 'Rapier', style: 'melee', damage: 11, windup: .23, recover: .29, factor: 1.15 },
  longbow: { name: 'Longbow', style: 'ranged', damage: 20, windup: .52, recover: .42, twoHanded: true, factor: 1.25 },
  heavycrossbow: { name: 'Heavy crossbow', style: 'ranged', damage: 31, windup: .69, recover: .74, twoHanded: true, factor: 1.4 },
  bow: { name: 'Repeating bow', style: 'ranged', damage: 12, windup: .32, recover: .32, factor: 1 },
  sling: { name: 'Sling', style: 'ranged', damage: 12, windup: .42, recover: .3, factor: .9 },
  crossbow: { name: 'Crossbow', style: 'ranged', damage: 23, windup: .54, recover: .48, factor: 1.15 },
  staff: { name: 'Staff', style: 'magic', damage: 8, windup: .42, recover: .42, spellPower: 1.3, factor: 1.1 },
  reedwand: { name: 'Reed wand', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.35, magicNeeded: 5, magicAttack: 8 },
  cinderstaff: { name: 'Cinder staff', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.6, magicNeeded: 9, magicAttack: 2, magicDamage: 10 },
  katar: { name: 'Katar', style: 'melee', damage: 11, windup: .20, recover: .27, factor: 1 },
  glaive: { name: 'Crescent glaive', style: 'melee', damage: 23, windup: .49, recover: .49, twoHanded: true, factor: 1.35 },
  khopesh: { name: 'Sun khopesh', style: 'melee', damage: 15, windup: .32, recover: .38, factor: 1.15 },
  tidelance: { name: 'Tide lance', style: 'melee', damage: 16, windup: .37, recover: .41, factor: 1.2 },
  // Quest and Slayer weapons (rules/errands.ts, rules/slayer.ts). Never sold by the Sutler.
  cleaver: { name: 'Boilerman’s cleaver', style: 'melee', damage: 21, windup: .40, recover: .44, factor: 1.2, base: 'axe' },
  widow: { name: 'Widow’s edge', style: 'melee', damage: 15, windup: .30, recover: .34, factor: 1.25, base: 'sword' },
  gaff: { name: 'Ferryman’s gaff', style: 'melee', damage: 16, windup: .31, recover: .38, factor: 1.2, base: 'trident' },
  gravepike: { name: 'Warden’s pike', style: 'melee', damage: 16, windup: .31, recover: .38, factor: 1.3, base: 'spear' },
  seamhammer: { name: 'Seam-breaker', style: 'melee', damage: 19, windup: .47, recover: .46, factor: 1.3, base: 'hammer' },
  emberfang: { name: 'Glutton’s fang', style: 'melee', damage: 14, windup: .20, recover: .27, factor: 1.6, base: 'katar' },
  lash: { name: 'Barbed lash', style: 'melee', damage: 20, windup: .35, recover: .4, factor: 1.35, base: 'flail' },
  mourning: { name: 'Mourning bow', style: 'ranged', damage: 14, windup: .32, recover: .32, factor: 1.35, base: 'bow' },
  // Named uniques (rules/uniques.ts): rare drops, masterworks and quest rewards. Never sold by the Sutler.
  bonesaw: { name: 'Reaver’s bonesaw', style: 'melee', damage: 21, windup: .40, recover: .44, factor: 1.25, base: 'axe' },
  ribbow: { name: 'Ribcage bow', style: 'ranged', damage: 14, windup: .32, recover: .32, factor: 1.25, base: 'bow' },
  tidecaller: { name: 'Tidecaller harpoon', style: 'melee', damage: 16, windup: .31, recover: .38, factor: 1.25, base: 'trident' },
  eagle: { name: 'Eagle of the Drowned Legion', style: 'melee', damage: 17, windup: .31, recover: .38, factor: 1.4, base: 'spear' },
  vitis: { name: 'Centurion’s vitis', style: 'melee', damage: 17, windup: .35, recover: .40, factor: 1.25, base: 'mace' },
  censer: { name: 'Pyre-priest’s censer', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.35, magicNeeded: 25, magicAttack: 6, magicDamage: 14, base: 'staff' },
  needle: { name: 'Hollow needle', style: 'melee', damage: 13, windup: .23, recover: .29, factor: 1.3, base: 'rapier' },
  slagmaul: { name: 'Slagborn maul', style: 'melee', damage: 37, windup: .66, recover: .62, twoHanded: true, factor: 1.55, base: 'maul' },
  bellows: { name: 'Bellows crossbow', style: 'ranged', damage: 36, windup: .69, recover: .74, twoHanded: true, factor: 1.6, base: 'heavycrossbow' },
  slagsight: { name: 'Slag-sight crossbow', style: 'ranged', damage: 26, windup: .54, recover: .48, factor: 1.35, base: 'crossbow' },
  rimeheart: { name: 'Rimeheart staff', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.6, magicNeeded: 45, magicAttack: 4, magicDamage: 22, base: 'staff' },
  headsman: { name: 'Headsman’s crescent', style: 'melee', damage: 27, windup: .49, recover: .49, twoHanded: true, factor: 1.6, base: 'glaive' },
  stormrod: { name: 'Stormcaller’s rod', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.65, magicNeeded: 55, magicAttack: 10, magicDamage: 20, base: 'staff' },
  harvest: { name: 'Reaper’s Last Harvest', style: 'melee', damage: 32, windup: .43, recover: .45, twoHanded: true, factor: 1.9, base: 'falx' },
  charonsdue: { name: 'Charon’s Due', style: 'ranged', damage: 25, windup: .52, recover: .42, twoHanded: true, factor: 1.7, base: 'longbow' },
  lanternblade: { name: 'Lanternbearer’s greatsword', style: 'melee', damage: 32, windup: .54, recover: .54, twoHanded: true, factor: 1.8, base: 'greatsword' },
  // The hundred (docs/items-100.md): rare drops across the three zones.
  flotsam: { name: 'Flotsam cudgel', style: 'melee', damage: 17, windup: .35, recover: .40, factor: 1.2, base: 'mace' },
  spatha: { name: 'Brine-eaten spatha', style: 'melee', damage: 15, windup: .30, recover: .34, factor: 1.2, base: 'sword' },
  knucklebone: { name: 'Knucklebone sling', style: 'ranged', damage: 14, windup: .42, recover: .3, factor: 1.15, base: 'sling' },
  leister: { name: 'Eel-catcher’s leister', style: 'melee', damage: 16, windup: .31, recover: .38, factor: 1.2, base: 'trident' },
  barnacle: { name: 'Barnacle hammer', style: 'melee', damage: 18, windup: .47, recover: .46, factor: 1.2, base: 'hammer' },
  tribune: { name: 'Tribune’s spatha', style: 'melee', damage: 16, windup: .30, recover: .34, factor: 1.35, base: 'sword' },
  scourge: { name: 'Scourge of the Drowned', style: 'melee', damage: 19, windup: .35, recover: .4, factor: 1.25, base: 'flail' },
  pyretongue: { name: 'Pyre-tongue staff', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.3, magicNeeded: 28, magicAttack: 5, magicDamage: 13, base: 'staff' },
  huskbreaker: { name: 'Husk-breaker', style: 'melee', damage: 19, windup: .47, recover: .46, factor: 1.25, base: 'hammer' },
  kilnaxe: { name: 'Kiln axe', style: 'melee', damage: 22, windup: .40, recover: .44, factor: 1.25, base: 'axe' },
  chainhook: { name: 'Chain-hook flail', style: 'melee', damage: 20, windup: .35, recover: .4, factor: 1.4, base: 'flail' },
  anviltongue: { name: 'Anvil-tongue greatsword', style: 'melee', damage: 30, windup: .54, recover: .54, twoHanded: true, factor: 1.45, base: 'greatsword' },
  wisp: { name: 'Smoke-wisp rapier', style: 'melee', damage: 12, windup: .23, recover: .29, factor: 1.3, base: 'rapier' },
  twinfang: { name: 'Twin-fang katar', style: 'melee', damage: 13, windup: .20, recover: .27, factor: 1.4, base: 'katar' },
  sootbow: { name: 'Soot-fletched longbow', style: 'ranged', damage: 23, windup: .52, recover: .42, twoHanded: true, factor: 1.35, base: 'longbow' },
  cindersling: { name: 'Cinder sling', style: 'ranged', damage: 14, windup: .42, recover: .3, factor: 1.2, base: 'sling' },
  keening: { name: 'Keening wand', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.45, magicNeeded: 40, magicAttack: 7, magicDamage: 18, base: 'staff' },
  wintergrove: { name: 'Winter-grove spear', style: 'melee', damage: 17, windup: .31, recover: .38, factor: 1.4, base: 'spear' },
  hoarfrost: { name: 'Hoarfrost bow', style: 'ranged', damage: 14, windup: .32, recover: .32, factor: 1.3, base: 'bow' },
  mattock: { name: 'Gravedigger’s mattock', style: 'melee', damage: 20, windup: .47, recover: .46, factor: 1.45, base: 'hammer' },
  lychgate: { name: 'Lychgate greatsword', style: 'melee', damage: 31, windup: .54, recover: .54, twoHanded: true, factor: 1.55, base: 'greatsword' },
  turnkey: { name: 'Turnkey’s flail', style: 'melee', damage: 21, windup: .35, recover: .4, factor: 1.45, base: 'flail' },
  shackle: { name: 'Shackle crossbow', style: 'ranged', damage: 26, windup: .54, recover: .48, factor: 1.35, base: 'crossbow' },
  thunderhead: { name: 'Thunderhead staff', style: 'magic', damage: 8, windup: .42, recover: .42, factor: 1.6, magicNeeded: 60, magicAttack: 9, magicDamage: 22, base: 'staff' },
  squall: { name: 'Squall longbow', style: 'ranged', damage: 24, windup: .52, recover: .42, twoHanded: true, factor: 1.55, base: 'longbow' },
  gleaner: { name: 'Gleaner’s sickle', style: 'melee', damage: 13, windup: .20, recover: .27, factor: 1.5, base: 'katar' },
  orchard: { name: 'Orchard-keeper’s glaive', style: 'melee', damage: 28, windup: .49, recover: .49, twoHanded: true, factor: 1.55, base: 'glaive' },
  sanddrinker: { name: 'Sand-drinker', style: 'melee', damage: 16, windup: .30, recover: .34, factor: 1.8, base: 'sword' },
  dawnstring: { name: 'Dawnstring', style: 'ranged', damage: 15, windup: .32, recover: .32, factor: 1.8, base: 'bow' },
  brokenstair: { name: 'Maul of the Broken Stair', style: 'melee', damage: 39, windup: .66, recover: .62, twoHanded: true, factor: 1.9, base: 'maul' },
  // The two champions' gear: Pit Champion drops only.
  gladius: { name: 'Gladius', style: 'melee', damage: 13, windup: .29, recover: .32, factor: 1.4, champion: true },
  sica: { name: 'Sica', style: 'melee', damage: 12, windup: .23, recover: .29, factor: 1.4, champion: true },
  pilum: { name: 'Pilum', style: 'ranged', damage: 21, windup: .5, recover: .5, factor: 1.4, champion: true },
  recurve: { name: 'Composite bow', style: 'ranged', damage: 18, windup: .38, recover: .34, factor: 1.4, champion: true }
};

export const shields: Record<string, ShieldDef> = {
  buckler: { name: 'Buckler', defense: 11, factor: .7 },
  round: { name: 'Round shield', defense: 20, factor: .8 },
  scutum: { name: 'Scutum', defense: 21, factor: .85 },
  kite: { name: 'Kite shield', defense: 26, factor: .95 },
  codex: { name: 'Wizard’s codex', defense: 0, magicDamage: 15, factor: 1.2 },
  tower: { name: 'Tower shield', defense: 34, factor: 1 }
};

/** Percentage points of spell damage the codex gains with each metal above bronze. */
export const CODEX_STEP = 2;

/** Percent spell damage an offhand adds at its metal. */
export const offhandSpell = (def: ShieldDef, tier: number) => def.magicDamage ? def.magicDamage + CODEX_STEP * (tier - 1) : 0;

export const armors: Record<string, ArmorDef> = {
  sunscale: { name: 'Sunscale harness', style: 'melee', power: 1.07, defense: 4, evasion: .08, factor: 1.2, taken: { melee: 1.02, ranged: 1.09, magic: 1.03 } },
  tideguard: { name: 'Tideguard coat', style: 'melee', power: 1.02, defense: 8, evasion: -.03, factor: 1.3, taken: { melee: 1.04, ranged: 1.06, magic: .86 } },
  scale: { name: 'River scale coat', style: 'melee', power: 1.04, defense: 9, evasion: -.02, factor: 1.2, taken: { melee: .94, ranged: .98, magic: 1.10 } },
  mantle: { name: 'Cinder mantle', style: 'magic', power: 1.07, defense: 5, evasion: .04, factor: 1.25, taken: { melee: 1.08, ranged: 1.06, magic: .88 } },
  plate: { name: 'Plate', style: 'melee', power: 1.06, defense: 12, evasion: 0, factor: 1.4, taken: { melee: .98, ranged: .88, magic: 1.1 } },
  segmentata: { name: 'Lorica segmentata', style: 'melee', power: 1, defense: 10, evasion: -.05, factor: 1.3, taken: { melee: 1, ranged: .9, magic: 1.12 } },
  cuirass: { name: 'Cuirass', style: 'melee', power: 1.03, defense: 6, evasion: .05, factor: 1.1, taken: { melee: 1.02, ranged: .97, magic: 1.04 } },
  leather: { name: 'Leather', style: 'ranged', power: 1.09, defense: 7, evasion: .15, factor: 1.2, taken: { melee: 1.07, ranged: .98, magic: .9 } },
  pelt: { name: 'Wolf pelt', style: 'ranged', power: 1.08, defense: 2, evasion: .2, factor: 1, taken: { melee: 1.1, ranged: 1.0, magic: .92 } },
  robes: { name: 'Robes', style: 'magic', power: 1.12, defense: 3, evasion: .1, factor: 1.2, taken: { melee: 1.05, ranged: 1.08, magic: .98 } },
  mail: { name: 'Grave-mail hauberk', style: 'melee', power: 1.02, defense: 9, evasion: -.01, factor: 1.25, taken: { melee: .95, ranged: .93, magic: 1.08 } },
  linothorax: { name: 'Linen linothorax', style: 'melee', power: 1.04, defense: 5, evasion: .08, factor: 1.1, taken: { melee: 1.03, ranged: .94, magic: 1.02 } },
  bonemail: { name: 'Ossuary lamellar', style: 'melee', power: 1.09, defense: 8, evasion: -.04, factor: 1.4, taken: { melee: .97, ranged: 1.03, magic: 1.08 } },
  hide: { name: 'Boar-hide jerkin', style: 'ranged', power: 1.06, defense: 8, evasion: .1, factor: 1.15, taken: { melee: 1.02, ranged: .95, magic: .97 } },
  cloak: { name: 'Ashen cloak', style: 'ranged', power: 1.11, defense: 1, evasion: .24, factor: 1.2, taken: { melee: 1.12, ranged: 1.04, magic: .94 } },
  gambeson: { name: 'Quilted gambeson', style: 'ranged', power: 1.04, defense: 9, evasion: .05, factor: 1.3, taken: { melee: .97, ranged: .92, magic: 1.02 } },
  shroud: { name: 'Burial shroud', style: 'magic', power: 1.09, defense: 2, evasion: .15, factor: 1.15, taken: { melee: 1.06, ranged: 1.04, magic: .95 } },
  vestment: { name: 'Ember vestments', style: 'magic', power: 1.16, defense: 2, evasion: .06, factor: 1.4, taken: { melee: 1.09, ranged: 1.1, magic: 1 } },
  rimerobe: { name: 'Rime-woven robe', style: 'magic', power: 1.06, defense: 4, evasion: .07, factor: 1.3, taken: { melee: 1.05, ranged: 1.05, magic: .85 } },
  habit: { name: 'Ferryman’s habit', style: 'magic', power: 1.08, defense: 7, evasion: .02, factor: 1.35, taken: { melee: .98, ranged: .97, magic: .97 } }
};

/** Hats and helms for the head slot, worn apart from the armor. Power counts for weapons of their style. */
export interface HelmDef {
  name: string; style: Style; power: number; defense: number; evasion: number; factor: number;
  /** A named unique (rules/uniques.ts): never sold by the Sutler. */
  unique?: boolean;
}
export const helms: Record<string, HelmDef> = {
  galea: { name: 'Crested galea', style: 'melee', power: 1.02, defense: 4, evasion: -.02, factor: .7 },
  cap: { name: 'Feathered leather cap', style: 'ranged', power: 1.02, defense: 2, evasion: .03, factor: .6 },
  cowl: { name: 'Ashen cowl', style: 'magic', power: 1.03, defense: 1, evasion: .02, factor: .6 },
  // Gladiators' helms.
  murmillo: { name: 'Murmillo fish helm', style: 'melee', power: 1.03, defense: 6, evasion: -.03, factor: .9 },
  thraex: { name: 'Thraex griffin helm', style: 'melee', power: 1.04, defense: 5, evasion: -.02, factor: .95 },
  secutor: { name: 'Secutor helm', style: 'melee', power: 1.01, defense: 7, evasion: -.04, factor: .85 },
  // Northern raiders' helms.
  horned: { name: 'Horned spangenhelm', style: 'melee', power: 1.04, defense: 4, evasion: -.01, factor: .8 },
  spectacle: { name: 'Raider’s spectacle helm', style: 'melee', power: 1.02, defense: 6, evasion: -.02, factor: .85 },
  jarl: { name: 'Jarl’s fur-trimmed helm', style: 'melee', power: 1.05, defense: 3, evasion: -.01, factor: .95 },
  winged: { name: 'Valkyrie winged helm', style: 'melee', power: 1.03, defense: 5, evasion: 0, factor: 1 },
  // Knights' helms.
  greathelm: { name: 'Crusader great helm', style: 'melee', power: 1, defense: 8, evasion: -.05, factor: .9 },
  bascinet: { name: 'Hounskull bascinet', style: 'melee', power: 1.02, defense: 7, evasion: -.03, factor: .95 },
  kettle: { name: 'Kettle hat', style: 'melee', power: 1.01, defense: 5, evasion: 0, factor: .7 },
  // Shooters' hats.
  outlaw: { name: 'Outlaw’s feathered hat', style: 'ranged', power: 1.03, defense: 1, evasion: .04, factor: .8 },
  straw: { name: 'Ferry-hand’s straw hat', style: 'ranged', power: 1.01, defense: 1, evasion: .05, factor: .5 },
  // Casters' hats and the skull mask.
  wizard: { name: 'Starry wizard hat', style: 'magic', power: 1.04, defense: 0, evasion: .02, factor: .8 },
  witch: { name: 'Ember witch’s hat', style: 'magic', power: 1.05, defense: 0, evasion: .01, factor: .9 },
  crescent: { name: 'Seer’s crescent hat', style: 'magic', power: 1.03, defense: 1, evasion: .03, factor: .9 },
  skull: { name: 'Ossuary skull mask', style: 'magic', power: 1.04, defense: 3, evasion: 0, factor: 1 },
  // Named uniques (rules/uniques.ts).
  crest: { name: 'Drowned centurion’s crest', style: 'melee', power: 1.05, defense: 6, evasion: -.02, factor: 1.2, unique: true },
  foundry: { name: 'Foundry mask', style: 'melee', power: 1.03, defense: 9, evasion: -.04, factor: 1.2, unique: true },
  veil: { name: 'Banshee’s veil', style: 'magic', power: 1.07, defense: 1, evasion: .05, factor: 1.4, unique: true },
  hawk: { name: 'Hawk-eye visor', style: 'ranged', power: 1.06, defense: 3, evasion: .05, factor: 1.3, unique: true },
  cage: { name: 'Gaoler’s cage helm', style: 'melee', power: 1.03, defense: 11, evasion: -.05, factor: 1.4, unique: true },
  laurel: { name: 'Victor’s laurel', style: 'melee', power: 1.08, defense: 3, evasion: .04, factor: 1.8, unique: true },
  // The hundred (docs/items-100.md).
  kelphood: { name: 'Kelp-wrapped hood', style: 'magic', power: 1.03, defense: 1, evasion: .03, factor: 1, unique: true },
  boarhelm: { name: 'Reaver’s boar helm', style: 'melee', power: 1.04, defense: 4, evasion: -.01, factor: 1, unique: true },
  bonehood: { name: 'Bone-archer’s hood', style: 'ranged', power: 1.04, defense: 2, evasion: .04, factor: 1, unique: true },
  reedmask: { name: 'Mire-reed mask', style: 'ranged', power: 1.03, defense: 3, evasion: .04, factor: 1, unique: true },
  barnaclegalea: { name: 'Barnacled galea', style: 'melee', power: 1.02, defense: 7, evasion: -.03, factor: 1.05, unique: true },
  optio: { name: 'Optio’s plumed helm', style: 'melee', power: 1.06, defense: 7, evasion: -.02, factor: 1.3, unique: true },
  coralmitre: { name: 'Augur’s coral mitre', style: 'magic', power: 1.05, defense: 1, evasion: .03, factor: 1.1, unique: true },
  pyremitre: { name: 'Pyre-priest’s mitre', style: 'magic', power: 1.05, defense: 1, evasion: .03, factor: 1.15, unique: true },
  cindercrown: { name: 'Cinder crown', style: 'magic', power: 1.07, defense: 0, evasion: .03, factor: 1.3, unique: true },
  huskface: { name: 'Husk-face helm', style: 'melee', power: 1.02, defense: 9, evasion: -.03, factor: 1.15, unique: true },
  embervisor: { name: 'Ember-eyed visor', style: 'ranged', power: 1.04, defense: 4, evasion: .03, factor: 1.15, unique: true },
  bellowsmask: { name: 'Bellows mask', style: 'melee', power: 1.04, defense: 7, evasion: -.03, factor: 1.15, unique: true },
  forgemaster: { name: 'Forgemaster’s horned helm', style: 'melee', power: 1.06, defense: 8, evasion: -.03, factor: 1.35, unique: true },
  halfmask: { name: 'Duelist’s half-mask', style: 'melee', power: 1.05, defense: 2, evasion: .05, factor: 1.15, unique: true },
  goggles: { name: 'Soot-glass goggles', style: 'ranged', power: 1.05, defense: 3, evasion: .04, factor: 1.2, unique: true },
  smokehood: { name: 'Smoke-hunter’s hood', style: 'ranged', power: 1.07, defense: 2, evasion: .06, factor: 1.35, unique: true },
  lacecrown: { name: 'Mourner’s lace crown', style: 'magic', power: 1.06, defense: 1, evasion: .04, factor: 1.2, unique: true },
  frostcrown: { name: 'Frost-rimmed crown', style: 'magic', power: 1.08, defense: 2, evasion: .04, factor: 1.4, unique: true },
  rimehelm: { name: 'Rime-crusted helm', style: 'melee', power: 1.03, defense: 9, evasion: -.02, factor: 1.25, unique: true },
  wardenhood: { name: 'Warden’s iron hood', style: 'melee', power: 1.04, defense: 11, evasion: -.04, factor: 1.4, unique: true },
  headsmanhood: { name: 'Executioner’s hood', style: 'melee', power: 1.06, defense: 5, evasion: -.01, factor: 1.25, unique: true },
  ringhelm: { name: 'Turnkey’s ring helm', style: 'melee', power: 1.02, defense: 10, evasion: -.04, factor: 1.25, unique: true },
  belltower: { name: 'Bell-tower helm', style: 'melee', power: 1.05, defense: 12, evasion: -.05, factor: 1.5, unique: true },
  stormcirclet: { name: 'Storm-crowned circlet', style: 'magic', power: 1.09, defense: 2, evasion: .05, factor: 1.5, unique: true },
  thunderveil: { name: 'Thunder veil', style: 'ranged', power: 1.08, defense: 3, evasion: .06, factor: 1.5, unique: true },
  harvestmask: { name: 'Harvest mask', style: 'ranged', power: 1.06, defense: 3, evasion: .05, factor: 1.3, unique: true },
  reapercowl: { name: 'Reaper’s cowl', style: 'magic', power: 1.08, defense: 3, evasion: .05, factor: 1.5, unique: true },
  championfin: { name: 'Champion’s fin helm', style: 'melee', power: 1.07, defense: 9, evasion: -.02, factor: 1.8, unique: true },
  sunvisor: { name: 'Sun-archer’s visor', style: 'ranged', power: 1.09, defense: 4, evasion: .06, factor: 1.8, unique: true },
  oracle: { name: 'Crown of the last oracle', style: 'magic', power: 1.1, defense: 2, evasion: .05, factor: 1.8, unique: true }
};

/**
 * Relics: named charms that raise several stats at once (relic.<id>). They take the charm slot.
 * need is the trained stat checked to wear one.
 */
export interface RelicDef { name: string; bonus: Partial<Record<StatKey, number>>; need: [StatKey, number]; price: number }
export const relics: Record<string, RelicDef> = {
  obol: { name: 'Grave obol', bonus: { a: 1, s: 1, d: 1, r: 1, m: 1 }, need: ['d', 1], price: 2500 },
  finger: { name: 'Fletcher’s finger bone', bonus: { r: 3, a: 2 }, need: ['r', 10], price: 3000 },
  eelskin: { name: 'Eelskin cord', bonus: { d: 3, r: 2 }, need: ['d', 12], price: 3000 },
  emberheart: { name: 'Heart of the Last Ember', bonus: { m: 4, a: 2 }, need: ['m', 30], price: 8000 },
  chain: { name: 'Broken chain link', bonus: { s: 4, d: 3 }, need: ['s', 40], price: 9000 },
  silver: { name: 'Ferryman’s silver', bonus: { a: 2, s: 2, d: 2 }, need: ['d', 30], price: 8000 },
  stormeye: { name: 'Eye of the Storm', bonus: { m: 5, a: 3, d: 2 }, need: ['m', 60], price: 20000 },
  sky: { name: 'Shard of the living sky', bonus: { a: 3, s: 3, d: 3, r: 3, m: 3 }, need: ['d', 1], price: 25000 },
  // The hundred (docs/items-100.md).
  button: { name: 'Drowned man’s button', bonus: { a: 1, d: 1, r: 1 }, need: ['d', 1], price: 1200 },
  salttooth: { name: 'Salt-crusted tooth', bonus: { s: 2, a: 1 }, need: ['s', 5], price: 1200 },
  knuckle: { name: 'Reaver’s knuckle', bonus: { s: 2, a: 2 }, need: ['s', 8], price: 1800 },
  armring: { name: 'Bloodied arm-ring', bonus: { s: 2, d: 2 }, need: ['s', 10], price: 1800 },
  arrowhead: { name: 'Arrowhead necklace', bonus: { r: 2, a: 1, d: 1 }, need: ['r', 8], price: 1800 },
  bonewhistle: { name: 'Bone whistle', bonus: { r: 3, d: 1 }, need: ['r', 12], price: 2000 },
  pearl: { name: 'Mire pearl', bonus: { m: 2, d: 2 }, need: ['m', 8], price: 1800 },
  bognail: { name: 'Bog-iron nail', bonus: { d: 3, s: 1 }, need: ['d', 10], price: 2000 },
  phalera: { name: 'Legion phalera', bonus: { d: 3, a: 2 }, need: ['d', 15], price: 3000 },
  diploma: { name: 'Discharge tablet', bonus: { a: 2, s: 1, d: 1, r: 1 }, need: ['d', 12], price: 3000 },
  torque: { name: 'Centurion’s torque', bonus: { s: 3, a: 2, d: 1 }, need: ['s', 20], price: 5000 },
  votive: { name: 'Votive lamp', bonus: { m: 3, a: 2 }, need: ['m', 18], price: 3000 },
  rosary: { name: 'Ash-bead rosary', bonus: { m: 3, d: 2 }, need: ['m', 25], price: 4000 },
  pyreash: { name: 'Vial of pyre ash', bonus: { m: 4, r: 1 }, need: ['m', 28], price: 4000 },
  brazier: { name: 'Brazier key', bonus: { m: 2, a: 1, s: 1, d: 1, r: 1 }, need: ['m', 30], price: 6000 },
  huskheart: { name: 'Husk-heart cinder', bonus: { s: 3, d: 3 }, need: ['s', 30], price: 6000 },
  kilnbrick: { name: 'Kiln brick shard', bonus: { d: 4, s: 1 }, need: ['d', 30], price: 4000 },
  collar: { name: 'Thrall’s collar', bonus: { s: 4, a: 2 }, need: ['s', 35], price: 6000 },
  brand: { name: 'Thrall’s brand', bonus: { s: 3, d: 2, a: 1 }, need: ['s', 32], price: 5000 },
  anvilchip: { name: 'Anvil chip', bonus: { s: 2, d: 2, a: 2 }, need: ['d', 35], price: 5000 },
  ribbon: { name: 'Duelist’s ribbon', bonus: { a: 3, r: 2 }, need: ['a', 35], price: 5000 },
  mirror: { name: 'Hollow mirror', bonus: { a: 4, d: 2 }, need: ['a', 40], price: 7000 },
  spentbolt: { name: 'Spent bolt', bonus: { r: 4, a: 2 }, need: ['r', 40], price: 6000 },
  monocle: { name: 'Slag monocle', bonus: { r: 4, a: 3 }, need: ['r', 45], price: 8000 },
  palelock: { name: 'Lock of pale hair', bonus: { m: 4, d: 3 }, need: ['m', 45], price: 8000 },
  tear: { name: 'Mourner’s tear', bonus: { m: 3, r: 2, a: 2 }, need: ['m', 42], price: 7000 },
  frozentear: { name: 'Frozen tear', bonus: { m: 5, d: 3 }, need: ['m', 55], price: 12000 },
  snowdrop: { name: 'Snowdrop in glass', bonus: { m: 4, a: 2, r: 1 }, need: ['m', 50], price: 10000 },
  keyring: { name: 'Warden’s ring of keys', bonus: { d: 5, s: 3 }, need: ['d', 60], price: 12000 },
  lychnail: { name: 'Lychgate nail', bonus: { d: 4, a: 3 }, need: ['d', 58], price: 10000 },
  gaolwhistle: { name: 'Gaoler’s whistle', bonus: { a: 4, d: 4 }, need: ['a', 65], price: 14000 },
  manacle: { name: 'Rusted manacle', bonus: { s: 5, d: 4 }, need: ['s', 65], price: 15000 },
  bottled: { name: 'Bottled lightning', bonus: { m: 6, a: 3 }, need: ['m', 70], price: 15000 },
  stormglass: { name: 'Storm-glass bead', bonus: { r: 3, m: 2, a: 2 }, need: ['r', 65], price: 13000 },
  olivepit: { name: 'Olive stone of Elysium', bonus: { a: 2, s: 2, d: 2, r: 2, m: 2 }, need: ['d', 70], price: 16000 },
  whetstone: { name: 'Reaper’s whetstone', bonus: { s: 6, a: 4 }, need: ['s', 75], price: 16000 },
  wristwrap: { name: 'Champion’s wrist-wrap', bonus: { s: 5, a: 4, d: 3 }, need: ['s', 85], price: 22000 },
  thumbring: { name: 'Champion’s thumb ring', bonus: { r: 6, a: 4, d: 2 }, need: ['r', 85], price: 22000 },
  sparrow: { name: 'Sparrow’s feather', bonus: { r: 4, a: 3, m: 3, d: 2 }, need: ['d', 80], price: 22000 },
  sunlit: { name: 'Sunlit coin', bonus: { a: 3, s: 3, d: 3, r: 2, m: 2 }, need: ['d', 88], price: 24000 }
};
const statOrder: StatKey[] = ['a', 's', 'd', 'r', 'm'];
export const relicSummary = (def: RelicDef) => statOrder.filter(k => def.bonus[k]).map(k => `+${def.bonus[k]} ${statNames[k]}`).join(', ');

export const tiers = [
  null,
  { name: 'Bronze', threshold: 1, level: 1 },
  { name: 'Iron', threshold: 10, level: 10 },
  { name: 'Grave-steel', threshold: 16, level: 20 },
  { name: 'Obsidian', threshold: 23, level: 30 },
  { name: 'Ember-forged', threshold: 30, level: 45 },
  { name: 'Styx-tempered', threshold: 38, level: 60 },
  { name: 'Nightglass', threshold: 46, level: 75 },
  { name: 'Lantern-gold', threshold: 55, level: 90 }
] as const;
export const MAX_TIER = 8;

/** Tier used to generate NPC gear and loot at this level. */
export function tierForLevel(level: number): number {
  let tier = 1;
  for (let t = 1; t <= MAX_TIER; t++) if (tiers[t]!.level <= level) tier = t;
  return tier;
}

export const powerBonus = (tier: number) => .05 * (tier - 1);
export const accBonus = (tier: number) => .04 * (tier - 1);
export const armorMul = (tier: number) => .6 + .1 * tier;

export const statNames: Record<StatKey, string> = { a: 'Attack', s: 'Strength', d: 'Defence', r: 'Ranged', m: 'Magic' };
export const styleStat: Record<Style, StatKey> = { melee: 's', ranged: 'r', magic: 'm' };

// Charms add to one stat: charm.<stat><amount>, such as charm.d3.
const charmNames: Record<StatKey, string> = {
  a: "Hunter's tooth", s: 'Ox-bone ring', d: 'Legion signet', r: "Fletcher's knot", m: 'Ember bead'
};
export const FERRY_CHARM = 'charm.ferry';
export const scrapNames = ['', 'Bronze scrap', 'Iron scrap', 'Grave-steel scrap', 'Obsidian shard', 'Ember slag', 'Styx silt', 'Nightglass sliver', 'Lantern-gold flake'];

/** Magic bound into a weapon (rules/enchant.ts). */
export const enchants = {
  ember: { name: 'Ember', power: .08, accuracy: 0, summary: '+8% weapon power' },
  seer: { name: 'Seer', power: 0, accuracy: .12, summary: '+12% accuracy' }
};
export type EnchantId = keyof typeof enchants;

/** Gems set into a weapon's sockets (rules/gems.ts). Each is a letter in the weapon's key. */
export const gems = {
  r: { name: 'Ruby', power: .06, accuracy: 0, summary: '+6% weapon power' },
  s: { name: 'Sapphire', power: 0, accuracy: .08, summary: '+8% accuracy' },
  o: { name: 'Onyx', power: .03, accuracy: .04, summary: '+3% power and +4% accuracy' }
};
export type GemId = keyof typeof gems;
export const gemIds = Object.keys(gems) as GemId[];
/** A weapon has no sockets, one (rare) or three (very rare). */
export const SOCKETS = [1, 3];

export const HOOD = 'charm.hood';
export const HOOD_BONUS = .12;
export const ESSENCE = 'essence';
export const fishNames = ['', 'Ash minnow', 'Reed perch', 'Grave eel', 'Obsidian bass', 'Ember carp', 'Styx pike', 'Night angler', 'Lantern koi'];

export type Item =
  | { kind: 'weapon'; key: string; type: string; tier: number; plus: number; enchant: EnchantId | null; sockets: number; gems: GemId[]; def: WeaponDef }
  | { kind: 'shield'; key: string; type: string; tier: number; def: ShieldDef }
  | { kind: 'armor'; key: string; type: string; tier: number; def: ArmorDef }
  | { kind: 'head'; key: string; type: string; tier: number; def: HelmDef }
  | { kind: 'charm'; key: string; stat: StatKey; amount: number; relic?: RelicDef }
  | { kind: 'scrap'; key: string; tier: number }
  | { kind: 'supply'; key: string; supply: 'fish' | 'food' | 'essence' | 'gem'; tier: number; gem?: GemId };

/** Highest reinforcement a weapon can reach in the Workshop (rules/trades.ts). */
export const MAX_PLUS = 9;
/** Extra weapon power per reinforcement level: +9 adds 27%, about five metals' worth. */
export const PLUS_POWER = .03;
/** Scrap of the weapon's own metal needed to reach a reinforcement level. */
export const reinforceCost = (target: number) => 2 * target;
/** All the scrap a weapon took to reach a reinforcement level. */
export const reinforceScrap = (plus: number) => {
  let total = 0;
  for (let target = 1; target <= plus; target++) total += reinforceCost(target);
  return total;
};

/**
 * Parses an item key: type@tier for gear (weapons may add +N for reinforcement, then ~id for an
 * enchantment), charm.<stat><n>, scrap.<tier>, fish.<tier>, food.<tier> and essence.
 */
export function item(fullKey: string): Item | null {
  const bang = fullKey.indexOf('!');
  const key = bang < 0 ? fullKey : fullKey.slice(0, bang), socketText = bang < 0 ? null : fullKey.slice(bang + 1);
  const at = key.indexOf('@');
  if (socketText !== null && (at < 0 || !/^(?:[.rso]|[.rso]{3})$/.test(socketText))) return null;
  if (at > 0) {
    const [body, enchantText, more] = key.slice(at + 1).split('~');
    const enchant = (enchantText ?? null) as EnchantId | null;
    if (more !== undefined || (enchant !== null && !Object.hasOwn(enchants, enchant))) return null;
    const type = key.slice(0, at), [tierText, plusText, extra] = body!.split('+');
    const tier = Number(tierText), plus = plusText === undefined ? 0 : Number(plusText);
    if (!(tier >= 1 && tier <= MAX_TIER && Number.isInteger(tier)) || extra !== undefined) return null;
    if (!(plus >= 0 && plus <= MAX_PLUS && Number.isInteger(plus)) || plusText === '0' || plusText === '') return null;
    if (Object.hasOwn(weapons, type)) {
      const filled = (socketText ?? '').split('').filter(c => c !== '.') as GemId[];
      return { kind: 'weapon', key: fullKey, type, tier, plus, enchant, sockets: socketText?.length ?? 0, gems: filled, def: weapons[type]! };
    }
    if (plus || enchant || socketText !== null) return null;
    if (Object.hasOwn(shields, type)) return { kind: 'shield', key, type, tier, def: shields[type]! };
    if (Object.hasOwn(armors, type)) return { kind: 'armor', key, type, tier, def: armors[type]! };
    if (Object.hasOwn(helms, type)) return { kind: 'head', key, type, tier, def: helms[type]! };
    return null;
  }
  if (key === FERRY_CHARM) return { kind: 'charm', key, stat: 'd', amount: 2 };
  if (key === HOOD) return { kind: 'charm', key, stat: 'a', amount: 0 };
  const relic = /^relic\.([a-z]+)$/.exec(key);
  if (relic) {
    if (!Object.hasOwn(relics, relic[1]!)) return null;
    const def = relics[relic[1]!]!;
    return { kind: 'charm', key, stat: def.need[0], amount: 0, relic: def };
  }
  if (key === ESSENCE) return { kind: 'supply', key, supply: 'essence', tier: 0 };
  const gem = /^gem\.([rso])$/.exec(key);
  if (gem) return { kind: 'supply', key, supply: 'gem', tier: 0, gem: gem[1] as GemId };
  const fish = /^(fish|food)\.([1-8])$/.exec(key);
  if (fish) return { kind: 'supply', key, supply: fish[1] as 'fish' | 'food', tier: Number(fish[2]) };
  const charm = /^charm\.([asdrm])(\d)$/.exec(key);
  if (charm) return { kind: 'charm', key, stat: charm[1] as StatKey, amount: Number(charm[2]) };
  const scrap = /^scrap\.(\d)$/.exec(key);
  if (scrap && Number(scrap[1]) >= 1 && Number(scrap[1]) <= MAX_TIER) return { kind: 'scrap', key, tier: Number(scrap[1]) };
  return null;
}

export function itemName(key: string): string {
  const it = item(key);
  if (!it) return key;
  if (key === FERRY_CHARM) return 'Ferry Bell (+2 Defence)';
  if (key === HOOD) return 'Gaoler’s hood';
  if (it.kind === 'supply' && it.supply === 'gem') return `${gems[it.gem!].name} gem`;
  if (it.kind === 'supply') return it.supply === 'essence' ? 'Soul essence' : it.supply === 'fish' ? `Raw ${fishNames[it.tier]!.toLowerCase()}` : `Cooked ${fishNames[it.tier]!.toLowerCase()}`;
  if (it.kind === 'charm' && it.relic) return it.relic.name;
  if (it.kind === 'charm') return `${charmNames[it.stat]} (+${it.amount} ${statNames[it.stat]})`;
  if (it.kind === 'scrap') return scrapNames[it.tier]!;
  // Quest weapons and unique helms are proper names, so they keep their capitals.
  const name = (it.kind === 'weapon' && it.def.base) || (it.kind === 'head' && it.def.unique) ? it.def.name : it.def.name.toLowerCase();
  return `${tiers[it.tier]!.name} ${name}${it.kind === 'weapon' && it.plus ? ` +${it.plus}` : ''}${it.kind === 'weapon' && it.enchant ? ` (${enchants[it.enchant].name})` : ''}${it.kind === 'weapon' && it.sockets ? ` [${[...it.gems.map(g => gems[g].name), ...(it.sockets > it.gems.length ? [`${it.sockets - it.gems.length} open`] : [])].join(', ')}]` : ''}`;
}

/** A count and an item name, as in "10 Obsidian shards". Scrap, slag and silt are uncountable and stay as they are. */
export function itemCount(key: string, qty: number): string {
  const name = itemName(key);
  return `${qty} ${qty !== 1 && item(key)?.kind === 'scrap' && /(shard|sliver|flake)$/.test(name) ? `${name}s` : name}`;
}

/** The key of the same weapon at another reinforcement level. */
export function withPlus(fullKey: string, plus: number) {
  const [key, sockets] = fullKey.split('!');
  const [body, enchant] = key!.split('~');
  return body!.split('+')[0] + (plus ? `+${plus}` : '') + (enchant ? `~${enchant}` : '') + (sockets !== undefined ? `!${sockets}` : '');
}

export function withEnchant(fullKey: string, id: EnchantId) {
  const [key, sockets] = fullKey.split('!');
  return `${key!.split('~')[0]}~${id}${sockets !== undefined ? `!${sockets}` : ''}`;
}

/** Whether a weapon has sockets. Such a weapon is kept for good: it can't be sold or salvaged. */
export const socketed = (key: string) => key.includes('!');

/** Power and accuracy the gems in a weapon add. */
export function gemBonus(w: { gems: GemId[] } | null | undefined) {
  let power = 0, accuracy = 0;
  for (const g of w?.gems ?? []) { power += gems[g].power; accuracy += gems[g].accuracy; }
  return { power, accuracy };
}

/** The key with a gem in its first open socket, or null when none is open. */
export function withGem(key: string, gem: GemId): string | null {
  const [main, sockets] = key.split('!');
  if (sockets === undefined || !sockets.includes('.')) return null;
  return `${main}!${sockets.replace('.', gem)}`;
}

const round10 = (x: number) => Math.round(x / 10) * 10;

/** What the Sutler charges; he buys back at 40%. */
export function value(key: string): number {
  const it = item(key);
  if (!it) return 0;
  if (key === HOOD) return 600;
  if (it.kind === 'charm' && it.relic) return it.relic.price;
  if (it.kind === 'charm') return 300 * it.amount * it.amount;
  if (it.kind === 'supply' && it.supply === 'gem') return 2500;
  if (it.kind === 'supply') return it.supply === 'essence' ? 40 : Math.round(4 * 1.9 ** (it.tier - 1)) * (it.supply === 'food' ? 2 : 1);
  if (it.kind === 'scrap') return Math.round(6 * 1.9 ** (it.tier - 1));
  return Math.max(10, round10(120 * 2.2 ** (it.tier - 1) * it.def.factor * (it.kind === 'weapon' ? (1 + .25 * it.plus) * (it.enchant ? 1.4 : 1) : 1)));
}

/**
 * Looted and bought gear sells at 40% of its price, raw scrap at 0.6%. A miner makes 14,400 scrap a day and
 * reaches the best metal in minutes, so a higher rate buries what hunting pays. Forged gear: trades.ts.
 */
export const SCRAP_SELL = .006;
/** What scrap worked into a piece adds to its sale: 1.5 times what it would sell for raw, unrounded. */
export const workedScrapPrice = (tier: number, scrap: number) => 1.5 * SCRAP_SELL * value(`scrap.${tier}`) * scrap;
/**
 * What a sale of `qty` pieces pays. Rounded down once, on the total, so cheap stacks are still worth something.
 * A reinforced or enchanted weapon pays as the plain one plus the scrap reinforcing took, not 40% of its value.
 */
export function salePrice(key: string, qty: number): number {
  const it = item(key);
  if (!it || socketed(key)) return 0;
  if (it.kind === 'scrap') return Math.floor(SCRAP_SELL * (value(key) * qty));
  if (it.kind !== 'weapon') return Math.floor(.4 * (value(key) * qty));
  return Math.floor((.4 * value(`${it.type}@${it.tier}`) + workedScrapPrice(it.tier, reinforceScrap(it.plus))) * qty);
}
export const sellPrice = (key: string) => salePrice(key, 1);

/** Gear and charms take a pack slot each; materials and food stack to 999. */
export const stacks = (key: string) => /^(scrap\.|fish\.|food\.|gem\.|essence$)/.test(key);

export function slotOf(key: string): Slot | null {
  const it = item(key);
  if (!it || it.kind === 'scrap' || it.kind === 'supply') return null;
  return it.kind;
}

/** Equipment checks use trained stats, before any charm bonus. */
export function requirement(key: string) {
  const it = item(key);
  if (!it || it.kind === 'scrap' || it.kind === 'supply') return null;
  const stat: StatKey = it.kind === 'shield' && it.def.magicDamage ? 'm' : it.kind === 'weapon' ? styleStat[it.def.style] : it.kind === 'charm' ? it.stat : 'd';
  if (it.kind === 'charm' && it.relic) return { stat: it.relic.need[0], minimum: it.relic.need[1], label: `${statNames[it.relic.need[0]]} ${it.relic.need[1]}` };
  const minimum = it.kind === 'charm' ? Math.max(1, (it.amount - 2) * 12) : Math.max(tiers[it.tier]!.threshold, it.kind === 'weapon' ? it.def.magicNeeded ?? 1 : 1);
  return { stat, minimum, label: `${statNames[stat]} ${minimum}` };
}

/** Bows, crossbows, slings and staves need both hands except for a buckler on the arm. */
export function shieldAllowed(weaponKey: string | null, shieldKey: string): boolean {
  if (!weaponKey) return true;
  const w = item(weaponKey);
  if (!w || w.kind !== 'weapon') return true;
  if (w.def.twoHanded) return false;
  if (shieldKey.startsWith('codex@')) return w.def.style !== 'ranged';
  if (w.def.style !== 'melee') return shieldKey.startsWith('buckler@');
  return true;
}

export function describe(key: string): string {
  const it = item(key);
  if (!it) return '';
  if (it.kind === 'weapon') {
    const cycle = it.def.windup + .1 + it.def.recover;
    const hands = it.def.twoHanded ? ' · two-handed' : it.def.style === 'magic' ? ' · buckler or codex' : it.def.style === 'ranged' ? ' · buckler only' : '';
    const attack = it.def.magicAttack ? ` · +${it.def.magicAttack} Magic attack` : '';
    const spell = it.def.magicDamage ? ` · +${it.def.magicDamage}% spell damage` : '';
    const dmg = it.def.style === 'magic' ? 'spells' : `${it.def.damage} dmg`;
    const bound = (it.enchant ? ` · enchanted: ${enchants[it.enchant].summary}` : '')
      + (it.sockets ? ` · ${it.gems.length} of ${it.sockets} socket${it.sockets > 1 ? 's' : ''} set${it.gems.length ? `: ${it.gems.map(g => gems[g].summary).join(', ')}` : ''} · cannot be sold` : '');
    return `${it.def.style} · ${dmg} · ${cycle.toFixed(2)} s · +${Math.round((powerBonus(it.tier) + PLUS_POWER * it.plus) * 100)}% power · +${Math.round(accBonus(it.tier) * 100)}% accuracy${attack}${spell}${hands}${bound}`;
  }
  if (it.kind === 'shield' && it.def.magicDamage) return `+${offhandSpell(it.def, it.tier)}% spell damage · 0 armor · cannot block or bash`;
  if (it.kind === 'shield') return `${Math.round(it.def.defense * armorMul(it.tier))} armor`;
  if (it.kind === 'armor') {
    const ev = Math.round(it.def.evasion * 100);
    const resist = (['melee', 'ranged', 'magic'] as const).map(style => {
      const reduction = Math.round((1 - it.def.taken[style]) * 100);
      return `${style} ${reduction >= 0 ? '+' : ''}${reduction}%`;
    }).join(', ');
    return `${Math.round(it.def.defense * armorMul(it.tier))} armor · resistance ${resist} · ${ev >= 0 ? '+' : ''}${ev}% evasion · ${it.def.style} +${Math.round((it.def.power - 1) * 100)}%`;
  }
  if (it.kind === 'head') {
    const ev = Math.round(it.def.evasion * 100);
    return `${Math.round(it.def.defense * armorMul(it.tier))} armor · ${ev >= 0 ? '+' : ''}${ev}% evasion · ${it.def.style} +${Math.round((it.def.power - 1) * 100)}%`;
  }
  if (key === HOOD) return `+${Math.round(HOOD_BONUS * 100)}% damage against your Slayer task on hunts`;
  if (it.kind === 'charm' && it.relic) return relicSummary(it.relic);
  if (it.kind === 'charm') return `+${it.amount} ${statNames[it.stat]}`;
  if (it.kind === 'supply') {
    if (it.supply === 'gem') return `${gems[it.gem!].summary} when set in a weapon's socket at the Workshop. Bought at the Grand Exchange`;
    if (it.supply === 'essence') return 'from Slayer tasks and their quarry, for quests and enchanting';
    return it.supply === 'fish' ? 'cook it at the Workshop before eating' : 'eaten on hunts when chosen as your rations';
  }
  return 'material for smithing';
}
