// How the run ended.

import { useState } from 'react';
import type { SimFighter } from '../../rules/build.ts';
import { CREATURES, DUNGEONS, type Run } from '../../rules/catacombs.ts';
import type { Delve } from '../../rules/delve.ts';
import { fmt } from '../format.ts';
import { FighterPortrait } from '../FighterPortrait.tsx';
import { HeldBoons } from './bits.tsx';
import { Path } from './Doors.tsx';

function nearMiss(run: Run): string {
  const boss = CREATURES[DUNGEONS[run.dungeon].boss].name;
  if (run.end === 'cleared') return `The ${boss} is down. Through the bars, for a moment, there is daylight. ${Math.round(run.hp / run.maxHp * 100)}% life left.`;
  if (run.bossLeft !== undefined) return `The ${boss} had ${Math.max(1, Math.round(run.bossLeft * 100))}% life left.`;
  const short = run.length - run.room;
  if (run.end === 'fell') return `The ${boss} waited ${short} room${short > 1 ? 's' : ''} further down.`;
  return run.room ? `You walked out ${short} room${short > 1 ? 's' : ''} short of the ${boss}.` : 'You turned back at the top of the stair.';
}

interface Props {
  run: Run | Delve;
  champion: SimFighter;
  exit: string;
  again?: { label: string; why?: string | null } | undefined;
  onAgain: () => void;
  onExit: () => void;
}

export function Result({ run, champion, exit, again, onAgain, onExit }: Props) {
  const [minutes] = useState(() => `${Math.floor(Math.round(run.time) / 60)}:${String(Math.round(run.time) % 60).padStart(2, '0')}`);
  const cleared = run.end === 'fell' ? run.room - 1 : run.room;
  return (
    <div className={`result ${run.end}`}>
      <h1>{run.end === 'cleared' ? 'Cleared' : run.end === 'fell' ? 'Fallen' : 'Walked out'}</h1>
      <p className="muted">{champion.name}, level {run.level} · {DUNGEONS[run.dungeon].name}</p>
      <FighterPortrait fighter={champion} />
      <p className="near-miss" role="status">{nearMiss(run)}</p>
      <Path run={run} />
      <dl className="run-stats">
        <div><dt>Rooms</dt><dd>{cleared} of {run.length}</dd></div>
        <div><dt>Slain</dt><dd>{run.kills}</dd></div>
        <div><dt>Fighting</dt><dd>{minutes}</dd></div>
      </dl>
      <HeldBoons run={run} names />
      {!run.practice && (
        <p className="run-pay">
          <b>+{fmt(run.xp)} XP</b> · <b className="gold">+{fmt(run.gold)} obols</b>
          {'scrap' in run && run.scrap && <><br /><b>+{run.scrap}</b></>}
          {run.end === 'fell' && <small>The fall cost half the obols.</small>}
        </p>
      )}
      <div className="result-actions">
        <button type="button" className="primary" disabled={!!again?.why} onClick={onAgain}>{again?.label ?? 'Descend again'}</button>
        {again?.why && <small className="muted">{again.why}</small>}
        <button type="button" onClick={onExit}>{exit}</button>
        <a href="#">Menu</a>
      </div>
    </div>
  );
}
