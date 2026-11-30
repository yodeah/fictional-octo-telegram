import { useCallback, useState } from 'react';
import { enemyFighter, lineup, shadeFighter } from '../rules/build.ts';
import { enemies, enemyById, enemyCombatant, zones, type Enemy } from '../rules/enemies.ts';
import { huntInfo, phase, RISK_BONUS, startHunt, stopHunt } from '../rules/farm.ts';
import { itemName, weapons } from '../rules/gear.ts';
import { combatOf, type Shade } from '../rules/shade.ts';
import type { Game } from '../state/store.ts';
import { useWorld } from './Board.tsx';
import { clock, duration, fmt } from './format.ts';
import { Watch } from './Watch.tsx';

import { EnemyPortrait, HuntScene } from './HuntScene.tsx';
import { Crossing } from './Crossing.tsx';
import { ItemLink, mostValuableDrop } from './ItemView.tsx';

type Go = (tab: 'shade' | 'board' | 'pack') => void;

export function Hunt({ game, say, go }: { game: Game; say: (m: string | null) => void; go: Go }) {
  const { shade } = game;
  const me = combatOf(shade);
  const current = shade.hunt ? enemyById(shade.hunt) : undefined;
  const world = useWorld(shade, game.now);
  const above = world.rival;
  const journal = shade.log.slice(0, 14);
  const drop = mostValuableDrop(journal.flatMap(entry => entry.itemKey ? [entry.itemKey] : []));
  const highlight = drop ? journal.findIndex(entry => entry.itemKey === drop) : -1;
  const ashore = (shade.shore ?? 0) > game.now;
  const hunt = (e: Enemy) => {
    const error = game.act((s, now) => startHunt(s, e, now));
    const info = huntInfo(me, e);
    say(error ?? (info.risky ? `A risky hunt: ${pct(info.fall)} to fall each kill. Stop in time to keep what you win.` : null));
  };

  return (
    <section className="stack">
      {current ? <Current key={current.id} game={game} /> : ashore ? <Shore shade={shade} now={game.now} /> : (
        <div className="card idle">
          <h2>Resting in Lanternfall</h2>
          <p>Pick an enemy below. Your shade keeps hunting it while the app is closed, for up to 24 hours.</p>
        </div>
      )}
      <Crossing game={game} say={say} workshop={() => go('pack')} />
      {shade.unspent > 0 && (
        <button className="notice" onClick={() => go('shade')}>
          You have <b>{shade.unspent}</b> unspent stat point{shade.unspent > 1 ? 's' : ''}. Spend them on the Shade tab →
        </button>
      )}
      {above && (
        <button className="notice rival" onClick={() => go('board')}>
          Rank <b>#{world.rank}</b> of {world.total}. Next to pass: <b>{above.name}</b>, level {above.level}, {fmt(above.totalXp - shade.totalXp)} XP ahead →
        </button>
      )}
      {zones.map(zone => (
        <div className="card zone" key={zone.id}>
          <h2>{zone.name}</h2>
          <p className="muted">{zone.blurb}</p>
          <ul className="enemies">
            {enemies.filter(e => e.zone === zone.id).map(e => {
              const info = huntInfo(me, e);
              const on = shade.hunt === e.id;
              const far = e.level > shade.level + 25;
              const locked = info.dangerous && !info.risky;
              return (
                <li key={e.id} className={on ? 'on' : locked ? 'danger' : info.risky ? 'risky' : ''}>
                  <div className="enemy-label"><EnemyPortrait enemy={e} /><div>
                    <strong>{e.name}</strong> <span className="lvl">Lv {e.level}</span>
                    <small>{weapons[e.weapon].name}{far ? '' : ` · ${duration(info.ttk)} a kill · ${Math.round(info.hurtShare * 100)}% of your life`}</small>
                    {info.swapped && !far && <small>Draws your {itemName(shade.equip.reserve!)}</small>}
                    {info.risky && !far && <small className="risk">Risky: {pct(info.fall)} to fall each kill</small>}
                  </div></div>
                  {locked ? <span className="tag">{far ? 'Far beyond you' : 'Too dangerous'}</span> : (
                    <div className="rates"><span>{fmt(info.xpPerHour)} XP/h</span><span className="gold">{fmt(info.goldPerHour)} ob/h</span></div>
                  )}
                  <button data-tutor={info.risky ? undefined : 'hunt'} className={info.risky && !on ? 'risk-btn' : undefined} disabled={locked || on || ashore} onClick={() => hunt(e)}>
                    {on ? 'Hunting' : info.risky ? 'Risk it' : 'Hunt'}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="card">
        <h2>Journal</h2>
        <ul className="log">
          {journal.map((entry, i) => (
            <li key={i} className={`${entry.kind}${i === highlight ? ' loot-highlight' : ''}`}>
              {i === highlight && drop
                ? <ItemLink source="pack" itemKey={drop} detail={<>Found at <time>{clock(entry.at)}</time></>} />
                : <><time>{clock(entry.at)}</time> {entry.text}</>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Current({ game }: { game: Game }) {
  const { shade } = game;
  const enemy = enemyById(shade.hunt!)!;
  const me = combatOf(shade);
  const foe = enemyCombatant(enemy);
  const info = huntInfo(me, enemy, foe);
  const now = phase(info, shade.carry);
  const [watching, setWatching] = useState(false);
  const close = useCallback(() => setWatching(false), []);
  return (
    <div className="card current">
      <div className="row">
        <h2>Hunting {enemy.name} <span className="lvl">Lv {enemy.level}</span></h2>
        <div className="row-tools">
          <button className="watch-btn" onClick={() => setWatching(true)}>Watch a kill</button>
          <button onClick={() => game.act(s => stopHunt(s))}>{info.risky ? 'Stop and keep it' : 'Stop'}</button>
        </div>
      </div>
      {info.risky && <p className="warn risk-run">
        Risky hunt: <b>{pct(info.fall)}</b> to fall each kill, for {Math.round((RISK_BONUS - 1) * 100)}% more XP and obols.
        {' '}At stake: <b className="gold">{fmt(shade.run?.gold ?? 0)} obols</b>{runItems(shade) ? <> and <b>{runItems(shade)} item{runItems(shade) > 1 ? 's' : ''}</b></> : null}. A fall keeps your XP but loses these and stops the hunt.
      </p>}
      <HuntScene shade={shade} enemy={enemy} ttk={info.ttk} cycle={info.cycle} />
      {watching && <WatchHunt shade={shade} enemy={enemy} onClose={close} />}
      <div className="duel">
        <Bar label={shade.name} value={now.myHp} max={me.hp} kind="me" />
        <span className={`phase ${now.label.toLowerCase()}`}>{now.label}</span>
        <Bar label={enemy.name} value={now.foeHp} max={foe.hp} kind="foe" />
      </div>
      <div className="cycle"><i style={{ width: `${now.progress * 100}%` }} /></div>
      <dl className="facts">
        <div><dt>Kill cycle</dt><dd>{duration(info.cycle)}</dd></div>
        <div><dt>XP / hour</dt><dd>{fmt(info.xpPerHour)}</dd></div>
        <div><dt>Obols / hour</dt><dd className="gold">{fmt(info.goldPerHour)}</dd></div>
        <div><dt>Kills</dt><dd>{fmt(shade.kills)}</dd></div>
        {shade.equip.reserve && <div><dt>Fights with</dt><dd>{itemName((info.swapped ? shade.equip.reserve : shade.equip.weapon) ?? '') || 'Fists'}</dd></div>}
      </dl>
    </div>
  );
}

function Bar({ label, value, max, kind }: { label: string; value: number; max: number; kind: 'me' | 'foe' }) {
  return (
    <div className={`hp ${kind}`}>
      <small>{label}</small>
      <div className="bar"><i style={{ width: `${Math.max(0, value) * 100}%` }} /><span>{Math.max(0, Math.round(value * max))} / {max}</span></div>
    </div>
  );
}

// One bout against the enemy being hunted, built from the shade as it is now. Watching changes
// nothing: the hunt's XP and obols come from the odds in rules/farm.ts.
function WatchHunt({ shade, enemy, onClose }: { shade: Shade; enemy: Enemy; onClose: () => void }) {
  const [slots] = useState(() => lineup(shadeFighter(shade), enemyFighter(enemy)));
  return (
    <Watch title={`${shade.name} vs ${enemy.name}`} slots={slots} map={enemy.zone} onClose={onClose}
      verdict={end => end.winner === 0 ? `A kill in ${Math.round(end.time)} s.`
        : end.winner === 1 ? `${enemy.name} wins this one. Your hunt still goes by the odds.` : 'Neither falls. A draw.'}
      note="Just for watching: your hunt's XP, obols and drops follow the odds, not this bout." />
  );
}

const pct = (p: number) => `${Math.max(1, Math.round(p * 100))}%`;
const runItems = (shade: Shade) => Object.entries(shade.run?.drops ?? {}).reduce((n, [key, q]) => n + Math.min(q, shade.pack[key] ?? 0), 0);

// After a fall on a risky hunt the shade washes up on the shore of the river for a few minutes.
function Shore({ shade, now }: { shade: Shade; now: number }) {
  const left = Math.max(0, Math.ceil(((shade.shore ?? 0) - now) / 1000));
  const fell = shade.log.find(entry => entry.kind === 'fall');
  return (
    <div className="card idle shore" role="status">
      <h2>Washed up on the shore</h2>
      {fell && <p>{fell.text.replace(/ Washed up on the shore\.$/, '')}</p>}
      <p className="muted">The river gives you back in <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>. Then pick a hunt again.</p>
    </div>
  );
}
