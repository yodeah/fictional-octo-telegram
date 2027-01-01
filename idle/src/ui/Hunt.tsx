import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { enemyFighter, lineup, shadeFighter } from '../rules/build.ts';
import { rarestMissing } from '../rules/uniques.ts';
import { dropTable, enemies, enemyById, enemyCombatant, type Enemy } from '../rules/enemies.ts';
import { beginHunt, endHunt, followChoice } from '../application/hunt.ts';
import { DEADLY, phase, QUICK_KILLS, quickKill, RISK_BONUS, shadeHunt } from '../rules/farm.ts';
import { itemName, weapons } from '../rules/gear.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import { combatOf, type Shade } from '../rules/shade.ts';
import { codeReminderDue, quietCodeReminder, type Game } from '../state/store.ts';
import { perform } from './perform.ts';
import { useWorld } from './Board.tsx';
import { clock, duration, fmt } from './format.ts';
import { Watch } from './Watch.tsx';

import { EnemyPortrait, HuntScene } from './HuntScene.tsx';
import { NextSteps } from './NextSteps.tsx';
import { Crossing } from './Crossing.tsx';
import { Descent } from './Descent.tsx';
import { StoryChapter } from './Story.tsx';
import { RationPicker } from './Hearth.tsx';
import { onTask, slayerAllows } from '../rules/slayer.ts';
import { ItemArt, ItemLink } from './ItemView.tsx';
import { mostValuableDrop } from '../rules/away.ts';
import { currentMeal, hasMeals } from '../rules/supplies.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { forgeBlocked, forgeLeft } from '../rules/trades.ts';
import { stageArt } from './LocationArt.ts';
import { workshopHref, type WorkshopStation } from './workshopRoutes.ts';
import { useBackCloses } from './useBackCloses.ts';

type Go = (tab: 'shade' | 'board' | 'pack' | 'quests' | 'sutler' | 'workshop', station?: WorkshopStation) => void;

export function Hunt({ game, say, go }: { game: Game; say: (m: string | null) => void; go: Go }) {
  const { shade } = game;
  const here = locationOf(shade);
  const zone = locationInfo(here)!;
  const current = shade.hunt ? enemyById(shade.hunt) : undefined;
  const [inspected, setInspected] = useState<Enemy | null>(null);
  // Kept here, so the bout stays open when the hunt behind it ends or moves on.
  const [watched, setWatched] = useState<Enemy | null>(null);
  const closeWatched = useCallback(() => setWatched(null), []);
  const world = useWorld(shade, game.now);
  const above = world.rival;
  const journal = shade.log.slice(0, 14);
  // Forged, worn and collected gear has an item too, but it was not found.
  const finds = journal.map(entry => entry.text.startsWith('Found ') ? entry.itemKey : undefined);
  const drop = mostValuableDrop(finds.filter(key => key !== undefined));
  const highlight = drop ? finds.indexOf(drop) : -1;
  const ashore = (shade.shore ?? 0) > game.now;
  // What the shade already has, so a row can show the best drop still missing.
  const held = [...Object.keys(shade.pack).filter(key => shade.pack[key]! > 0), ...Object.values(shade.equip).filter(key => !!key)] as string[];
  // Bring the running hunt into view once it has started.
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) return;
    started.current = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.card.current')?.scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' });
  });
  const hunt = (e: Enemy) => {
    started.current = perform(game, say, beginHunt(e), ({ risky, fall }) =>
      risky ? `${deadly(fall) ? 'A deadly' : 'A risky'} hunt: ${pct(fall)} to fall each kill. Stop in time to keep what you win.` : null).ok;
  };

  return (
    <section className="stack">
      {current ? <Current key={current.id} game={game} enemy={current} inspect={() => setInspected(current)} watch={() => setWatched(current)} /> : ashore ? <Shore shade={shade} now={game.now} /> : null}
      <NextSteps game={game} say={say} go={go} />
      <ForgeStatus shade={shade} now={game.now} />
      <CodeReminder level={shade.level} go={go} />
      <div className="card zone">
        <h2>Hunt in the {zone.name}</h2>
        {!current && !ashore && <p className="muted">Pick an enemy. Your hunt keeps going for up to {shade.lantern ? 48 : 24} hours while you’re away.</p>}
        <label className="follow">
          <input type="checkbox" checked={!!shade.follow} onChange={e => {
            const on = e.target.checked;
            game.execute(followChoice(on));
          }} />
          Move to a better safe hunt here as I level
        </label>
        <ul className="enemies">
          {enemies.filter(e => e.zone === zone.id).map(e => {
            const info = shadeHunt(shade, e);
            const locked = !slayerAllows(shade, e);
            const on = shade.hunt === e.id;
            const far = e.level > shade.level + 25;
            const inspect = () => setInspected(e);
            return (
              <li key={e.id} className={on ? 'on' : locked ? 'danger' : info.risky ? 'risky' : ''}>
                {/* The portrait opens the card too; keyboards and screen readers use the name. */}
                <button type="button" className="enemy-face" tabIndex={-1} aria-hidden="true" onClick={inspect}><EnemyPortrait enemy={e} /></button>
                <button type="button" className="enemy-inspect" aria-haspopup="dialog" aria-labelledby={`hunt-target-${e.id}`}
                  aria-describedby={locked ? undefined : `hunt-target-odds-${e.id}`} onClick={inspect}>
                  <span><strong id={`hunt-target-${e.id}`}>{e.name}</strong> <span className="lvl">Lv {e.level}</span></span>
                </button>
                {!locked && <small className="enemy-rates" id={`hunt-target-odds-${e.id}`}>
                  {fmt(info.xpPerHour)} XP/h · <span className="gold">{fmt(info.goldPerHour)} obols/h</span>{!far && ` · ${Math.round(info.hurtShare * 100)}% life`}
                </small>}
                <div className="enemy-notes">
                  {info.risky && !locked && <small className="risk">{deadly(info.fall) ? 'Deadly' : 'Risky'}: {pct(info.fall)} to fall</small>}
                  {e.slayer && <small className={locked ? 'warn' : undefined}>Needs Slayer {e.slayer}</small>}
                  {onTask(shade, e) && <small className="gold">Your task: {shade.task!.left} to go</small>}
                  {quickKill(shade, e) && <small className="gold">Quick kills: {QUICK_KILLS - shade.kills} left</small>}
                  {info.swapped && !far && <small>Draws your secondary</small>}
                  {far && !locked && <small>Far beyond you</small>}
                </div>
                <RowDrop enemy={e} held={held} />
                {locked ? <span className="tag">Locked</span> : (
                  <button data-tutor={info.risky ? undefined : 'hunt'} className={info.risky && !on ? 'enemy-go risk-btn' : 'enemy-go'} disabled={on || ashore} onClick={() => hunt(e)}>
                    {on ? 'Hunting' : info.risky ? (deadly(info.fall) ? 'Dare it' : 'Risk it') : 'Hunt'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <Descent game={game} say={say} />
      {here !== 'temple' && <StoryChapter game={game} say={say} zone={here} />}
      {watched && <WatchHunt shade={shade} enemy={watched} onClose={closeWatched} />}
      {inspected && <EnemyDetails shade={shade} enemy={inspected} close={() => setInspected(null)} />}
      {here === 'temple' && <Crossing game={game} say={say} workshop={() => go('workshop', skillOpen(shade, 'smithing') ? 'smithing' : 'mining')} />}
      {hasMeals(shade) && <div className="card"><h2>Rations</h2><RationPicker game={game} say={say} /></div>}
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

// One line on what the anvil is doing: the order in hand, or that it has stopped for want of room.
function ForgeStatus({ shade, now }: { shade: Shade; now: number }) {
  const order = shade.forge?.[0];
  if (!order || !skillOpen(shade, 'smithing')) return null;
  if (forgeBlocked(shade)) return <a className="forge-status warn" href="#grind/pack" onClick={() => window.scrollTo(0, 0)}>Anvil paused: Pack full</a>;
  const left = forgeLeft({ ...shade, forge: [order] }, now);
  return <a className="forge-status" href={workshopHref('smithing')}>
    Forging {order.made + 1} of {order.qty} {itemName(`${order.type}@${order.tier}`)} · {duration(left)} left
  </a>;
}

function CodeReminder({ level, go }: { level: number; go: Go }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || !codeReminderDue(level)) return null;
  const open = () => {
    go('shade');
    // The save code card sits at the bottom of the Shade screen.
    setTimeout(() => document.querySelector('.save-code')?.scrollIntoView({ block: 'center' }));
  };
  return (
    <div className="code-reminder" role="note">
      <p>Your shade lives only on this device.</p>
      <button type="button" onClick={open}>Copy a save code</button>
      <button type="button" onClick={() => { quietCodeReminder(); setDismissed(true); }}>Dismiss</button>
    </div>
  );
}

function Current({ game, enemy, inspect, watch }: { game: Game; enemy: Enemy; inspect: () => void; watch: () => void }) {
  const { shade } = game;
  const me = combatOf(shade);
  const foe = enemyCombatant(enemy);
  const info = shadeHunt(shade, enemy, foe);
  const now = phase(info, shade.carry);
  return (
    <div className="card current">
      <div className="row">
        <h2>Hunting <button type="button" className="enemy-title" aria-haspopup="dialog" onClick={inspect}>{enemy.name}</button> <span className="lvl">Lv {enemy.level}</span></h2>
        <div className="row-tools">
          <button className="watch-btn" onClick={watch}>Watch a kill</button>
          <button onClick={() => game.execute(endHunt)}>{info.risky ? 'Stop and keep it' : 'Stop'}</button>
        </div>
      </div>
      {info.risky && <p className="warn risk-run">
        Risky hunt: <b>{pct(info.fall)}</b> to fall each kill, for {Math.round((RISK_BONUS - 1) * 100)}% more XP and obols.
        {' '}At stake: <b className="gold">{fmt(shade.run?.gold ?? 0)} obols</b>{runItems(shade) ? <> and <b>{runItems(shade)} item{runItems(shade) > 1 ? 's' : ''}</b></> : null}. A fall keeps your XP but loses these and stops the hunt.
      </p>}
      <HuntScene shade={shade} enemy={enemy} ttk={info.ttk} cycle={info.cycle} hurt={info.hurtShare} swapped={info.swapped} />
      <div className="duel">
        <Bar label={shade.name} value={now.myHp} max={me.hp} kind="me" />
        <span className={`phase ${now.label.toLowerCase()}`}>{now.label}</span>
        <Bar label={enemy.name} value={now.foeHp} max={foe.hp} kind="foe" />
      </div>
      <div className="cycle"><i style={{ width: `${now.progress * 100}%` }} /></div>
      <dl className="facts">
        <div><dt>Kill, with rest</dt><dd>{duration(info.cycle)}</dd></div>
        <div><dt>XP / hour</dt><dd>{fmt(info.xpPerHour)}</dd></div>
        <div><dt>Obols / hour</dt><dd className="gold">{fmt(info.goldPerHour)}</dd></div>
        <div><dt>Kills</dt><dd>{fmt(shade.kills)}</dd></div>
        {hasMeals(shade) && <div><dt>Current meal</dt><dd>{currentMeal(shade)}</dd></div>}
        {onTask(shade, enemy) && <div><dt>Slayer task</dt><dd>{shade.task!.left} to go</dd></div>}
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

const deadly = (fall: number) => fall >= DEADLY;
const chance = (p: number) => `1 in ${Math.max(1, Math.round(1 / p)).toLocaleString('en-US')}`;

function EnemyDetails({ shade, enemy, close }: { shade: Shade; enemy: Enemy; close: () => void }) {
  useBackCloses(true, close);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  const info = shadeHunt(shade, enemy);
  const far = enemy.level > shade.level + 25;
  return (
    <dialog ref={dialog} className="card enemy-profile" aria-labelledby="hunt-enemy-name"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      <header className="row">
        <div><h2 id="hunt-enemy-name">{enemy.name}</h2><small>Level {enemy.level} · {weapons[enemy.weapon]!.name}{enemy.slayer ? ` · Slayer ${enemy.slayer}` : ''}</small></div>
        <button type="button" autoFocus onClick={close}>Close</button>
      </header>
      <div className="enemy-profile-content">
        <div className="enemy-scene" style={{ backgroundImage: `linear-gradient(#100d1533, #100d15c4), url("${stageArt[enemy.zone]}")` }}>
          <EnemyPortrait enemy={enemy} large />
        </div>
        <section>
          <dl className="facts">
            {far ? <div><dt>Odds</dt><dd>Far beyond you</dd></div> : <>
              <div><dt>Fight</dt><dd>{duration(info.ttk)}</dd></div>
              <div><dt>Rest</dt><dd>{duration(Math.round(info.cycle) - Math.round(info.ttk))}</dd></div>
              <div><dt>Life per kill</dt><dd>{Math.round(info.hurtShare * 100)}%</dd></div>
            </>}
            {info.risky && slayerAllows(shade, enemy) && <div><dt>{deadly(info.fall) ? 'Deadly' : 'Risky'}</dt><dd className="risk">{pct(info.fall)} to fall each kill</dd></div>}
            {info.swapped && !far && <div><dt>Draws your secondary</dt><dd>{itemName(shade.equip.reserve!)}</dd></div>}
          </dl>
          {info.risky && slayerAllows(shade, enemy) && Math.round(info.eased * 100) > 0 &&
            <p className="fine">Your Defence cuts the risk of falling by {Math.round(info.eased * 100)}%.</p>}
          <h3>Drops</h3>
          <ul className="enemy-loot">
            {dropTable(enemy).map(line => <li key={line.key}>
              <ItemArt itemKey={line.key} />
              <div><strong>{itemName(line.key)}</strong><small>{chance(line.chance)} per kill</small></div>
            </li>)}
          </ul>
        </section>
      </div>
    </dialog>
  );
}

// One picture of an enemy's loot, so a hunt can be chosen for it: the rarest named unique the shade
// does not have, or the scrap once it has them all. The enemy's card lists every drop.
function RowDrop({ enemy, held }: { enemy: Enemy; held: string[] }) {
  const drop = rarestMissing(enemy.id, held) ?? dropTable(enemy).find(line => line.key.startsWith('scrap.'))!;
  const label = `${itemName(drop.key)}: ${chance(drop.chance)} per kill`;
  return <span className="enemy-drop" role="img" aria-label={label} title={label}>
    <ItemArt itemKey={drop.key} /><small>1/{Math.round(1 / drop.chance).toLocaleString('en-US')}</small>
  </span>;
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
