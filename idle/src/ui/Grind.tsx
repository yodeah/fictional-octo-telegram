import { useEffect, useState, type FormEvent } from 'react';
import { combatLevel } from '../rules/combat.ts';
import { xpToNext, MAX_LEVEL } from '../rules/curve.ts';
import { OFFLINE_CAP } from '../rules/farm.ts';
import { itemName } from '../rules/gear.ts';
import type { RaidRecord } from '../rules/raid.ts';
import { look, news } from '../rules/seen.ts';
import { newShade, type Shade } from '../rules/shade.ts';
import { load, save, useGame, wipe, type AwayReport, type Game } from '../state/store.ts';
import { defaultAppearance, hairColors, skinTones, type Appearance } from '../rules/appearance.ts';
import { shadeFighter } from '../rules/build.ts';
import { ChampionPreview } from './ChampionPreview.tsx';
import { lessons } from './Encyclopedia.tsx';
import { TutorialBar } from './Tutorial.tsx';
import { Board } from './Board.tsx';
import { duration, fmt } from './format.ts';
import { Hunt } from './Hunt.tsx';
import { Icon, type IconName } from './icons.tsx';
import { ItemLink, ItemPage, mostValuableDrop } from './ItemView.tsx';
import { Pack, Sutler } from './Pack.tsx';
import { Pit } from './Pit.tsx';
import { Gloam } from './Gloam.tsx';
import { ShadeSheet } from './ShadeSheet.tsx';
import { Watch } from './Watch.tsx';

export function Grind({ start, itemKey }: { start?: Tab | 'tutorial'; itemKey?: string }) {
  const [shade, setShade] = useState<Shade | null>(() => load());
  // A newly woken shade starts on the guided tour; it can be left at any step.
  const [fresh, setFresh] = useState(false);
  if (!shade) return <NewShade onCreate={s => { save(s); setFresh(true); setShade(s); }} />;
  return <Playing key={shade.created} shade={shade} start={fresh && !start ? 'tutorial' : start} itemKey={itemKey} onDelete={() => { wipe(); setShade(null); }} />;
}

function NewShade({ onCreate }: { onCreate: (shade: Shade) => void }) {
  const [name, setName] = useState('');
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance);
  const preview = newShade(name || 'Nameless', 'blade', 0, 0, appearance);
  const begin = (event: FormEvent) => {
    event.preventDefault();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
    onCreate(newShade(name.trim().slice(0, 24) || 'Nameless', 'blade', Date.now(), seed, appearance));
  };
  return (
    <main className="grind">
      <a className="back" href="#">&larr; Menu</a>
      <form className="card create" onSubmit={begin}>
        <h1>Your gladiator</h1>
        <p>You died a gladiator. In hell the horn sounds again after every death. Once in an age the river shows you the living for a heartbeat. Then the water closes.</p>
        <label>Name <input value={name} onChange={e => setName(e.target.value)} maxLength={24} placeholder="Nameless" autoFocus /></label>
        <div className="creation-look">
          <ChampionPreview name={preview.name} entry={shadeFighter(preview).entry} />
          <div>{([
            ['gender', 'Gender', ['Man', 'Woman', 'Nonbinary']],
            ['skin', 'Skin tone', Object.keys(skinTones)],
            ['hair', 'Hair style', ['Cropped', 'Braided', 'Shaved']],
            ['color', 'Hair color', Object.keys(hairColors)]
          ] as const).map(([key, label, choices]) => <label key={key}>{label}
            <select value={appearance[key]} onChange={e => setAppearance({ ...appearance, [key]: e.target.value })}>
              {choices.map(choice => <option key={choice}>{choice}</option>)}
            </select></label>)}</div>
        </div>
        <p>You arrive in linen with an empty pack. Fight the Restless Shade bare-handed or forge a weapon in the Workshop.</p>
        <button className="primary" type="submit">Wake in Lanternfall</button>
        <p className="fine">Your save lives only on this device. 240 bot shades already farm this world, and they keep climbing while you are away.</p>
      </form>
    </main>
  );
}

export type Tab = 'hunt' | 'shade' | 'pack' | 'sutler' | 'pit' | 'gloam' | 'board';
const tabs: { id: Tab; label: string; short: string; icon: IconName }[] = [
  { id: 'hunt', label: 'Hunt', short: 'Hunt', icon: 'hunt' }, { id: 'shade', label: 'Shade', short: 'Shade', icon: 'shade' },
  { id: 'pack', label: 'Pack', short: 'Pack', icon: 'pack' }, { id: 'sutler', label: 'Sutler', short: 'Sutler', icon: 'sutler' },
  { id: 'pit', label: 'Cinder Pit', short: 'Pit', icon: 'pit' },
  { id: 'gloam', label: 'Gloam', short: 'PK', icon: 'skull' }, { id: 'board', label: 'Highscores', short: 'Ranks', icon: 'board' }
];

function Playing({ shade, start, itemKey, onDelete }: { shade: Shade; start?: Tab | 'tutorial'; itemKey?: string; onDelete: () => void }) {
  const game = useGame(shade);
  const [tab, setTab] = useState<Tab>(() => start && start !== 'tutorial' && tabs.some(t => t.id === start) ? start : 'hunt');
  const source = start === 'pack' || start === 'sutler' ? start : null;
  const detail = source && itemKey ? { source, itemKey } : null;
  function selectTab(next: Tab) {
    setTab(next);
    const hash = `#grind/${next}`;
    if (location.hash !== hash) {
      history.replaceState(null, '', hash);
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }
  const [lesson, setLesson] = useState<number | null>(start === 'tutorial' ? 0 : null);
  const [watchedFreePit, setWatchedFreePit] = useState(false);
  function visitLesson(index: number | null) {
    setLesson(index);
    if (index !== null) selectTab(lessons[index].tab);
    if (location.hash === '#grind/tutorial') history.replaceState(null, '', '#grind');
    window.scrollTo(0, 0);
  }
  // The tour link also works while the game is already open.
  useEffect(() => {
    if (start === 'tutorial') visitLesson(0);
    else setTab(start && tabs.some(t => t.id === start) ? start : 'hunt');
  }, [start]);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);
  const say = (message: string | null) => { if (message) setToast(message); };
  // Acknowledge the state this tab rendered. Catch-up can add more during act().
  const seen = game.ready && !game.away ? look(game.shade, tab, game.now) : null;
  useEffect(() => {
    if (seen && document.visibilityState === 'visible') game.act(s => { s.seen = seen; });
  });
  const waiting: Partial<Record<Tab, boolean>> = news(game.shade, game.now);
  const need = xpToNext(shade.level);
  // No screen, and so no action, before the first catch-up can include raids.
  if (!game.ready) return <main className="grind"><p className="muted" role="status">Waking your shade…</p></main>;
  return (
    <main className={`grind${lesson !== null ? ' touring' : ''}`}>
      <header className="top">
        <div className="row"><a className="back" href="#">&larr; Menu</a><span className="row-links">{lesson === null && <button className="linkish tour-link" onClick={() => visitLesson(0)}><Icon name="tutorial" size={17} /><span>Tour</span></button>}<a href="#encyclopedia">Encyclopedia</a></span></div>
        <div className="who">
          <h1>{shade.name}</h1>
          <p>Level <b>{shade.level}</b> · CL {combatLevel(shade.stats)} · <span className="gold">{fmt(shade.purse)} obols</span>{shade.vault ? <span className="muted"> · {fmt(shade.vault)} banked</span> : null}</p>
        </div>
        <div className="xp" title={`${fmt(shade.xp)} / ${fmt(need)} XP`}>
          <i style={{ width: `${shade.level >= MAX_LEVEL ? 100 : Math.min(100, shade.xp / need * 100)}%` }} />
          <span>{shade.level >= MAX_LEVEL ? 'Max level' : `${fmt(shade.xp)} / ${fmt(need)} XP`}</span>
        </div>
      </header>
      <nav className="tabs">
        {tabs.map(t => {
          const fresh = tab !== t.id && !!waiting[t.id];
          const points = t.id === 'shade' ? shade.unspent : 0;
          const label = fresh ? `${t.label}, something new` : points > 0 ? `${t.label}, ${points} unspent stat points` : t.label;
          return <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => selectTab(t.id)} aria-label={label} data-tutor={`tab-${t.id}`}>
            <Icon name={t.icon} size={20} />
            <span className="long">{t.label}</span><span className="short">{t.short}</span>
            {points > 0 ? <em className="badge" aria-hidden="true">{points}</em> : null}
            {fresh ? <em className="badge" aria-hidden="true">!</em> : null}
          </button>;
        })}
      </nav>
      {lesson !== null && <TutorialBar index={lesson} shade={game.shade} now={game.now} tab={tab} watchedFreePit={watchedFreePit} onTab={selectTab} go={visitLesson} />}
      {tab === 'hunt' && <Hunt game={game} say={say} go={selectTab} />}
      {tab === 'shade' && <ShadeSheet game={game} say={say} onDelete={onDelete} />}
      {tab === 'pack' && <div hidden={!!detail}><Pack game={game} say={say} /></div>}
      {tab === 'sutler' && <div hidden={!!detail}><Sutler game={game} say={say} /></div>}
      {detail && <ItemPage {...detail} game={game} say={say} />}
      {tab === 'pit' && <Pit game={game} say={say} onFreeBoutEnd={() => setWatchedFreePit(true)} />}
      {tab === 'gloam' && <Gloam game={game} say={say} />}
      {tab === 'board' && <Board game={game} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      {game.away && <Away report={game.away} game={game} />}
    </main>
  );
}

function Away({ report, game }: { report: AwayReport; game: Game }) {
  const capped = report.seconds > OFFLINE_CAP;
  const drops = Object.entries(report.drops).filter(([key]) => !key.startsWith('scrap.'));
  const scrap = Object.entries(report.drops).filter(([key]) => key.startsWith('scrap.'));
  const highlight = mostValuableDrop((drops.length ? drops : scrap).map(([key]) => key));
  const sold = Object.values(report.sold).reduce((a, b) => a + b, 0);
  const [watch, setWatch] = useState<RaidRecord | null>(null);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="away-title">
      <div className="card">
        <h2 id="away-title">While you were away</h2>
        <p className="muted">{duration(report.seconds)}{capped ? ' (your shade stops after 24 h)' : ''}</p>
        {report.kills > 0 ? (
          <ul className="summary">
            <li><b>{fmt(report.kills)}</b> kills</li>
            <li><b>+{fmt(report.xp)}</b> XP</li>
            {report.toLevel > report.fromLevel && <li>Level <b>{report.fromLevel} → {report.toLevel}</b>, +{report.points} points{game.shade.auto ? ' (auto-spent)' : ''}</li>}
            <li><b>+{fmt(report.gold)}</b> obols</li>
            {highlight && <li className="loot-highlight">
              <ItemLink source="pack" itemKey={highlight} detail={`${fmt(report.drops[highlight])} kept`} onClick={event => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) game.dismissAway();
              }} />
            </li>}
            {drops.filter(([key]) => key !== highlight).map(([key, n]) => <li key={key}>{n > 1 ? `${n} × ` : ''}{itemName(key)}</li>)}
            {scrap.filter(([key]) => key !== highlight).map(([key, n]) => <li key={key} className="muted">{n} × {itemName(key)}</li>)}
            {sold > 0 && <li className="muted">Pack full: sold {sold} item{sold > 1 ? 's' : ''} to the Sutler for {fmt(report.soldFor)} obols</li>}
          </ul>
        ) : <p>Your shade was not hunting{report.raids.length > 0 ? '.' : ', so nothing happened.'}</p>}
        {report.stopped && <p className="warn">{report.stopped}</p>}
        {report.raids.length > 0 && (
          <ul className="summary raids">
            {report.raids.map((r, i) => (
              <li key={i}>
                {r.won ? `You beat off ${r.bot} (CL ${r.cl}): +${fmt(r.gold)} obols, +${r.infamy} Infamy.`
                  : r.draw ? `A standstill with ${r.bot} (CL ${r.cl}).`
                    : `${r.bot} (CL ${r.cl}) raided you and took ${fmt(-r.gold)} obols.`}
                <button onClick={() => setWatch(r)}>Watch</button>
              </li>
            ))}
          </ul>
        )}
        <button className="primary" onClick={game.dismissAway}>Back to it</button>
      </div>
      {watch && (
        <Watch title={`${watch.bot} vs ${game.shade.name}`} slots={watch.slots} map={watch.map} seed={watch.seed} again={false} onClose={() => setWatch(null)}
          verdict={() => watch.won ? `You beat off ${watch.bot}: +${fmt(watch.gold)} obols, +${watch.infamy} Infamy.`
            : watch.draw ? `A standstill with ${watch.bot}.` : `${watch.bot} beat you and took ${fmt(-watch.gold)} obols.`} />
      )}
    </div>
  );
}
