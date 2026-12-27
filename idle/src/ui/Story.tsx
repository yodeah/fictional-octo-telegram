// The story chapter for the location you are in (rules/story.ts): its current step on Hunt, the
// boss duel when a step asks for one, and the chapter's glimpse when it ends.
import { useState } from 'react';
import { storyChallenge, storyClaim, storyDuelWon } from '../application/quests.ts';
import { enemyFighter, lineup, shadeFighter, type LineupSlot } from '../rules/build.ts';
import type { LocationId } from '../rules/enemies.ts';
import {
  bossOf, chapterDone, chapterIn, currentStep, progress, stepCount, stepGoal, stepReady, type Chapter
} from '../rules/story.ts';
import type { Game } from '../state/store.ts';
import { Glimpse } from './Glimpse.tsx';
import { illustration } from './GuideArt.ts';
import { Icon } from './icons.tsx';
import { ItemLink } from './ItemView.tsx';
import { stageArt } from './LocationArt.ts';
import { perform } from './perform.ts';
import { Watch } from './Watch.tsx';

type Props = { game: Game; say: (message: string | null) => void; zone: LocationId };

/** The picture for each step of a chapter, shared with the Encyclopedia's quest list. */
export const chapterArt: Record<Chapter['id'], { src: string; alt: string }[]> = {
  ember: [
    { src: illustration('last-ember-active'), alt: 'Cold ash fills a bronze brazier.' },
    { src: illustration('ore-3'), alt: 'Pale grave-steel ore in the rock.' },
    { src: illustration('slag-marshal'), alt: 'The Slag Marshal guards the brazier with his maul.' }
  ],
  gate: [
    { src: stageArt.garden, alt: 'Moonlit olive terraces curl back on themselves.' },
    { src: illustration('ore-4'), alt: 'A seam of black obsidian ore glints in the rock.' },
    { src: illustration('gatekeeper'), alt: 'The Gatekeeper holds his glaive before the bronze gate.' }
  ]
};
const doneArt: Record<Chapter['id'], string> = { ember: illustration('street'), gate: illustration('grave') };

export function StoryChapter({ game, say, zone }: Props) {
  const { shade } = game;
  const chapter = chapterIn(zone);
  const [duel, setDuel] = useState<{ slots: LineupSlot[]; seed: number } | null>(null);
  const [glimpse, setGlimpse] = useState(false);
  if (!chapter) return null;
  const glimpseView = glimpse && <Glimpse name={shade.name} id={chapter.id} onClose={() => setGlimpse(false)} />;
  if (chapterDone(shade, chapter.id)) return <>
    <details className="card ember-chapter" open={glimpse}>
      <summary><Icon name="bell" size={18} /> {chapter.title} · Complete</summary>
      <img className="ember-complete-art" src={doneArt[chapter.id]} alt="" width="1440" height="810" />
      <p>{chapter.completed}</p>
      <a href="#encyclopedia">Reread your glimpses in the Encyclopedia →</a>
    </details>
    {glimpseView}
  </>;
  const step = currentStep(shade, chapter);
  if (!step) return null;
  const n = progress(shade, chapter.id).step, last = n === chapter.steps.length - 1;
  const ready = stepReady(shade, chapter);
  const [have, need] = stepCount(shade, chapter);
  const goal = step.goal;
  const picture = chapterArt[chapter.id][n]!;
  return <div className="card quest-card story-chapter" data-tutor="story-card" data-quest-step={step.title}>
    <div className="quest-art">
      <img src={picture.src} alt={picture.alt} width="768" height="480" />
      <div className="quest-caption"><span>{chapter.title} · {n + 1}/{chapter.steps.length}</span><h2 tabIndex={-1}>{step.title}</h2></div>
    </div>
    <div className="quest-body">
      <p className="quest-story">{step.story}</p>
      {goal.kind === 'kills' && <p>{stepGoal(shade, chapter).replace(/: \d+ \/ \d+\.$/, '.')} <b>{have} / {need}</b></p>}
      {goal.kind === 'deliver' && <div className="quest-item">
        <ItemLink source="pack" itemKey={goal.item} detail={<>Deliver {need} from your Pack · <b>{have} / {need}</b></>} />
        <p>Hunts in this location drop it, and the Workshop’s mines dig it once your Mining is high enough.</p>
      </div>}
      {goal.kind === 'duel' && <>
        <p className="boss-line">{goal.name}: <i>{goal.line}</i></p>
        <p>{ready ? `${goal.name} is beaten.` : `Defeat ${goal.name} in a watched duel. You can challenge again if you fall.`}</p>
      </>}
      <p className="quest-reward"><Icon name="coin" size={18} /> {step.reward} obols{last && ` · ${chapter.opens}`}</p>
      {goal.kind === 'duel' && !ready && <button className="primary" onClick={() => {
        const spent = perform(game, say, storyChallenge(chapter.id));
        if (!spent.ok || spent.value === null) return;
        const boss = enemyFighter(bossOf(goal));
        setDuel({ seed: spent.value, slots: lineup(shadeFighter(shade), { name: goal.name, entry: boss.entry }) });
      }}>Challenge {goal.name}</button>}
      {(goal.kind !== 'duel' || ready) && <button className="primary" disabled={!ready} onClick={() => {
        const claimed = perform(game, say, storyClaim(chapter.id, zone), () => `${step.title} complete.${last ? ` ${chapter.opens}` : ''}`);
        if (claimed.ok && last) setGlimpse(true);
      }}>{step.claim}{ready && <em className="badge" aria-hidden="true">!</em>}</button>}
    </div>
    {duel && goal.kind === 'duel' && <Watch title={goal.name} slots={duel.slots} map={zone} seed={duel.seed} again={false} note={goal.line}
      onClose={() => setDuel(null)}
      onDecided={end => { if (end.winner === 0) perform(game, say, storyDuelWon(chapter.id)); }}
      verdict={end => end.winner === 0 ? `${goal.name} falls. The way is open.` : end.winner === null ? `Neither of you yields to ${goal.name}.` : `${goal.name} drives you back. Grow stronger and try again.`} />}
    {glimpseView}
  </div>;
}
