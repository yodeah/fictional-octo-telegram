// One room on the arena: its bout, then the same floor at rest with the doors onward. The champion's
// life, boons and the room count are over it. Run.tsx mounts a new one for every room.

import { useRef, useState } from 'react';
import { loadHades, type Duel } from '../../fight/arena.ts';
import { useBout } from '../../fight/FightView.tsx';
import type { SimFighter } from '../../rules/build.ts';
import { DUNGEONS, roomBattle, type CatacombSim, type Run } from '../../rules/catacombs.ts';
import { hash } from '../../rules/rng.ts';
import { fmt } from '../format.ts';
import { HeldBoons, LifeBar } from './bits.tsx';
import { Path, roomTitle, useDoors } from './Doors.tsx';

const SPEED_KEY = 'ash-and-obol.catacombs-speed';
const speeds = [1, 1.5, 2];

function rememberedSpeed() {
  try {
    const saved = Number(localStorage.getItem(SPEED_KEY));
    return speeds.includes(saved) ? saved : 1;
  } catch { return 1; }
}

interface Props {
  run: Run;
  champion: SimFighter;
  /** Practice can always skip; a real run only once the dungeon is cleared. */
  canSkip?: boolean | undefined;
  /** What just happened, shown over the doors. */
  news: string;
  /** The watched bout has ended; the rules fight the same room with this sim. */
  onDone: (sim: CatacombSim) => void;
  onEnter: (i: number) => void;
  onLeave: () => void;
}

export function CatacombFight({ run, champion, canSkip = true, news, onDone, onEnter, onLeave }: Props) {
  const [speed, setSpeed] = useState(rememberedSpeed);
  const [skip, setSkip] = useState(0);
  // What this room is, as it was when it opened: the bout to watch, or none on the stair and at a font.
  const [room] = useState(() => {
    const battle = run.phase === 'fight' ? roomBattle(run, champion) : null;
    return {
      battle,
      map: run.door?.layout ?? `${DUNGEONS[run.dungeon].map}-stair`,
      dress: { kind: run.door?.kind ?? 'fight', seed: hash(`${run.seed}:${run.room}:dress`) >>> 0 }
    };
  });
  const fighting = run.phase === 'fight';
  const { kinds: onward, still, overlay, strip } = useDoors({ run, arrives: !room.battle, onEnter, onLeave });

  function pace(next: number) {
    setSpeed(next);
    try { localStorage.setItem(SPEED_KEY, String(next)); } catch { /* only a convenience */ }
  }

  const host = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null), life = useRef<HTMLSpanElement>(null), kills = useRef<HTMLElement>(null);

  const hud = (duel: Duel) => {
    const me = duel.fighters[0]!;
    const width = `${Math.max(0, me.hp / me.maxHP * 100).toFixed(1)}%`;
    if (fill.current && fill.current.style.width !== width) fill.current.style.width = width;
    const text = `${Math.max(0, Math.ceil(me.hp))} / ${me.maxHP} life`;
    if (life.current && life.current.textContent !== text) life.current.textContent = text;
    const slain = String(run.kills + duel.fighters.filter(f => f.team === 1 && f.dead).length);
    if (kills.current && kills.current.textContent !== slain) {
      kills.current.textContent = slain;
      // The counter jumps on each kill.
      if (Number(slain) > run.kills) kills.current.animate?.([{ transform: 'scale(2)', color: '#fff' }, { transform: 'scale(1)' }],
        { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350, easing: 'ease-out' });
    }
  };

  useBout(host, {
    create: sim => {
      if (room.battle) {
        const { slots, seed, map, waves, traps, dress } = room.battle;
        return Object.assign(sim.createBattle(slots, seed, map, { waves, traps }), { dress });
      }
      // Nobody to fight: the champion alone, only to be drawn.
      const duel = sim.createBattle([{ entry: champion.entry, team: 0, name: champion.name }], 1, room.map);
      duel.events.length = 0;
      return Object.assign(duel, { dress: room.dress });
    },
    onFrame: hud,
    speed, skip, staged: !!room.battle, still,
    scenery: { doors: { kinds: onward, boss: DUNGEONS[run.dungeon].boss, open: 0 } },
    onEnd: () => { loadHades().then(({ Sim }) => onDone(Sim)); }
  }, [room]);

  return (
    // Hidden, not removed, while a boon is picked: the floor keeps its blood.
    <div className={fighting ? 'catacomb-fight' : 'catacomb-fight resting'} hidden={run.phase === 'boon'}>
      {/* The two heads are keyed apart: the bout writes into its own by hand. */}
      {fighting ? (
        <div className="catacomb-hud" key="fight">
          <div className="hud-line">
            <b>{champion.name}</b>
            <span>Room {run.room} of {run.length} · {roomTitle(run, run.door!.kind)}</span>
            <span><b ref={kills}>{run.kills}</b> slain</span>
          </div>
          <div className="bar life-bar">
            <i ref={fill} style={{ width: `${run.hp / run.maxHp * 100}%` }} /><span ref={life}>{run.hp} / {run.maxHp} life</span>
          </div>
          <HeldBoons run={run} />
        </div>
      ) : (
        <div className="rest-hud" key="rest">
          <h1>Room {run.room + 1} of {run.length}</h1>
          <p className="run-news" role="status">{news || (run.room ? '' : 'The stair goes down. Take the first door.')}</p>
          <Path run={run} />
          <LifeBar hp={run.hp} max={run.maxHp} />
          {!run.practice && <p className="run-banked">Banked: {fmt(run.xp)} XP · <span className="gold">{fmt(run.gold)} obols</span></p>}
          <HeldBoons run={run} names />
        </div>
      )}
      <div className="room-stage">
        <div className="arena-host catacomb-arena" ref={host} />
        {overlay}
      </div>
      {fighting ? (
        <div className="fight-controls">
          <div role="group" aria-label="Speed">
            {speeds.map(n => <button key={n} type="button" className="choice" aria-pressed={speed === n} onClick={() => pace(n)}>{n}×</button>)}
          </div>
          {canSkip && <button type="button" onClick={() => setSkip(n => n + 1)}>Skip</button>}
        </div>
      ) : strip}
    </div>
  );
}
