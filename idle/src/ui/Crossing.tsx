import { useState } from 'react';
import { crossingClaim, tollChallenge, tollDuelWon } from '../application/quests.ts';
import { enemyFighter, lineup, shadeFighter, type LineupSlot } from '../rules/build.ts';
import { enemyById } from '../rules/enemies.ts';
import { FERRY_CHARM } from '../rules/gear.ts';
import { crossing, questReady } from '../rules/quests.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import type { Game } from '../state/store.ts';
import { illustration } from './GuideArt.ts';
import { Icon } from './icons.tsx';
import { ItemLink } from './ItemView.tsx';
import { perform } from './perform.ts';
import { Watch } from './Watch.tsx';
import { Glimpse } from './Glimpse.tsx';

const scenes = [
  { id: 'landing-active', alt: 'Ripples spread beneath the drowned ferry steps.' },
  { id: 'repair', alt: 'A bronze buckler covers the hole in the ferry hull.' },
  { id: 'tollkeeper', alt: 'The hooded Tollkeeper holds out his hand at the flooded temple.' }
];

export function Crossing({ game, say, workshop }: { game: Game; say: (message: string | null) => void; workshop: () => void }) {
  const { shade } = game;
  const chapter = shade.crossingChapter ?? 0;
  const quest = crossing[chapter];
  const [duel, setDuel] = useState<{ slots: LineupSlot[]; seed: number } | null>(null);
  const [glimpse, setGlimpse] = useState(false);
  if (!quest) return <>
    <details className="card"><summary><Icon name="bell" size={18} /> The Last Crossing · Complete</summary>
      <p>The keeper rings your little bell from the far bank. For a heartbeat you see sunlight on the river. Then the arena horn sounds. The stair to the Molten Forge stands open.</p>
      <a href="#encyclopedia">Reread your glimpse in the Encyclopedia →</a>
    </details>
    {glimpse && <Glimpse name={shade.name} onClose={() => setGlimpse(false)} />}
  </>;
  const ready = questReady(shade, chapter);
  const smithing = skillOpen(shade, 'smithing');
  return <div className="card quest-card" data-tutor="crossing-card" data-quest-step={quest.title}>
    <div className="quest-art">
      <img src={illustration(scenes[chapter]!.id)} alt={scenes[chapter]!.alt} width="308" height="308" />
      <div className="quest-caption"><span>The Last Crossing · {chapter + 1}/{crossing.length}</span><h2 tabIndex={-1}>{quest.title}</h2></div>
    </div>
    <div className="quest-body">
      <p className="quest-story">{quest.text}</p>
      {chapter === 0 && <p>Defeat three enemies on idle hunts. <b>{Math.min(3, shade.kills)} / 3</b></p>}
      {chapter === 1 && <div className="quest-item">
        <ItemLink source="pack" itemKey="buckler@1" detail="Deliver one from your Pack" />
        <p>{smithing ? 'Forge a bronze buckler in the Workshop, or bring one you already own.' : 'Mine four pieces of bronze and claim The Anvil’s Due in Quests to learn Smithing, or bring a buckler you already own.'}</p>
      </div>}
      {chapter === 2 && <p>{ready ? 'The toll is paid. Collect your reward.' : 'Defeat the Tollkeeper at the Drowned Temple. You can challenge him again if you fall.'}</p>}
      <p className="quest-reward"><Icon name="coin" size={18} /> {quest.reward} obols{chapter === 0 && !skillOpen(shade, 'mining') && ' · Unlocks Mining'}</p>
      {chapter === 2 && <div className="quest-item"><ItemLink source="pack" itemKey={FERRY_CHARM} detail="Quest reward" /></div>}
      {chapter === 1 && !ready && <button data-tutor="crossing" onClick={workshop}>Open Workshop</button>}
      {chapter === 2 && !ready ? <button data-tutor="crossing" className="primary" onClick={() => {
        const spent = perform(game, say, tollChallenge);
        if (!spent.ok || spent.value === null) return;
        const keeper = enemyFighter(enemyById('reaver')!);
        setDuel({ seed: spent.value, slots: lineup(shadeFighter(shade), { name: 'The Tollkeeper', entry: { ...keeper.entry, enemyLook: 'tollkeeper' } }) });
      }}>Challenge the Tollkeeper</button> :
        <button data-tutor={ready ? 'crossing' : undefined} className="primary" disabled={!ready} onClick={() => {
          const claimed = perform(game, say, crossingClaim(chapter), () =>
            `${quest.title} complete.${chapter === 0 && shade.apprenticeship ? ' Mining unlocked.' : chapter === 2 ? ' The Molten Forge opens.' : ''}`);
          if (claimed.ok && chapter === 2) setGlimpse(true);
        }}>
          {chapter === 1 ? 'Deliver buckler' : 'Claim reward'}{ready && <em className="badge" aria-hidden="true">!</em>}
        </button>}
    </div>
    {duel && <Watch title="The Tollkeeper" slots={duel.slots} map="temple" seed={duel.seed} again={false} onClose={() => setDuel(null)}
      onDecided={end => { if (end.winner === 0) perform(game, say, tollDuelWon); }}
      verdict={end => end.winner === 0 ? 'The Tollkeeper yields the landing.' : end.winner === null ? 'Neither side yields. The crossing remains shut.' : 'The Tollkeeper drives you back.'} />}
  </div>;
}
