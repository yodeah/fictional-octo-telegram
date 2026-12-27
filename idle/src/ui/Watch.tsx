// A watched bout in a full-screen overlay. It reads the build once when opened and never touches
// the save, so the idle hunt goes on exactly as before.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FightView, type BoutEnd } from '../fight/FightView.tsx';
import type { LineupSlot } from '../rules/build.ts';
import { boonsOf } from '../rules/boons.ts';
import { useBackCloses } from './useBackCloses.ts';
import { Versus } from './Versus.tsx';

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const speeds = [1, 2, .5];

interface Props {
  title: string;
  slots: LineupSlot[];
  map: string;
  /** Says how the bout went; the default names the winner. */
  verdict?: (end: BoutEnd) => string;
  note?: string;
  onClose: () => void;
  /** Lets the viewer start another bout with a new seed. */
  again?: boolean;
  /** Told at the deciding blow, before the verdict shows: save a result here, as the viewer may close at once. */
  onDecided?: (end: BoutEnd) => void;
  /** Told when the verdict shows. */
  onEnd?: (end: BoutEnd) => void;
  /** The first bout's seed; a new random one when left out. */
  seed?: number;
  /** Extra controls under the verdict once the bout is over. */
  after?: ReactNode;
}

export function Watch({ title, slots, map, verdict, note, onClose, again = true, onDecided, onEnd, seed, after }: Props) {
  const [bout, setBout] = useState(() => ({ n: 1, seed: seed ?? newSeed() }));
  const [speed, setSpeed] = useState(0);
  const [intro, setIntro] = useState(true);
  const [end, setEnd] = useState<BoutEnd | null>(null);
  const [skip, setSkip] = useState(0);
  const finished = useCallback((result: BoutEnd) => { setEnd(result); onEnd?.(result); }, [onEnd]);

  useBackCloses(true, onClose);
  useEffect(() => {
    if (!intro) return;
    const timer = setTimeout(() => setIntro(false), 2200);
    return () => clearTimeout(timer);
  }, [intro]);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, []);

  const glances = end ? end.fighters.map(f => f.glances) : [];
  const boons = boonsOf(slots);
  const sideName = (team: number) => slots.filter(s => s.team === team).map(s => s.name).join(' & ');
  return (
    <dialog ref={dialog} className="modal watch" onCancel={e => { e.preventDefault(); onClose(); }} aria-label={title}>
      <div className="card">
        <div className="row">
          <h2>{title}</h2>
          <div className="watch-tools">
            {!intro && !end && <button onClick={() => setSkip(n => n + 1)} title="Skip to the result">Skip ⏭</button>}
            {!intro && <button onClick={() => setSpeed((speed + 1) % speeds.length)} aria-label="Playback speed">{speeds[speed]}×</button>}
            <button onClick={onClose}>Close</button>
          </div>
        </div>
        <p className="rotate-hint fine">Turn your phone sideways for a wider view.</p>
        {(boons[0] || boons[1]) && <p className="boons fine">
          {boons.map((b, team) => b && <span key={team} title={b.text}>{sideName(team)}: <b style={{ color: b.color }}>{b.name}</b> <span className="muted">({b.text})</span></span>)}
        </p>}
        {intro ? <Versus slots={slots} begin={() => setIntro(false)} />
          : <FightView key={bout.n} slots={slots} seed={bout.seed} map={map} speed={speeds[speed]!} onDecided={onDecided} onEnd={finished} skip={skip} />}
        <div className="watch-foot">
          {end ? (
            <>
              <p className="verdict">{verdict ? verdict(end) : end.winner === null ? 'A draw.' : `${slots[end.winner]!.name} wins in ${Math.round(end.time)} s.`}</p>
              <p className="muted">Damage dealt {end.fighters.map(f => Math.round(f.dealt)).join(' – ')} · glances {glances.join(' – ')}</p>
              {again && <button className="primary" onClick={() => { setIntro(true); setEnd(null); setBout(b => ({ n: b.n + 1, seed: newSeed() })); }}>Watch another</button>}
              {after}
            </>
          ) : !intro && <p className="muted">Fighting… Blows that miss their roll land as grey <b>GLANCE</b>s for a quarter of the damage.</p>}
          {note && <p className="fine">{note}</p>}
        </div>
      </div>
    </dialog>
  );
}
