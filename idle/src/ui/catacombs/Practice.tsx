// The Catacombs from the home page (#catacombs): pick a champion, a level and a dungeon, then watch
// the run. Practice costs nothing, pays nothing and never writes to the save.

import { useState } from 'react';
import { shadeFighter, type SimFighter } from '../../rules/build.ts';
import { CHAMPIONS, DUNGEONS, practiceChampion, startRun, type ChampionId, type DungeonId, type Run } from '../../rules/catacombs.ts';
import { itemName } from '../../rules/gear.ts';
import { load } from '../../state/store.ts';
import { FighterPortrait } from '../FighterPortrait.tsx';
import { RunView } from './Run.tsx';

const KEY = 'ash-and-obol.catacombs-practice.v1';
const levels = [10, 30, 60, 90];
const difficulty: Record<DungeonId, string> = { 1: 'Fair', 2: 'Hard', 3: 'Deadly' };
type Pick = { champion: ChampionId | 'shade'; level: number; dungeon: DungeonId };

function remembered(): Pick {
  const pick: Pick = { champion: 'varro', level: 30, dungeon: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Pick>;
    if (saved.champion === 'shade' || (saved.champion && Object.hasOwn(CHAMPIONS, saved.champion))) pick.champion = saved.champion;
    if (levels.includes(saved.level!)) pick.level = saved.level!;
    if (saved.dungeon && Object.hasOwn(DUNGEONS, saved.dungeon)) pick.dungeon = saved.dungeon;
  } catch { /* start from the defaults */ }
  return pick;
}

interface Going { run: Run; champion: SimFighter; n: number }

export function Practice() {
  const [shade] = useState(load);
  const [pick, setPick] = useState(() => {
    const saved = remembered();
    return saved.champion === 'shade' && !shade ? { ...saved, champion: 'varro' as const } : saved;
  });
  const [going, setGoing] = useState<Going | null>(null);
  const [fighters] = useState(() => shade ? shadeFighter(shade) : null);

  function choose(change: Partial<Pick>) {
    const next = { ...pick, ...change };
    setPick(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* the choice is only a convenience */ }
  }

  const own = pick.champion === 'shade' && shade;
  const level = own ? shade.level : pick.level;

  function descend() {
    const champion = pick.champion === 'shade' ? fighters! : practiceChampion(pick.champion, pick.level);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    setGoing({ run: startRun(pick.dungeon, level, champion.entry.stats.hp, seed, true), champion, n: (going?.n ?? 0) + 1 });
  }

  if (going) {
    return <RunView key={going.n} run={going.run} champion={going.champion}
      onRun={run => setGoing({ ...going, run })} onAgain={descend} onExit={() => setGoing(null)} />;
  }

  const choices = [
    ...(Object.keys(CHAMPIONS) as ChampionId[]).map(id => ({ id: id as Pick['champion'], ...CHAMPIONS[id], fighter: practiceChampion(id, pick.level) })),
    ...(shade && fighters ? [{ id: 'shade' as const, name: shade.name, fighter: fighters,
      arms: shade.equip.weapon ? itemName(shade.equip.weapon) : 'Bare hands', line: 'Your Lanternfall shade, as geared today.' }] : [])
  ];

  return (
    <main className="catacombs">
      <a className="back" href="#">← Menu</a>
      <h1>The Catacombs</h1>
      <p className="muted">The dead built downward, looking for a way out. Pick a champion, choose their doors and boons, and see how deep they get. Practice only: nothing is spent or paid.</p>

      <h2>Champion</h2>
      <div className="champions" role="group" aria-label="Champion">
        {choices.map(c => (
          <button key={c.id} type="button" className="choice" aria-pressed={pick.champion === c.id} onClick={() => choose({ champion: c.id })}>
            <FighterPortrait fighter={c.fighter} />
            <strong>{c.name}{c.id === 'shade' && <small>Your shade</small>}</strong>
            <small className="gold">{c.arms}</small>
            <small>{c.line}</small>
          </button>
        ))}
      </div>

      <h2>Level</h2>
      {own ? <p className="muted">Your shade fights at its own level, {shade.level}.</p> : (
        <div className="levels" role="group" aria-label="Level">
          {levels.map(n => <button key={n} type="button" className="choice" aria-pressed={pick.level === n} onClick={() => choose({ level: n })}>{n}</button>)}
        </div>
      )}

      <h2>Dungeon</h2>
      <div className="dungeons" role="group" aria-label="Dungeon">
        {([1, 2, 3] as DungeonId[]).map(id => (
          <button key={id} type="button" className="choice" aria-pressed={pick.dungeon === id} onClick={() => choose({ dungeon: id })}>
            <strong>{DUNGEONS[id].name}</strong>
            <small>{DUNGEONS[id].rooms.join('–')} rooms · {difficulty[id]}</small>
          </button>
        ))}
      </div>

      <button type="button" className="primary descend" onClick={descend}>Descend</button>
    </main>
  );
}
