// The room's bout, with the champion's life, boons, the room count and the kill count over it.

import { useMemo, useRef, useState } from 'react';
import { loadHades, useBout, type Duel } from '../../fight/FightView.tsx';
import type { SimFighter } from '../../rules/build.ts';
import { roomBattle, type CatacombSim, type Run } from '../../rules/catacombs.ts';
import { HeldBoons } from './bits.tsx';

const kinds = { fight: 'Fight', elite: 'Elite', font: 'Font', hoard: 'Hoard', boss: 'The Gate Hound' };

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
  canSkip?: boolean;
  /** The watched bout has ended; the rules fight the same room with this sim. */
  onDone: (sim: CatacombSim) => void;
}

export function CatacombFight({ run, champion, canSkip = true, onDone }: Props) {
  const [speed, setSpeed] = useState(rememberedSpeed);
  const [skip, setSkip] = useState(0);

  function pace(next: number) {
    setSpeed(next);
    try { localStorage.setItem(SPEED_KEY, String(next)); } catch { /* only a convenience */ }
  }

  const host = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null), life = useRef<HTMLSpanElement>(null), kills = useRef<HTMLElement>(null);
  const battle = useMemo(() => roomBattle(run, champion), [run, champion]);

  const hud = (duel: Duel) => {
    const me = duel.fighters[0];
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
    create: sim => Object.assign(sim.createBattle(battle.slots, battle.seed, battle.map, { waves: battle.waves }), { dress: battle.dress }),
    onFrame: hud,
    speed, skip, staged: true,
    onEnd: () => { loadHades().then(({ Sim }) => onDone(Sim as unknown as CatacombSim)); }
  }, [battle]);

  return (
    <div className="catacomb-fight">
      <div className="catacomb-hud">
        <div className="hud-line">
          <b>{champion.name}</b>
          <span>Room {run.room} of {run.length} · {kinds[run.door!.kind]}</span>
          <span><b ref={kills}>{run.kills}</b> slain</span>
        </div>
        <div className="bar life-bar">
          <i ref={fill} style={{ width: `${run.hp / run.maxHp * 100}%` }} /><span ref={life}>{run.hp} / {run.maxHp} life</span>
        </div>
        <HeldBoons run={run} />
      </div>
      <div className="arena-host catacomb-arena" ref={host} />
      <div className="fight-controls">
        <div role="group" aria-label="Speed">
          {speeds.map(n => <button key={n} type="button" className="choice" aria-pressed={speed === n} onClick={() => pace(n)}>{n}×</button>)}
        </div>
        {canSkip && <button type="button" onClick={() => setSkip(n => n + 1)}>Skip</button>}
      </div>
    </div>
  );
}
