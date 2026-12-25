// The Catacombs in Lanternfall (#grind/catacombs): runs that cost Energy and pay the shade. Every step
// is written to the save (rules/delve.ts); the screens of a run are the practice mode's.

import { useEffect, useRef, useState } from 'react';
import { delveRoom, type RoomOrder } from '../../application/delve.ts';
import { loadHades } from '../../fight/arena.ts';
import { DELVE_COST, DUNGEONS, type CatacombSim, type DungeonId, type Run } from '../../rules/catacombs.ts';
import { xpToNext } from '../../rules/curve.ts';
import {
  beginDelve, cantDelve, clearRewards, collectScrap, dungeonLock, openDelve, recordOf, stepDelve
} from '../../rules/delve.ts';
import { itemCount } from '../../rules/gear.ts';
import { DAILY_ENERGY, ENERGY_HOURS, ENERGY_MAX, energyIn, pkState } from '../../rules/energy.ts';
import { goldPerKill } from '../../rules/enemies.ts';
import type { Game } from '../../state/store.ts';
import { duration, fmt } from '../format.ts';
import { RunView } from './Run.tsx';

export function Catacombs({ game, say }: { game: Game; say: (message: string | null) => void }) {
  const { shade, now } = game;
  // A run that just ended stays on screen until it is dismissed, even across a reload.
  const [open, setOpen] = useState(() => shade.delve?.phase === 'over');
  /** What became of a room that was left mid-fight. */
  const [left, setLeft] = useState('');
  const top = useRef<HTMLDivElement>(null);

  /** Fights and saves the room on screen. Nothing is answered unless the save took it. */
  function settle(sim: CatacombSim, order: RoomOrder) {
    const settled = game.execute(delveRoom(sim, order));
    say(settled.ok ? null : settled.error);
    return settled.ok ? settled.value : null;
  }

  /** Fights out a room nobody is watching. */
  async function settleRoom() {
    if (shade.delve?.phase !== 'fight') return;
    const { Sim } = await loadHades();
    // Another press may have settled it while the arena loaded.
    const waiting = openDelve(shade);
    if (waiting?.phase !== 'fight') return;
    const settled = settle(Sim, waiting);
    if (!settled) return;
    setLeft(`You left in the middle of room ${settled.room}. It was fought without you: ${settled.result.won ? 'cleared' : 'you fell'}.`);
    if (!openDelve(shade)) setOpen(true);
  }
  useEffect(() => { settleRoom().catch(() => say('The arena could not be loaded. Reload to go on with your run.')); }, []);

  const pk = pkState(shade, now);
  const record = recordOf(shade);
  const run = shade.delve ?? null;
  const going = openDelve(shade);
  const dungeons = [1, 2, 3] as DungeonId[];

  function descend(dungeon: DungeonId) {
    const error = game.act((s, at) => beginDelve(s, dungeon, at));
    say(error);
    if (!error) { setLeft(''); setOpen(true); }
  }

  if (open && run) {
    const done = () => {
      if (run.phase === 'over') say(game.act(s => { s.delve = null; }));
      setOpen(false);
      scrollTo(0, 0);
    };
    return (
      <RunView key={run.seed} run={run} champion={run.champion} embedded opening={left} exit="Back to the stair"
        canSkip={record.cleared.includes(run.dungeon)}
        again={{ label: `Descend again · ${DELVE_COST} Energy`, why: cantDelve(shade, run.dungeon, now) }}
        onRun={(next: Run) => say(game.act((s, at) => stepDelve(s, next, at)))}
        onFought={sim => settle(sim, run)?.result ?? null}
        onAgain={() => descend(run.dungeon)} onExit={done} />
    );
  }

  return (
    <div className="stack delve" ref={top}>
      <section className="card">
        <h2>The Catacombs</h2>
        <p>The dead built downward, looking for a way out. Your shade fights each room alone, with the gear and stats it walks in with. You choose the doors and boons, and when to walk out.</p>
        <dl className="facts">
          <div><dt>Energy</dt><dd>{pk.energy} / {ENERGY_MAX}</dd></div>
          <div><dt>Next point</dt><dd>{pk.energy >= ENERGY_MAX ? 'Full' : duration(energyIn(shade, now) / 1000)}</dd></div>
        </dl>
        <p className="fine">A run costs {DELVE_COST} Energy, the same Energy the Gloam spends. A point returns every {ENERGY_HOURS} h up to {ENERGY_MAX}, and your first visit to the Gloam each day adds {DAILY_ENERGY}. A run never Bloodmarks you.</p>
      </section>

      {going && (
        <section className="card delve-open">
          <h2>Your run: {DUNGEONS[going.dungeon].name}</h2>
          <p>{going.phase === 'fight' ? `Room ${going.room} of ${going.length} is being fought.` : `${going.room} of ${going.length} rooms passed.`} {Math.ceil(going.hp)} / {going.maxHp} life · {fmt(going.xp)} XP and {fmt(going.gold)} obols banked.</p>
          {left && <p className="run-news" role="status">{left}</p>}
          <button type="button" className="primary" onClick={() => { settleRoom().then(() => setOpen(true)); }}>Resume</button>
        </section>
      )}

      {dungeons.map(id => {
        const d = DUNGEONS[id];
        const lock = dungeonLock(shade, id);
        const why = cantDelve(shade, id, now);
        const best = record.best[id - 1];
        const { key, qty } = clearRewards[id];
        const waiting = record.waiting?.[id];
        return (
          <section key={id} className={`card delve-dungeon${lock ? ' locked' : ''}`} aria-label={d.name}>
            <h2>{d.name}</h2>
            <p className="muted">{d.rooms.join('–')} rooms · {record.cleared.includes(id) ? 'Cleared' : best ? `Best: ${best} rooms passed` : 'Not yet tried'}</p>
            <p>A clear pays <b>{fmt(Math.round(xpToNext(shade.level) * d.xp))} XP</b>, about <b className="gold">{fmt(Math.round(goldPerKill(shade.level) * d.gold))} obols</b> and <b>{itemCount(key, qty)}</b>.</p>
            {!!waiting && <button onClick={() => say(game.act((s, at) => collectScrap(s, id, at)))}>
              Collect {itemCount(key, qty)}{waiting > qty && ` · ${waiting} waiting`}
            </button>}
            {lock ? <p className="warn">{lock}</p>
              : <button type="button" className="primary" disabled={!!why} onClick={() => descend(id)}>Descend · {DELVE_COST} Energy</button>}
            {!lock && why && !going && <p className="muted">{why}</p>}
          </section>
        );
      })}
      <p className="fine">Each room banks XP and obols. Walking out keeps both; a fall costs half the obols. Only a clear earns materials. If your Pack is full, collect them here later. <a href="#catacombs">Practice runs</a> are free and pay nothing.</p>
    </div>
  );
}
