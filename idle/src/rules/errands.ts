// Side quests with skill requirements. Each is done once: meet the ranks, hand over the goods, and
// the reward is yours. Most teach the Workshop a new weapon. The story quest is in rules/quests.ts.

import { ENCHANT_MAGIC, ENCHANT_QUEST } from './enchant.ts';
import { itemName } from './gear.ts';
import { addItem, fits, note, removeItem, type Shade } from './shade.ts';
import { slayerLevel } from './slayer.ts';
import { skillLevel } from './trades.ts';

import { skillOpen, type SkillId } from './skillUnlocks.ts';

export function skillOf(shade: Shade, skill: SkillId): number {
  if (skill === 'magic') return shade.stats.m;
  if (skill === 'slayer') return slayerLevel(shade.slayerXp);
  return skillLevel(shade[`${skill}Xp`]);
}

export interface Errand {
  id: string; title: string; text: string; done: string;
  needs: Partial<Record<SkillId, number>>;
  deliver: Record<string, number>;
  obols: number;
  /** The weapon given on completion, which the Workshop can forge from then on. */
  weapon?: string;
  unlocks?: string;
  /** Days since the shade was made before the quest is offered. */
  afterDays?: number;
  /** Chronicle picture to show when it is not the quest's id. */
  art?: string;
}

export const FORGE_QUEUE_QUEST = 'second-anvil';

/** Whole days this shade has been in Lanternfall, by the clock it last ran. */
export const daysPlayed = (shade: Shade) => Math.max(0, (shade.lastSeen - shade.created) / 86400000);

export const errands: Errand[] = [
  { id: 'supper', title: 'The Gaoler’s Supper',
    text: 'The cook of the cells has burned the last meal and the Gaoler eats in an hour. Bring fish that someone has cooked properly.',
    done: 'The Gaoler licks the bones clean. The cook hands you the cleaver and does not want it back.',
    needs: { fishing: 2, cooking: 2 }, deliver: { 'food.1': 5, 'food.2': 3 }, obols: 150, weapon: 'cleaver@2' },
  { id: 'blade', title: 'The Drowned Smith’s Blade',
    text: 'A smith’s ghost wants back the sword they made for a widow. It lies at the bottom of the river. Bring grave-steel and they will make it again.',
    done: 'The smith folds the steel in silence, then shows you how it was done.',
    needs: { mining: 3, smithing: 3 }, deliver: { 'scrap.3': 12 }, obols: 250, weapon: 'widow@3' },
  { id: 'contest', title: 'The River Contest',
    text: 'Old ferrymen fish the black water for a prize nobody remembers. Win it with a haul of grave eel and fix the gaff while you are there.',
    done: 'They grumble that you cheated and hand over the gaff.',
    needs: { fishing: 3, smithing: 3 }, deliver: { 'fish.3': 10, 'scrap.3': 4 }, obols: 300, weapon: 'gaff@3' },
  { id: 'warden', title: 'The Restless Warden',
    text: 'A warden cannot lie down while their prisoners walk. Hunt for the Gaoler until you can gather what the warden lost.',
    done: 'The warden sighs, sets down their pike and sleeps.',
    needs: { slayer: 5 }, deliver: { essence: 3 }, obols: 300, weapon: 'gravepike@3' },
  { id: 'seam', title: 'Beneath the Seventh Seam',
    text: 'Something knocks back when the miners strike below the obsidian. Take food, take ore, and break through.',
    done: 'Behind the rock is a hammer, still warm, and no one holding it.',
    needs: { mining: 4, smithing: 4 }, deliver: { 'scrap.4': 10, 'food.3': 4 }, obols: 500, weapon: 'seamhammer@4' },
  { id: FORGE_QUEUE_QUEST, title: 'The Second Anvil',
    text: 'The smith watches you stand idle while one order cools. “Give me proper iron and I will set a second order on the board, and you can walk away from both.”',
    done: 'The smith chalks a second slot on the board. The anvil now holds two orders.',
    needs: { mining: 2, smithing: 2 }, deliver: { 'scrap.2': 8 }, obols: 200, unlocks: 'a second forge order', afterDays: 2, art: 'second-anvil' },
  { id: ENCHANT_QUEST, title: 'The Lantern Rite',
    text: 'The lamp-wright can bind fire to steel, and will teach one who has the Magic to hold it and the patience to feed the lamp.',
    done: 'The flame takes. Enchanting is open in the Workshop.',
    needs: { magic: ENCHANT_MAGIC, smithing: 4, slayer: 8 }, deliver: { essence: 10, 'scrap.4': 8 }, obols: 500,
    unlocks: 'Enchanting' },
  { id: 'glutton', title: 'The Glutton Below',
    text: 'The beast under Lanternfall has eaten every champion sent to it. Feed it, bind it, and take its fang.',
    done: 'The Glutton sleeps for the first time in an age. Its fang is yours.',
    needs: { slayer: 12, smithing: 5, cooking: 4 }, deliver: { essence: 12, 'food.4': 8, 'scrap.5': 8 }, obols: 1500, weapon: 'emberfang@5' }
];

export const errandDone = (shade: Shade, id: string) => !!shade.quests?.includes(id);

const meetsRanks = (shade: Shade, errand: Errand) =>
  (Object.keys(errand.needs) as SkillId[]).every(skill => skillOf(shade, skill) >= errand.needs[skill]!);

export const errandOffered = (shade: Shade, errand: Errand) => daysPlayed(shade) >= (errand.afterDays ?? 0) &&
  (Object.keys(errand.needs) as SkillId[]).every(skill => skillOpen(shade, skill));

export const errandReady = (shade: Shade, errand: Errand) => !errandDone(shade, errand.id) && errandOffered(shade, errand) && meetsRanks(shade, errand)
  && Object.entries(errand.deliver).every(([key, qty]) => (shade.pack[key] ?? 0) >= qty);

export function completeErrand(shade: Shade, id: string, now: number): string | null {
  const errand = errands.find(e => e.id === id);
  if (!errand || errandDone(shade, id)) return 'There is nothing to turn in.';
  if (!errandOffered(shade, errand) || !meetsRanks(shade, errand)) return 'Your ranks are not high enough yet.';
  const pack = { ...shade.pack };
  for (const [key, qty] of Object.entries(errand.deliver)) {
    if (!removeItem(pack, key, qty)) return `Needs ${qty} × ${itemName(key)}.`;
  }
  if (errand.weapon) {
    if (!fits(pack, errand.weapon)) return 'Make room in your pack for the reward.';
    addItem(pack, errand.weapon);
  }
  shade.pack = pack;
  shade.purse += errand.obols;
  shade.earned += errand.obols;
  shade.quests = [...shade.quests ?? [], id];
  note(shade, now, 'rare', `${errand.title} complete. ${errand.done}`);
  return null;
}

/** Quest weapons the Workshop has learned, with the lowest metal each can be forged in. */
export function learnedPatterns(shade: Shade): { type: string; minTier: number }[] {
  return errands.filter(e => e.weapon && errandDone(shade, e.id)).map(e => {
    const [type, tier] = e.weapon!.split('@');
    return { type, minTier: Number(tier) };
  });
}
