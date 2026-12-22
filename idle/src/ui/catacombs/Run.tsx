// One run, screen by screen, driven by run.phase. It takes the run and callbacks and knows nothing
// about the save, so Lanternfall can use it too.

import { useEffect, useRef, useState } from 'react';
import type { SimFighter } from '../../rules/build.ts';
import { DUNGEONS, enterDoor, finishRoom, leave, takeBoon, type CatacombSim, type Run } from '../../rules/catacombs.ts';
import { BoonPick } from './BoonPick.tsx';
import { CatacombFight } from './CatacombFight.tsx';
import { Doors } from './Doors.tsx';
import { Result } from './Result.tsx';

interface Props {
  run: Run;
  champion: SimFighter;
  /** Practice can always skip; a real run only once the dungeon is cleared. */
  canSkip?: boolean;
  /** Every step of the run, as a new object. */
  onRun: (run: Run) => void;
  onAgain: () => void;
  onExit: () => void;
}

export function RunView({ run, champion, canSkip, onRun, onAgain, onExit }: Props) {
  /** What just happened, for the screen that follows a room. */
  const [news, setNews] = useState('');
  const top = useRef<HTMLElement>(null);

  // A new screen starts at the top and takes the focus, so a keyboard carries on from there.
  useEffect(() => {
    scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [run.phase, run.room]);

  function step(change: (next: Run) => void) {
    const next = structuredClone(run);
    change(next);
    onRun(next);
  }

  const enter = (i: number) => step(next => {
    const before = next.hp;
    enterDoor(next, i);
    setNews(next.door?.kind === 'font' ? `You drink from the font: +${next.hp - before} life.` : '');
  });

  const fought = (sim: CatacombSim) => step(next => {
    const result = finishRoom(next, champion, sim);
    if (result?.won) setNews(`Room ${next.room} cleared in ${Math.round(result.time)} s · ${result.kills} slain.`);
  });

  return (
    <main className="catacombs" ref={top} tabIndex={-1}>
      {run.phase !== 'over' && <div className="run-head">
        <button type="button" className="quiet" onClick={onExit}>← Change champion</button>
        <span className="muted">{DUNGEONS[run.dungeon].name} · {champion.name}, level {run.level}</span>
      </div>}
      {run.phase === 'doors' && <Doors run={run} news={news} onEnter={enter} onLeave={() => step(leave)} />}
      {run.phase === 'fight' && <CatacombFight key={run.room} run={run} champion={champion} canSkip={canSkip} onDone={fought} />}
      {run.phase === 'boon' && <BoonPick run={run} news={news} onTake={i => step(next => { takeBoon(next, i); })} />}
      {run.phase === 'over' && <Result run={run} champion={champion} onAgain={onAgain} onExit={onExit} />}
    </main>
  );
}
