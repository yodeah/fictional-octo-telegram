import { useState } from 'react';
import { enemyFighter, lineup, shadeFighter, type LineupSlot } from '../rules/build.ts';
import { enemyById } from '../rules/enemies.ts';
import { claimCrossing, crossing, questReady } from '../rules/quests.ts';
import type { Game } from '../state/store.ts';
import { Watch } from './Watch.tsx';

export function Crossing({ game, say, workshop }: { game: Game; say: (message: string | null) => void; workshop: () => void }) {
  const { shade } = game;
  const chapter = shade.crossingChapter ?? 0;
  const quest = crossing[chapter];
  const [slots, setSlots] = useState<LineupSlot[] | null>(null);
  if (!quest) return <details className="card"><summary>The Last Crossing · Complete</summary>
    <p>The keeper rings your little bell from the far bank. For the first time, something living answers.</p>
  </details>;
  const ready = questReady(shade, chapter);
  return <div className="card">
    <div className="row"><h2>The Last Crossing</h2><small>Quest {chapter + 1} of {crossing.length}</small></div>
    <h3>{quest.title}</h3><p>{quest.text}</p>
    {chapter === 0 && <p>Defeat three enemies on idle hunts. <b>{Math.min(3, shade.kills)} / 3</b></p>}
    {chapter === 1 && <p>Deliver one bronze buckler from your Pack. Mine four bronze scrap in the Workshop and forge a buckler, or bring one you already own.</p>}
    {chapter === 2 && <p>{ready ? 'The toll is paid. Collect your reward.' : 'Defeat the Tollkeeper at the Drowned Temple. You can challenge him again if you fall.'}</p>}
    <p className="gold">{quest.reward} obols{chapter === 2 && ' · Ferry Bell (+2 Defence)'}</p>
    {chapter === 1 && !ready && <button onClick={workshop}>Open Workshop</button>}
    {chapter === 2 && !ready ? <button className="primary" onClick={() => {
      const keeper = enemyFighter(enemyById('reaver')!);
      setSlots(lineup(shadeFighter(shade), { ...keeper, name: 'The Tollkeeper' }));
    }}>Challenge the Tollkeeper</button> :
      <button className="primary" disabled={!ready} onClick={() => say(game.act((s, t) => claimCrossing(s, chapter, t)) ?? `${quest.title} complete.`)}>
        {chapter === 1 ? 'Deliver buckler' : 'Claim reward'}
      </button>}
    {slots && <Watch title="The Tollkeeper" slots={slots} map="temple" seed={6210} again={false} onClose={() => setSlots(null)}
      onEnd={end => { if (end.winner === 0) say(game.act(s => { if (s.crossingChapter === 2) s.crossingWon = true; })); }}
      verdict={end => end.winner === 0 ? 'The Tollkeeper yields the landing.' : end.winner === null ? 'Neither side yields. The crossing remains shut.' : 'The Tollkeeper drives you back.'} />}
  </div>;
}
