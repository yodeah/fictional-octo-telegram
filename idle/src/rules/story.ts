// The story past The Last Crossing: one chapter per deeper location, each a few steps of hunting,
// a delivery and a watched duel with a named boss. Finishing a chapter shows a glimpse of the
// living world, each a little closer than the last. Progress lives in `shade.story`.

import { enemyById, type Enemy, type LocationId } from './enemies.ts';
import { itemCount } from './gear.ts';
import { note, removeItem, takeForged, type Shade } from './shade.ts';

export type ChapterId = 'ember' | 'gate';

export type Goal =
  | { kind: 'kills'; count: number }
  | { kind: 'deliver'; item: string; qty: number }
  | { kind: 'duel'; boss: string; name: string; seed: number; line: string };

export interface Step { title: string; story: string; goal: Goal; reward: number; claim: string }

export interface Chapter {
  id: ChapterId;
  zone: Exclude<LocationId, 'temple'>;
  title: string;
  steps: Step[];
  /** Shown once the chapter is done. */
  completed: string;
  /** What finishing the chapter does, for the last step's button and notes. */
  opens: string;
}

export const chapters: Chapter[] = [
  {
    id: 'ember', zone: 'forge', title: 'The Last Ember', opens: 'The stair to the Elysian Garden opens.',
    completed: 'In the smoke you smell bread from a street above the arena. Then the coals go black. Beyond them, a stair sinks into the Garden.',
    steps: [
      { title: 'Ten souls to stoke it', reward: 200, claim: 'Feed the brazier', goal: { kind: 'kills', count: 10 },
        story: 'The Iron Widow points to a brazier full of cold ash. “Ten souls to stoke it. When it burns, watch where the smoke goes.”' },
      { title: 'Metal that remembers', reward: 300, claim: 'Hand over the scrap', goal: { kind: 'deliver', item: 'scrap.3', qty: 10 },
        story: 'The souls flare and gutter. “Bronze melts. Iron sulks,” the Widow says. “Bring me grave-steel. It was forged from the swords of the dead, and it remembers being hot.”' },
      { title: 'The Slag Marshal', reward: 400, claim: 'Light the brazier',
        goal: { kind: 'duel', boss: 'thrall', name: 'The Slag Marshal', seed: 7311, line: '“No smoke leaves my forge. No soul leaves with it.”' },
        story: 'A thrall in a slag-crusted helm stands between you and the brazier. He keeps the foundry’s chimneys shut, and he has kept them shut for a thousand years.' }
    ]
  },
  {
    id: 'gate', zone: 'garden', title: 'The Open Gate', opens: 'You see the living world once more.',
    completed: 'Through the gate you see a hillside cemetery at dawn. Someone kneels at a stone with your name on it and leaves an obol for your fare. The gate closes before you can call out, but the coin is real. It is warm in your hand.',
    steps: [
      { title: 'Paths that lead back', reward: 500, claim: 'Walk the terraces', goal: { kind: 'kills', count: 15 },
        story: 'Every path in the Garden curls back to the same bronze gate. The oldest dead stand guard on the terraces. “Clear us a way,” whispers the Gardener, “and I will tell you where it opens.”' },
      { title: 'Wedges for the hinges', reward: 600, claim: 'Hand over the shards', goal: { kind: 'deliver', item: 'scrap.4', qty: 10 },
        story: 'The gate has no lock, only hinges rusted shut by river water. “Obsidian,” says the Gardener. “Ten sharp shards to wedge in the hinges, and the gate will give.”' },
      { title: 'The Gatekeeper', reward: 800, claim: 'Open the gate',
        goal: { kind: 'duel', boss: 'warden', name: 'The Gatekeeper', seed: 9187, line: '“The living do not want you back. I am doing you a mercy.”' },
        story: 'A Grave Warden in a lantern-crowned helm unhooks his glaive. The gate behind him hums, and through its bars comes a smell of rain on warm stone.' }
    ]
  }
];

export const chapterById = (id: ChapterId) => chapters.find(c => c.id === id)!;
export const chapterIn = (zone: LocationId) => chapters.find(c => c.zone === zone) ?? null;

export interface Progress { step: number; count: number; won: boolean; tries?: number }

/** Where a chapter stands. The Last Ember counts kills made before the story had steps, and a shade
 * whose Garden was already open has finished it. */
export function progress(shade: Shade, id: ChapterId): Progress {
  const saved = shade.story?.[id];
  if (saved) return { step: saved.step, count: saved.count, won: !!saved.won, tries: saved.tries ?? 0 };
  if (id === 'ember' && shade.deepestLocation === 'garden') return { step: chapterById('ember').steps.length, count: 0, won: false };
  return { step: 0, count: id === 'ember' ? shade.forgeKills ?? 0 : 0, won: false };
}

const save = (shade: Shade, id: ChapterId, p: Progress) => { shade.story = { ...shade.story, [id]: p }; };

/** Whether the chapter's location is open, so its steps can be taken. */
export const chapterOffered = (shade: Shade, c: Chapter) =>
  c.zone === 'forge' ? !!shade.deepestLocation || (shade.crossingChapter ?? 0) >= 3 : shade.deepestLocation === 'garden';

export const chapterDone = (shade: Shade, id: ChapterId) => progress(shade, id).step >= chapterById(id).steps.length;

/** The step a chapter is on, or null once it is done or not yet offered. */
export function currentStep(shade: Shade, c: Chapter): Step | null {
  if (!chapterOffered(shade, c)) return null;
  return c.steps[progress(shade, c.id).step] ?? null;
}

export const bossOf = (goal: Extract<Goal, { kind: 'duel' }>): Enemy => enemyById(goal.boss)!;

/** How far the current step has come, as [have, need]. */
export function stepCount(shade: Shade, c: Chapter): [number, number] {
  const step = currentStep(shade, c);
  if (!step) return [0, 0];
  const goal = step.goal;
  if (goal.kind === 'kills') return [Math.min(goal.count, progress(shade, c.id).count), goal.count];
  if (goal.kind === 'deliver') return [Math.min(goal.qty, shade.pack[goal.item] ?? 0), goal.qty];
  return [progress(shade, c.id).won ? 1 : 0, 1];
}

export function stepReady(shade: Shade, c: Chapter): boolean {
  if (!currentStep(shade, c)) return false;
  const [have, need] = stepCount(shade, c);
  return have >= need;
}

/** What the current step asks for, in a line. */
export function stepGoal(shade: Shade, c: Chapter): string {
  const step = currentStep(shade, c);
  if (!step) return '';
  const [have, need] = stepCount(shade, c);
  const where = c.zone === 'forge' ? 'the Molten Forge' : 'the Elysian Garden';
  if (step.goal.kind === 'kills') return `Defeat enemies in ${where}: ${have} / ${need}.`;
  if (step.goal.kind === 'deliver') return `Deliver ${itemCount(step.goal.item, need)}: ${have} / ${need}.`;
  return have ? `${step.goal.name} is beaten.` : `Beat ${step.goal.name} in a duel.`;
}

/** Counts a hunt kill toward a chapter whose current step asks for kills in that enemy's location. */
export function storyKill(shade: Shade, zone: LocationId) {
  const c = chapterIn(zone);
  if (!c) return;
  const step = currentStep(shade, c);
  if (!step || step.goal.kind !== 'kills') return;
  const p = progress(shade, c.id);
  if (p.count >= step.goal.count) return;
  save(shade, c.id, { ...p, count: p.count + 1 });
  if (c.id === 'ember') shade.forgeKills = p.count + 1;
}

/** Starts a boss duel: each challenge is a new bout, so a loss can be won on a later try. Returns its seed. */
export function challenge(shade: Shade, id: ChapterId): number | null {
  const step = currentStep(shade, chapterById(id));
  if (!step || step.goal.kind !== 'duel') return null;
  const p = progress(shade, id), tries = p.tries ?? 0;
  save(shade, id, { ...p, tries: tries + 1 });
  return step.goal.seed + tries;
}

/** Records a won boss duel for the chapter's current step. */
export function winDuel(shade: Shade, id: ChapterId): string | null {
  const c = chapterById(id), step = currentStep(shade, c);
  if (!step || step.goal.kind !== 'duel') return 'There is no duel to win here.';
  save(shade, id, { ...progress(shade, id), won: true });
  return null;
}

/** Turns in the current step: takes a delivery, pays the reward and moves on. Returns an error or null. */
export function claimStep(shade: Shade, id: ChapterId, at: LocationId, now: number): string | null {
  const c = chapterById(id), step = currentStep(shade, c);
  if (!step || at !== c.zone || !stepReady(shade, c)) return `${c.title} is not ready to claim here.`;
  if (step.goal.kind === 'deliver') {
    takeForged(shade, step.goal.item, step.goal.qty);
    removeItem(shade.pack, step.goal.item, step.goal.qty);
  }
  const p = progress(shade, id);
  const next = p.step + 1, last = next >= c.steps.length;
  save(shade, id, { step: next, count: 0, won: false });
  shade.purse += step.reward;
  shade.earned += step.reward;
  if (last && id === 'ember') shade.deepestLocation = 'garden';
  note(shade, now, 'info', `${step.title} complete. Earned ${step.reward} obols.${last ? ` ${c.title} is finished. ${c.opens}` : ''}`);
  return null;
}

/** The chapter whose step comes next: the first offered and unfinished one. */
export const activeChapter = (shade: Shade): Chapter | null => chapters.find(c => currentStep(shade, c)) ?? null;

/** A key for the chapter step that is ready to claim, for the "!" on Hunt; null when none is. */
export function readyStoryKey(shade: Shade): string | null {
  const c = chapters.find(ch => stepReady(shade, ch));
  return c ? `${c.id}:${progress(shade, c.id).step}` : null;
}
