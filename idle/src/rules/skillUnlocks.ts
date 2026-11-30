import { note, type Shade } from './shade.ts';

export const skillNames = {
  mining: 'Mining', smithing: 'Smithing', fishing: 'Fishing', cooking: 'Cooking', slayer: 'Slayer', magic: 'Magic'
} as const;
export type SkillId = keyof typeof skillNames;
type Trade = Exclude<SkillId, 'magic' | 'mining'>;

interface Apprenticeship {
  skill: Trade;
  title: string;
  story: string;
  objective: string;
  offered: (shade: Shade) => boolean;
  ready: (shade: Shade) => boolean;
}

export const apprenticeships: Apprenticeship[] = [
  {
    skill: 'smithing', title: 'The Anvil’s Due',
    story: 'The smith hears the rattle of your first cart and pulls a spare hammer from the coals.',
    objective: 'Collect four pieces of bronze from mining carts. Keep the bronze for your first forge.',
    offered: s => skillOpen(s, 'mining'), ready: s => (s.miningXp ?? 0) >= 20
  },
  {
    skill: 'fishing', title: 'A Line in the Black',
    story: 'The keeper watches the black water. Something down there keeps stealing her hooks.',
    objective: 'Earn 20 Smithing XP. Forging one bronze item is enough.',
    offered: s => skillOpen(s, 'smithing'), ready: s => (s.smithingXp ?? 0) >= 20
  },
  {
    skill: 'cooking', title: 'The Ashen Hearth',
    story: 'The cook points at a cold skillet. “Bring a catch of your own and I’ll show you what the fire is for.”',
    objective: 'Haul in your first catch at the Hearth.',
    offered: s => skillOpen(s, 'fishing'), ready: s => (s.fishingXp ?? 0) >= 5
  },
  {
    skill: 'slayer', title: 'The Gaoler’s Summons',
    story: 'The Gaoler kept a tally of the dead. Now the dead are walking out of their cells.',
    objective: 'Deliver the bronze buckler in A patch for the hull, on Hunt.',
    offered: s => (s.crossingChapter ?? 0) >= 1, ready: s => (s.crossingChapter ?? 0) >= 2
  }
];

export function skillOpen(shade: Shade, skill: SkillId) {
  if (!shade.apprenticeship || skill === 'magic') return true;
  if (skill === 'mining') return (shade.crossingChapter ?? 0) >= 1;
  return !!shade.quests?.includes(skillQuestId(skill));
}

export const skillQuestId = (skill: Trade) => `learn-${skill}`;

export function claimApprenticeship(shade: Shade, skill: Trade, now: number) {
  const quest = apprenticeships.find(q => q.skill === skill);
  if (!quest || skillOpen(shade, skill) || !quest.offered(shade) || !quest.ready(shade)) return 'This quest is not ready to turn in.';
  shade.quests = [...shade.quests ?? [], skillQuestId(skill)];
  note(shade, now, 'rare', `${quest.title} complete. ${skillNames[skill]} unlocked.`);
  return null;
}
