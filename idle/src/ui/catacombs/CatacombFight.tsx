// The room's bout, with the champion's life, boons, the room count and the kill count over it.

import { useMemo, useRef } from 'react';
import { loadHades, useBout, type Duel } from '../../fight/FightView.tsx';
import type { SimFighter } from '../../rules/build.ts';
import { roomBattle, type CatacombSim, type Run } from '../../rules/catacombs.ts';
import { HeldBoons } from './bits.tsx';

const kinds = { fight: 'Fight', elite: 'Elite', font: 'Font', hoard: 'Hoard', boss: 'The Gate Hound' };

interface Props {
  run: Run;
  champion: SimFighter;
  /** The watched bout has ended; the rules fight the same room with this sim. */
  onDone: (sim: CatacombSim) => void;
}

export function CatacombFight({ run, champion, onDone }: Props) {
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
    if (kills.current && kills.current.textContent !== slain) kills.current.textContent = slain;
  };

  useBout(host, {
    create: sim => sim.createBattle(battle.slots, battle.seed, battle.map, { waves: battle.waves }),
    onFrame: hud,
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
    </div>
  );
}
