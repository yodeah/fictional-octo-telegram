// Named uniques: rare drops, Workshop masterworks, quest and Slayer rewards (docs/items-plan.md).
// Their numbers live in rules/gear.ts like any other gear. This file says how rare each one is,
// where it comes from and what the dead say about it. Pure data: nothing here changes the shade.

import { item, weapons } from './gear.ts';

export type Rarity = 'rare' | 'epic' | 'legendary';
export const rarityNames: Record<Rarity, string> = { rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

export type UniqueSource =
  | { from: 'drop'; enemy: string[]; chance: number }
  | { from: 'craft' }
  | { from: 'quest'; quest: string }
  | { from: 'slayer' };

export interface Unique { key: string; rarity: Rarity; source: UniqueSource; lore: string }

/** One line per unique. The key carries the metal it comes in. Ordered roughly by the day a player meets it. */
export const uniques: Unique[] = [
  // Drowned Temple, days 1 to 6.
  { key: 'bonesaw@1', rarity: 'rare', source: { from: 'drop', enemy: ['reaver'], chance: 1 / 800 },
    lore: 'Its teeth were filed from the reavers’ own shin bones. It still bites like it remembers them.' },
  { key: 'relic.obol', rarity: 'rare', source: { from: 'quest', quest: 'toll' },
    lore: 'The coin that should have been under your tongue. Late, but it still pays a little of everything.' },
  { key: 'ribbow@2', rarity: 'rare', source: { from: 'drop', enemy: ['archer'], chance: 1 / 1000 },
    lore: 'Strung across a ribcage that once belonged to a very good archer.' },
  { key: 'relic.finger', rarity: 'rare', source: { from: 'drop', enemy: ['archer'], chance: 1 / 2500 },
    lore: 'The draw finger of the Bone Archers’ captain, worn on a thong. It never flinches.' },
  { key: 'tidecaller@2', rarity: 'rare', source: { from: 'drop', enemy: ['lurker'], chance: 1 / 700 },
    lore: 'The Mire Lurkers drag it through the shallows to call the drowned to supper.' },
  { key: 'eagle@2', rarity: 'epic', source: { from: 'drop', enemy: ['legionary'], chance: 1 / 2500 },
    lore: 'A legion standard broken off at the staff and sharpened. The bronze eagle still faces the enemy.' },
  { key: 'crest@3', rarity: 'rare', source: { from: 'drop', enemy: ['centurion'], chance: 1 / 1500 },
    lore: 'The crest runs side to side, so the line can see who to follow into the water.' },
  { key: 'vitis@3', rarity: 'rare', source: { from: 'quest', quest: 'rollcall' },
    lore: 'The vine staff a centurion beat time with. The Workshop learns its pattern.' },
  { key: 'relic.eelskin', rarity: 'rare', source: { from: 'craft' },
    lore: 'Grave-eel skin braided wet around a grave-steel wire. It tightens when a blow comes.' },
  // Molten Forge, days 6 to 25.
  { key: 'censer@4', rarity: 'rare', source: { from: 'drop', enemy: ['cultist'], chance: 1 / 1200 },
    lore: 'The Ember Cultists swing it at the pyres. The smoke finds the eyes of whoever is in front of it.' },
  { key: 'relic.emberheart', rarity: 'epic', source: { from: 'drop', enemy: ['cultist'], chance: 1 / 4000 },
    lore: 'A coal from the first fire of the Forge, carried in a cage of wire. It is never quite out.' },
  { key: 'foundry@4', rarity: 'rare', source: { from: 'craft' },
    lore: 'A thrall’s face plate, riveted shut. Hot slag runs off it like rain.' },
  { key: 'slagmaul@4', rarity: 'epic', source: { from: 'drop', enemy: ['thrall'], chance: 1 / 2500 },
    lore: 'Half hammer, half lump of cooled slag. A Forge Thrall leans it on their shoulder between beatings.' },
  { key: 'needle@4', rarity: 'rare', source: { from: 'drop', enemy: ['duelist'], chance: 1 / 1200 },
    lore: 'Hollow down the middle, so it whistles. The duelists say the last thing you hear is the note.' },
  { key: 'relic.silver', rarity: 'epic', source: { from: 'quest', quest: 'wages' },
    lore: 'Back pay from the ferry, minted before the river had a name.' },
  { key: 'bellows@5', rarity: 'epic', source: { from: 'craft' },
    lore: 'A heavy crossbow with a bellows for a stock. Each bolt leaves white-hot.' },
  { key: 'slagsight@5', rarity: 'rare', source: { from: 'drop', enemy: ['marksman'], chance: 1 / 1200 },
    lore: 'The sight is a bead of obsidian. Through it the smoke goes thin.' },
  { key: 'veil@5', rarity: 'epic', source: { from: 'drop', enemy: ['banshee'], chance: 1 / 1200 },
    lore: 'Pale lace that keeps singing after the banshee is gone. It sings for you now.' },
  { key: 'hawk@5', rarity: 'rare', source: { from: 'slayer' },
    lore: 'The Gaoler’s huntsmen wear it on the long watches above the cells.' },
  // Elysian Garden, days 25 to 90.
  { key: 'rimeheart@5', rarity: 'epic', source: { from: 'drop', enemy: ['revenant'], chance: 1 / 2500 },
    lore: 'A staff of black ice around a heart that stopped in winter. Cold spells come easier through it.' },
  { key: 'relic.chain', rarity: 'epic', source: { from: 'slayer' },
    lore: 'One link from the Chained Gaoler, the one that finally broke.' },
  { key: 'headsman@6', rarity: 'epic', source: { from: 'drop', enemy: ['warden'], chance: 1 / 2500 },
    lore: 'The Grave Wardens’ crescent, worn thin on one side from the block.' },
  { key: 'cage@6', rarity: 'epic', source: { from: 'drop', enemy: ['gaoler'], chance: 1 / 1500 },
    lore: 'A helm with bars for a visor. The Gaoler wore it so the prisoners could watch them smile.' },
  { key: 'stormrod@6', rarity: 'epic', source: { from: 'quest', quest: 'storm' },
    lore: 'A lightning rod from the Garden’s highest terrace, still humming. The Workshop learns its pattern.' },
  { key: 'relic.stormeye', rarity: 'legendary', source: { from: 'drop', enemy: ['wraith'], chance: 1 / 10000 },
    lore: 'The still centre of a Storm Wraith. Hold it and the world goes quiet enough to aim.' },
  { key: 'harvest@7', rarity: 'legendary', source: { from: 'drop', enemy: ['reaper'], chance: 1 / 8000 },
    lore: 'The Garden Reaper’s falx, which cut the olive groves for a thousand years and was never once sharpened.' },
  { key: 'charonsdue@7', rarity: 'legendary', source: { from: 'quest', quest: 'due' },
    lore: 'A longbow strung with mooring rope. Every arrow is a debt collected. The Workshop learns its pattern.' },
  { key: 'lanternblade@8', rarity: 'legendary', source: { from: 'craft' },
    lore: 'A greatsword with a lantern-gold flame along its fuller. In the dark it shows the way to the stair.' },
  { key: 'laurel@8', rarity: 'legendary', source: { from: 'drop', enemy: ['murmillo', 'sagittarius'], chance: 1 / 3000 },
    lore: 'The crown the living gave you on your last good day. The Pit Champions took it from your body.' },
  { key: 'relic.sky', rarity: 'legendary', source: { from: 'quest', quest: 'sky' },
    lore: 'A sliver of blue from the world above, no bigger than a fingernail. Looking into it, you remember the sun.' }
];

/** The unique's type: the weapon or helm id, or relic.<id>. */
export const uniqueType = (key: string) => key.startsWith('relic.') ? key : key.split('@')[0];

const byType = new Map(uniques.map(u => [uniqueType(u.key), u]));

/** The unique entry for any metal, reinforcement or enchantment of a unique item. */
export const uniqueOf = (key: string) => byType.get(uniqueType(key.split('!')[0].split('~')[0].split('+')[0]));

/** How rare an item is, or null for common gear. Old quest weapons are rare; Pit Champion gear is legendary. */
export function rarityOf(key: string): Rarity | null {
  const u = uniqueOf(key);
  if (u) return u.rarity;
  const it = item(key);
  if (!it) return null;
  if (it.kind === 'weapon' && it.def.champion) return 'legendary';
  if (it.kind === 'weapon' && it.sockets === 3) return 'epic';
  if (it.kind === 'weapon' && (it.def.base || it.sockets)) return 'rare';
  if (it.kind === 'charm' && it.amount >= 5) return 'epic';
  if (key === 'charm.ferry' || key === 'charm.hood') return 'rare';
  return null;
}

/** Named unique drop lines for an enemy, rolled with the rest of its table. */
export const uniqueDrops = (enemyId: string) => uniques.flatMap(u =>
  u.source.from === 'drop' && u.source.enemy.includes(enemyId) ? [{ key: u.key, chance: u.source.chance }] : []);

/** Whether a weapon type is a named unique (and so never sold, salvaged or given to bots). */
export const uniqueWeapon = (type: string) => byType.has(type) && Object.hasOwn(weapons, type);
