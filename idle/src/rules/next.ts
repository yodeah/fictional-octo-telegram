// "What next" on Hunt: one step each for the hunt, the weapon and the quests. Reads the save only.

import { enemies, enemyById, type Enemy, type LocationId } from './enemies.ts';
import { errandDone, errandOffered, errandReady, errands } from './errands.ts';
import { QUICK_KILLS, shadeHunt } from './farm.ts';
import { item, MAX_TIER, requirement, styleStat, tiers, type StatKey } from './gear.ts';
import { forgeChapter, forgeChapterReady, locationOpen } from './locations.ts';
import { crossing, questReady } from './quests.ts';
import type { Shade } from './shade.ts';
import { apprenticeships, skillOpen } from './skillUnlocks.ts';
import { slayerAllows } from './slayer.ts';

export type HuntStep =
  | { kind: 'better'; enemy: Enemy; xpPerHour: number }
  | { kind: 'goal'; enemy: Enemy; hurtShare: number };

// A switch has to be worth this much more XP to be suggested.
const WORTH = 1.05;

/** A safe hunt that pays clearly more than the current one, or else the next enemy still too strong. */
export function nextHunt(shade: Shade): HuntStep | null {
  // Judge past the head start, which makes the first enemy look better than it is.
  const settled = { ...shade, kills: Math.max(shade.kills, QUICK_KILLS) };
  const open = enemies.filter(e => locationOpen(shade, e.zone) && slayerAllows(shade, e));
  const rated = open.map(enemy => ({ enemy, info: shadeHunt(settled, enemy) }));
  const safe = rated.filter(r => !r.info.dangerous);
  const best = safe.reduce<typeof safe[number] | null>((a, b) => !a || b.info.xpPerHour > a.info.xpPerHour ? b : a, null);
  const current = shade.hunt ? enemyById(shade.hunt) : undefined;
  if (best && best.enemy.id !== current?.id
    && (!current || best.info.xpPerHour > shadeHunt(settled, current).xpPerHour * WORTH)) {
    return { kind: 'better', enemy: best.enemy, xpPerHour: best.info.xpPerHour };
  }
  const goal = rated.find(r => r.info.dangerous && r.enemy.level > (best?.enemy.level ?? 0));
  return goal ? { kind: 'goal', enemy: goal.enemy, hurtShare: goal.info.hurtShare } : null;
}

export type GearStep =
  | { kind: 'equip' }
  | { kind: 'wield'; tier: number; name: string }
  | { kind: 'train'; name: string; stat: StatKey; need: number; have: number };

/** The next weapon metal: one the shade can already hold, or the stat it takes to reach it. */
export function nextGear(shade: Shade): GearStep | null {
  const held = shade.equip.weapon ? item(shade.equip.weapon) : null;
  const weapon = held?.kind === 'weapon' ? held : null;
  // Bare-handed, go by whichever damage stat has been trained furthest.
  const stat: StatKey = weapon ? styleStat[weapon.def.style]
    : (['s', 'r', 'm'] as const).reduce<StatKey>((a, b) => shade.stats[b] > shade.stats[a] ? b : a, 's');
  const usable = (key: string) => {
    const it = item(key), need = requirement(key);
    return it?.kind === 'weapon' && !!need && shade.stats[need.stat] >= need.minimum;
  };
  if (!weapon && Object.keys(shade.pack).some(usable)) return { kind: 'equip' };
  const have = shade.stats[stat], worn = weapon?.tier ?? 0;
  let reach = 0;
  for (let t = 1; t <= MAX_TIER; t++) if (tiers[t]!.threshold <= have) reach = t;
  if (reach > worn) return { kind: 'wield', tier: reach, name: tiers[reach]!.name };
  if (worn >= MAX_TIER) return null;
  const next = tiers[worn + 1]!;
  return { kind: 'train', name: next.name, stat, need: next.threshold, have };
}

export interface QuestStep {
  title: string;
  text: string;
  ready: boolean;
  /** Where the step is done: the Quest Journal, or a chapter card on Hunt in this location. */
  at: 'quests' | LocationId;
}

/** The one quest step to show: anything ready to turn in first, then the story, then trades. */
export function nextQuest(shade: Shade): QuestStep | null {
  const chapter = shade.crossingChapter ?? 0, story = crossing[chapter];
  const training = shade.apprenticeship ? apprenticeships.filter(q => q.offered(shade) && !skillOpen(shade, q.skill)) : [];
  const ember = locationOpen(shade, 'forge') && !locationOpen(shade, 'garden');

  const learn = training.find(q => q.ready(shade));
  if (learn) return { title: learn.title, text: 'Ready to turn in.', ready: true, at: 'quests' };
  if (story && questReady(shade, chapter)) return { title: story.title, text: 'Ready to claim.', ready: true, at: 'temple' };
  if (ember && forgeChapterReady(shade)) return { title: forgeChapter.title, text: 'The brazier is ready to light.', ready: true, at: 'forge' };
  const errand = errands.find(e => errandReady(shade, e));
  if (errand) return { title: errand.title, text: 'Ready to turn in.', ready: true, at: 'quests' };

  if (story) {
    const text = chapter === 0 ? `Win hunts: ${Math.min(3, shade.kills)} / 3.`
      : chapter === 1 ? 'Deliver a bronze buckler.' : 'Beat the Tollkeeper in a duel.';
    return { title: story.title, text, ready: false, at: 'temple' };
  }
  if (ember) return { title: forgeChapter.title, text: `Defeat enemies in the Molten Forge: ${shade.forgeKills ?? 0} / ${forgeChapter.kills}.`, ready: false, at: 'forge' };
  if (training[0]) return { title: training[0].title, text: training[0].objective, ready: false, at: 'quests' };
  const open = errands.find(e => !errandDone(shade, e.id) && errandOffered(shade, e));
  return open ? { title: open.title, text: 'Open in the Quest Journal.', ready: false, at: 'quests' } : null;
}
