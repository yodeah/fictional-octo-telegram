// Between rooms: the doors on offer, what is behind each, and the way out.

import { useEffect } from 'react';
import { loadHades } from '../../fight/FightView.tsx';
import {
  BOON_CHANCE, BOONS, CREATURES, DRY_STEP, FONT_HEAL, HEAL, boonValue, doorsFor,
  type CreatureId, type Door, type Run, type Trait
} from '../../rules/catacombs.ts';
import { CreaturePortrait, HeldBoons, LifeBar } from './bits.tsx';

const titles = { fight: 'Fight', elite: 'Elite', font: 'Font', hoard: 'Hoard', boss: 'The Gate Hound' };
const traits: Record<Trait, string> = { burning: 'its blows set you burning', shielded: 'it opens with a ward', frenzied: 'it is 20% faster' };
const pct = (x: number) => Math.round(x * 100);

function gives(run: Run, door: Door): string {
  const heal = pct(HEAL + boonValue(run, 'mending'));
  switch (door.kind) {
    case 'fight': return `Heals ${heal}% after. ${Math.min(100, pct(BOON_CHANCE + DRY_STEP * run.dry))}% chance of a boon.`;
    case 'elite': return `Heals ${heal}% after. Always a boon, with better odds of a rare one.`;
    case 'font': return `No fight. Heals ${pct(FONT_HEAL)}% of your life.`;
    case 'hoard': return `One hard wave. Heals ${heal}% after. Its double obols are only paid in Lanternfall.`;
    case 'boss': return 'Beat it to clear the dungeon.';
  }
}

/** Each kind of creature behind a door once, with how many there are; an elite stands apart. */
function crowd(door: Door) {
  const counts = new Map<CreatureId, number>();
  for (const id of door.creatures) counts.set(id, (counts.get(id) ?? 0) + 1);
  if (door.elite) counts.set(door.elite.creature, counts.get(door.elite.creature)! - 1);
  return [
    ...(door.elite ? [{ id: door.elite.creature, elite: true, n: 1 }] : []),
    ...[...counts].filter(([, n]) => n > 0).map(([id, n]) => ({ id, elite: false, n }))
  ];
}

export function Path({ run }: { run: Run }) {
  return (
    <ol className="run-path" aria-label={`${run.path.length} of ${run.length} rooms entered`}>
      {Array.from({ length: run.length }, (_, i) => {
        const kind = run.path[i] ?? (i === run.length - 1 ? 'boss' : undefined);
        return <li key={i} className={`${kind ? `at-${kind}` : ''} ${i < run.path.length ? 'done' : ''}`} title={kind ? titles[kind] : 'Unknown'} />;
      })}
    </ol>
  );
}

export function Doors({ run, news, onEnter, onLeave }: { run: Run; news: string; onEnter: (i: number) => void; onLeave: () => void }) {
  const doors = doorsFor(run);

  // Bake the creatures behind these doors while the player chooses, a few each frame.
  const behind = [...new Set(doors.flatMap(d => [
    ...d.creatures.map(id => `${id}:`), ...(d.elite ? [`${d.elite.creature}:elite`] : [])
  ]))].join();
  useEffect(() => {
    let alive = true, frame = 0;
    loadHades().then(({ Sprites }) => {
      if (!alive || !behind) return;
      const work = Sprites.warm(behind.split(',').map(key => ({ monster: key.split(':')[0], elite: key.endsWith(':elite') })));
      const tick = () => { if (work(6)) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    }).catch(() => {});
    return () => { alive = false; cancelAnimationFrame(frame); };
  }, [behind]);
  return (
    <>
      <h1>Room {run.room + 1} of {run.length}</h1>
      <p className="run-news" role="status">{news || (run.room ? '' : 'The stair goes down. Take the first door.')}</p>
      <Path run={run} />
      <LifeBar hp={run.hp} max={run.maxHp} />
      <HeldBoons run={run} names />
      <div className="doors">
        {doors.map((door, i) => (
          <button key={i} type="button" className={`door ${door.kind}`} onClick={() => onEnter(i)}>
            <strong>{titles[door.kind]}</strong>
            {door.creatures.length > 0 ? (
              <span className="door-creatures">
                {crowd(door).map(c => (
                  <span key={`${c.id}${c.elite}`}>
                    <CreaturePortrait id={c.id} elite={c.elite} />
                    <small>{c.elite ? `${door.elite!.trait[0].toUpperCase()}${door.elite!.trait.slice(1)} ` : ''}{CREATURES[c.id].name}{c.n > 1 ? ` ×${c.n}` : ''}</small>
                  </span>
                ))}
              </span>
            ) : <span className="door-font" style={{ color: BOONS.mending.color }} aria-hidden="true">♨</span>}
            {door.elite && <small className="warn">Elite: {traits[door.elite.trait]}.</small>}
            <small>{gives(run, door)}</small>
          </button>
        ))}
      </div>
      <button type="button" className="walk-out" onClick={onLeave}>Walk out</button>
    </>
  );
}
