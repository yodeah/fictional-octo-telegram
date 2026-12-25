import { MAX_TIER } from './gear.ts';

export const skillLevel = (xp = 0) => Math.min(MAX_TIER, 1 + Math.floor(Math.sqrt(xp / 40)));
export const nextSkillXp = (level: number) => 40 * level ** 2;
