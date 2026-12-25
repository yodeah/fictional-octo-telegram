// One run, screen by screen, driven by run.phase. It takes the run and callbacks and knows nothing
// about the save, so Lanternfall can use it too.

import { useEffect, useRef, useState } from 'react';
import type { SimFighter } from '../../rules/build.ts';
import { DUNGEONS, enterDoor, finishRoom, leave, takeBoon, type CatacombSim, type RoomResult, type Run } from '../../rules/catacombs.ts';
import { BoonPick } from './BoonPick.tsx';
import { CatacombFight } from './CatacombFight.tsx';
import { Result } from './Result.tsx';

interface Props {
  run: Run;
  champion: SimFighter;
  /** Practice can always skip; a real run only once the dungeon is cleared. */
  canSkip?: boolean;
  /** Shown inside another page, so it is no <main> of its own. */
  embedded?: boolean;
  /** What happened before this screen opened. */
  opening?: string;
  /** The way back, and the button that starts another run; why is what stops it. */
  exit?: string;
  again?: { label: string; why?: string | null };
  /** Every step of the run, as a new object. */
  onRun: (run: Run) => void;
  /** Settles the watched room where the run is kept, or null if it was not. Without it the room is settled here. */
  onFought?: (sim: CatacombSim) => RoomResult | null;
  onAgain: () => void;
  onExit: () => void;
}

export function RunView({
  run, champion, canSkip, embedded, opening = '', exit = 'Change champion', again, onRun, onFought, onAgain, onExit
}: Props) {
  /** What just happened, for the screen that follows a room. */
  const [news, setNews] = useState(opening);
  const top = useRef<HTMLElement>(null);
  const Box = (embedded ? 'div' : 'main') as 'main';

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

  const tell = (result: RoomResult | null) => {
    if (result?.won) setNews(`Room ${run.room} cleared in ${Math.round(result.time)} s · ${result.kills} slain.`);
  };
  const fought = (sim: CatacombSim) => {
    if (onFought) tell(onFought(sim));
    else step(next => tell(finishRoom(next, champion, sim)));
  };

  return (
    <Box className={embedded ? 'catacombs delve-run' : 'catacombs'} ref={top} tabIndex={-1}>
      {run.phase !== 'over' && <div className="run-head">
        <button type="button" className="quiet" onClick={onExit}>← {exit}</button>
        <span className="muted">{DUNGEONS[run.dungeon].name} · {champion.name}, level {run.level}</span>
      </div>}
      {run.phase !== 'over' && <CatacombFight key={run.room} run={run} champion={champion} canSkip={canSkip} news={news}
        onDone={fought} onEnter={enter} onLeave={() => step(leave)} />}
      {run.phase === 'boon' && <BoonPick run={run} news={news} onTake={i => step(next => { takeBoon(next, i); })} />}
      {run.phase === 'over' && <Result run={run} champion={champion} exit={exit} again={again} onAgain={onAgain} onExit={onExit} />}
    </Box>
  );
}
