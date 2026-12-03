import type { Stats } from './combat.ts';
import { statNames, type StatKey } from './gear.ts';

type Requirement = Partial<Record<StatKey, number>>;
export type Branch = 'shield' | StatKey;

interface Milestone {
  name: string;
  effect: string;
  rank: Requirement;
  shield?: true;
}

export const DASH_STAT = 10;
export const dashStats = ['a', 'r', 'm'] as const;
export const dashCharges = (stats: Pick<Stats, typeof dashStats[number]>) =>
  Number(dashStats.some(key => stats[key] >= DASH_STAT));

export const milestones = {
  bash: { name: 'Shield Bash', rank: { s: 10, d: 10 }, shield: true,
    effect: 'After a close block, bash to interrupt or push back your opponent. Six-second cooldown.' },
  drivingBash: { name: 'Driving Bash', rank: { s: 20, d: 10 }, shield: true,
    effect: 'Shield Bash pushes the opponent 30% farther.' },
  counterBash: { name: 'Counter Bash', rank: { s: 10, d: 20 }, shield: true,
    effect: 'After landing Shield Bash, the next melee attack winds up 15% faster.' },
  shieldbreaker: { name: 'Shieldbreaker', rank: { s: 30, d: 30 }, shield: true,
    effect: 'After landing Shield Bash, your next clean melee weapon hit within two seconds deals 15% more stance damage.' },
  lastStand: { name: 'Last Stand', rank: { s: 45, d: 45 }, shield: true,
    effect: 'Once per bout, blocking below 30% life resets Shield Bash if it is cooling down.' },
  sureCut: { name: 'Sure Cut', rank: { a: 25 },
    effect: 'Once every eight seconds, a glancing hit deals 40% of normal damage instead of 25%.' },
  findTheGap: { name: 'Find the Gap', rank: { a: 45 },
    effect: 'Your first clean hit against an opponent in each stagger deals 10% more damage.' },
  mastersTiming: { name: 'Master’s Timing', rank: { a: 70 },
    effect: 'After an evasive Dash, your next weapon attack winds up 20% faster. Eight-second cooldown.' },
  heavyHand: { name: 'Heavy Hand', rank: { s: 10 },
    effect: 'Heavy swings deal 15% more stance damage.' },
  followThrough: { name: 'Follow Through', rank: { s: 25 },
    effect: 'After a clean heavy hit, recover 0.15 seconds sooner. Eight-second cooldown.' },
  sunder: { name: 'Sunder', rank: { s: 45 },
    effect: 'A blocked heavy hit deals 20% more stance damage.' },
  earthshaker: { name: 'Earthshaker', rank: { s: 70 },
    effect: 'A heavy swing that breaks stance knocks the opponent farther back.' },
  brace: { name: 'Brace', rank: { d: 10 }, shield: true,
    effect: 'Your shield ignores the first hit that would damage it on a block.' },
  steadyGuard: { name: 'Steady Guard', rank: { d: 25 }, shield: true,
    effect: 'A successful shield block restores 5 energy. Six-second cooldown.' },
  secondWind: { name: 'Second Wind', rank: { d: 45 },
    effect: 'The first time you drop below 35% life, clear a quarter of your filled stance meter.' },
  holdFast: { name: 'Hold Fast', rank: { d: 70 },
    effect: 'Your first stagger each bout ends 40% sooner.' },
  snapDraw: { name: 'Snap Draw', rank: { r: 25 },
    effect: 'The first ranged shot within two seconds of a Dash winds up 20% faster.' },
  pinningShot: { name: 'Pinning Shot', rank: { r: 45 },
    effect: 'The first clean ranged hit every ten seconds slows its target for one second.' },
  deadeye: { name: 'Deadeye', rank: { r: 70 },
    effect: 'A clean shot that lands during recovery from a missed melee swing deals 20% more damage. Twelve-second cooldown.' },
  ashStep: { name: 'Ash Step', rank: { m: 25 },
    effect: 'The first spell within two seconds of a blink costs 25% less mana.' },
  ward: { name: 'Ward', rank: { m: 45 },
    effect: 'Casting a spell grants a ward for four seconds. It absorbs up to 10 damage from one hit. Twelve-second cooldown.' },
  echo: { name: 'Echo', rank: { m: 70 },
    effect: 'Your first damaging spell to land each bout echoes for 30% damage. The echo deals damage only.' }
} satisfies Record<string, Milestone>;

export type MilestoneId = keyof typeof milestones;
const ids = Object.keys(milestones) as MilestoneId[];

export const branches: Record<Branch, { name: string; stats: StatKey[]; ids: MilestoneId[] }> = {
  shield: { name: 'Shield Bash', stats: ['s', 'd'], ids: ['bash', 'drivingBash', 'counterBash', 'shieldbreaker', 'lastStand'] },
  a: { name: statNames.a, stats: ['a'], ids: ['sureCut', 'findTheGap', 'mastersTiming'] },
  s: { name: statNames.s, stats: ['s'], ids: ['heavyHand', 'followThrough', 'sunder', 'earthshaker'] },
  d: { name: statNames.d, stats: ['d'], ids: ['brace', 'steadyGuard', 'secondWind', 'holdFast'] },
  r: { name: statNames.r, stats: ['r'], ids: ['snapDraw', 'pinningShot', 'deadeye'] },
  m: { name: statNames.m, stats: ['m'], ids: ['ashStep', 'ward', 'echo'] }
};

const ranks = (rank: Requirement) => Object.entries(rank) as [StatKey, number][];
export const rankText = (rank: Requirement) => ranks(rank).map(([key, value]) => `${value} ${statNames[key]}`).join(' + ');
export const missingRanks = (stats: Stats, rank: Requirement) => ranks(rank)
  .filter(([key, value]) => stats[key] < value)
  .map(([key, value]) => `${value - stats[key]} more ${statNames[key]}`);
export const milestone = (id: MilestoneId): Milestone => milestones[id];
export const unlockedMilestones = (stats: Stats) => ids.filter(id => ranks(milestones[id].rank).every(([key, value]) => stats[key] >= value));
