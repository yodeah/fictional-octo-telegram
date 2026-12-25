import { useEffect, useState, type FormEvent } from 'react';
import { awayLinks, byBestFind, foldRaids, obolChange, type AwayReport } from '../rules/away.ts';
import { combatLevel } from '../rules/combat.ts';
import { xpToNext, MAX_LEVEL } from '../rules/curve.ts';
import { locationOf } from '../rules/locations.ts';
import { offlineCap } from '../rules/farm.ts';
import { itemName, stacks } from '../rules/gear.ts';
import { newShade, type Shade } from '../rules/shade.ts';
import { wear } from '../application/pack.ts';
import { acknowledge } from '../application/training.ts';
import type { Branch } from '../rules/milestones.ts';
import { closestRaid, type RaidRecord } from '../rules/raid.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { look, news } from '../rules/seen.ts';
import { rarityNames, rarityOf, uniqueOf } from '../rules/uniques.ts';
import { load, save, storedSave, useGame, wipe, type Game } from '../state/store.ts';
import { defaultAppearance, hairColors, skinTones, type Appearance } from '../rules/appearance.ts';
import { shadeFighter } from '../rules/build.ts';
import { ChampionPreview } from './ChampionPreview.tsx';
import { lessons } from './Encyclopedia.tsx';
import { TutorialBar } from './Tutorial.tsx';
import { Board } from './Board.tsx';
import { DamagedSave } from './DamagedSave.tsx';
import { Catacombs } from './catacombs/index.tsx';
import { duration, fmt, signed } from './format.ts';
import { perform } from './perform.ts';
import { Hunt } from './Hunt.tsx';
import { Quests } from './Quests.tsx';
import { Slayer } from './Slayer.tsx';
import { NavDrawer, type NavTab } from './NavDrawer.tsx';
import { itemHref, ItemLink, ItemPage } from './ItemView.tsx';
import { Moments } from './Moments.tsx';
import { Pack, Sutler } from './Pack.tsx';
import type { Say, ToastAction } from './sales.ts';
import { Pit } from './Pit.tsx';
import { Gloam } from './Gloam.tsx';
import { ShadeSheet } from './ShadeSheet.tsx';
import { Techniques } from './Techniques.tsx';
import { onLayerEntry } from './useBackCloses.ts';
import { Watch } from './Watch.tsx';
import { Workshop } from './Workshop.tsx';
import { stationLabel, workshopHref, type WorkshopStation } from './workshopRoutes.ts';

export function Grind({ start, itemKey, station, branch }: { start?: Tab | 'tutorial' | undefined; itemKey?: string | undefined; station?: WorkshopStation | undefined; branch?: Branch | undefined }) {
  const [shade, setShade] = useState<Shade | null>(() => load());
  // A newly woken shade starts on the guided tour; it can be left at any step.
  const [fresh, setFresh] = useState(false);
  // A save that is there but can't be read is never written over without asking.
  const [damaged, setDamaged] = useState(() => {
    const stored = storedSave();
    return stored.state === 'damaged' ? stored : null;
  });
  if (!shade && damaged) return <DamagedSave raw={damaged.raw} backup={damaged.backup} onStartOver={() => { wipe(); setDamaged(null); }} />;
  if (!shade) return <NewShade onCreate={s => { save(s); setFresh(true); setShade(s); }} />;
  return <Playing key={shade.created} shade={shade} start={fresh && !start ? 'tutorial' : start} itemKey={itemKey} station={station} branch={branch} onDelete={() => { wipe(shade); setShade(null); }} />;
}

function NewShade({ onCreate }: { onCreate: (shade: Shade) => void }) {
  const [name, setName] = useState('');
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance);
  const preview = newShade(name || 'Nameless', 'blade', 0, 0, appearance);
  const begin = (event: FormEvent) => {
    event.preventDefault();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]! | 0;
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
        <p>You arrive in linen with an empty pack. Start by hunting the Restless Shade bare-handed. The ferry keeper can open the mines once the landing is clear.</p>
        <button className="primary" type="submit">Wake in Lanternfall</button>
        <p className="fine">Your save lives only on this device. 240 bot shades already farm this world, and they keep climbing while you are away.</p>
      </form>
    </main>
  );
}

/** The Encyclopedia lesson that explains each screen, for the ? button beside the name. */
const helpTopic: Record<Tab, string> = {
  hunt: 'Choose a hunt', quests: 'Follow the ferry keeper', slayer: 'Take a Slayer task', shade: 'Train your gladiator',
  pack: 'Arm your gladiator', workshop: 'Smithing', sutler: 'Trade at the Sutler', pit: 'Read the odds', gloam: 'Enter the Gloam', catacombs: 'The Catacombs in Lanternfall', board: 'Find your rivals'
};

export type Tab = 'hunt' | 'quests' | 'slayer' | 'shade' | 'pack' | 'workshop' | 'sutler' | 'pit' | 'gloam' | 'catacombs' | 'board';
const tabs: NavTab[] = [
  { id: 'hunt', label: 'Hunt', icon: 'hunt', hint: 'Quests and the idle hunt' },
  { id: 'quests', label: 'Quests', icon: 'scroll', hint: 'Skill quests and new weapons' },
  { id: 'slayer', label: 'Slayer', icon: 'skull', hint: 'Tasks from the Gaoler' },
  { id: 'shade', label: 'Shade', icon: 'shade', hint: 'Stats, skills and spells' },
  { id: 'pack', label: 'Pack', icon: 'pack', hint: 'Gear and supplies' },
  { id: 'workshop', label: 'Workshop', icon: 'forge', hint: 'Crafting and gathering stations' },
  { id: 'sutler', label: 'Sutler', icon: 'sutler', hint: 'Trade with the local sutler' },
  { id: 'pit', label: 'Cinder Pit', icon: 'pit', hint: 'Wager on duels' },
  { id: 'gloam', label: 'Gloam', icon: 'eye', hint: 'PK raids and the Vault' },
  { id: 'catacombs', label: 'Catacombs', icon: 'stair', hint: 'Runs for XP and obols' },
  { id: 'board', label: 'Highscores', icon: 'board', hint: 'Rivals and ranks' }
];

function Playing({ shade, start, itemKey, station, branch, onDelete }: { shade: Shade; start?: Tab | 'tutorial' | undefined; itemKey?: string | undefined; station?: WorkshopStation | undefined; branch?: Branch | undefined; onDelete: () => void }) {
  const game = useGame(shade);
  // Ask the browser not to clear the save when space runs short. A refusal changes nothing.
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); }, []);
  const [tab, setTab] = useState<Tab>(() => start && start !== 'tutorial' && tabs.some(t => t.id === start) ? start : 'hunt');
  const source = start === 'workshop' && station ? 'pack' : start === 'pack' || start === 'sutler' ? start : null;
  const detail = source && itemKey ? {
    source, itemKey, backHref: station ? workshopHref(station) : undefined, backLabel: station ? stationLabel(station) : undefined
  } : null;
  function selectTab(next: Tab, nextStation?: WorkshopStation) {
    setTab(next);
    const hash = next === 'workshop' ? workshopHref(nextStation) : `#grind/${next}`;
    if (location.hash !== hash) {
      // A new screen gets its own history entry. It takes over the open drawer's entry instead,
      // and a tour link or bare #grind that only needs tidying is replaced.
      const tidy = location.hash === '#grind/tutorial' || (location.hash === '#grind' && next === tab);
      history[onLayerEntry() || tidy ? 'replaceState' : 'pushState'](null, '', hash);
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }
  const [lesson, setLesson] = useState<number | null>(start === 'tutorial' ? 0 : null);
  const [watchedFreePit, setWatchedFreePit] = useState(false);
  function visitLesson(index: number | null) {
    setLesson(index);
    if (index !== null) selectTab(lessons[index]!.tab, lessons[index]!.station);
    window.scrollTo(0, 0);
  }
  // The tour link also works while the game is already open.
  useEffect(() => {
    if (start === 'tutorial') visitLesson(0);
    else {
      setTab(start && tabs.some(t => t.id === start) ? start : 'hunt');
      // Name the Hunt screen in the address, so Back to it is the same as picking it.
      if (location.hash === '#grind') history.replaceState(history.state, '', '#grind/hunt');
    }
  }, [start]);
  const [toast, setToast] = useState<{ message: string; action?: ToastAction | undefined } | null>(null);
  useEffect(() => {
    if (!toast) return;
    // Longer when there is something to tap.
    const id = setTimeout(() => setToast(null), toast.action ? 6000 : 2600);
    return () => clearTimeout(id);
  }, [toast]);
  const say: Say = (message, action) => { if (message) setToast({ message, action }); };
  // Acknowledge the state this tab rendered. Catch-up can add more during the commit.
  const seen = game.ready && !game.away ? look(game.shade, tab) : null;
  useEffect(() => {
    if (seen && document.visibilityState === 'visible') game.execute(acknowledge(seen));
  });
  const shownTabs = tabs.filter(t => t.id !== 'slayer' || t.id === tab || skillOpen(shade, 'slayer'));
  const waiting: Partial<Record<Tab, boolean>> = news(game.shade, game.now);
  const need = xpToNext(shade.level);
  const marks: Partial<Record<Tab, string>> = {};
  for (const t of tabs) if (waiting[t.id]) marks[t.id] = '!';
  if (shade.unspent > 0) marks.shade = String(shade.unspent);
  // No screen, and so no action, before the first catch-up can include raids.
  if (!game.ready) return <main className="grind"><p className="muted" role="status">Waking your shade…</p></main>;
  return (
    <main className={`grind${lesson !== null ? ' touring' : ''}`} data-location={locationOf(shade)}>
      <NavDrawer tabs={shownTabs} tab={tab} marks={marks} purse={shade.purse} name={shade.name} onTab={selectTab}
        onTour={lesson === null ? () => visitLesson(0) : undefined} flash={lesson !== null ? lessons[lesson]!.tab : undefined} />
      <header className="top">
        <div className="who">
          <h1>{shade.name} <a className="help" href={`#encyclopedia/${encodeURIComponent(branch ? 'Techniques' : helpTopic[tab as Tab] ?? '')}`} title="Open the Encyclopedia entry for this screen" aria-label="Help for this screen">?</a></h1>
          <p>Level <b>{shade.level}</b> · CL {combatLevel(shade.stats)} · <span className="gold">{fmt(shade.purse)} obols</span>{shade.vault ? <span className="muted"> · {fmt(shade.vault)} banked</span> : null}</p>
        </div>
        <div className="xp" title={`${fmt(shade.xp)} / ${fmt(need)} XP`}>
          <i style={{ width: `${shade.level >= MAX_LEVEL ? 100 : Math.min(100, shade.xp / need * 100)}%` }} />
          <span>{shade.level >= MAX_LEVEL ? 'Max level' : `${fmt(shade.xp)} / ${fmt(need)} XP`}</span>
        </div>
      </header>
      {lesson !== null && <TutorialBar index={lesson} shade={game.shade} now={game.now} tab={tab} station={station} watchedFreePit={watchedFreePit} onTab={selectTab} go={visitLesson} />}
      {tab === 'hunt' && <Hunt game={game} say={say} go={selectTab} />}
      {tab === 'quests' && <Quests game={game} say={say} />}
      {tab === 'slayer' && <Slayer game={game} say={say} />}
      {tab === 'workshop' && <div hidden={!!detail}><Workshop game={game} say={say} station={station} /></div>}
      {tab === 'shade' && (branch ? <Techniques shade={shade} branch={branch} /> : <ShadeSheet game={game} say={say} onDelete={onDelete} />)}
      {tab === 'pack' && <div hidden={!!detail}><Pack game={game} say={say} /></div>}
      {tab === 'sutler' && <div hidden={!!detail}><Sutler game={game} say={say} /></div>}
      {detail && <ItemPage {...detail} game={game} say={say} />}
      {tab === 'pit' && <Pit game={game} say={say} onFreeBoutEnd={() => setWatchedFreePit(true)} />}
      {tab === 'gloam' && <Gloam game={game} say={say} go={selectTab} />}
      {tab === 'catacombs' && <Catacombs game={game} say={say} />}
      {tab === 'board' && <Board game={game} />}
      {toast && <div className="toast" role="status">
        <span>{toast.message}</span>
        {toast.action && <button onClick={toast.action.run}>{toast.action.label}</button>}
      </div>}
      <Moments waiting={game.moments} take={game.takeMoment} shade={game.shade}
        onShade={() => { selectTab('shade'); window.scrollTo(0, 0); }}
        onItem={key => { location.hash = itemHref('pack', key); }}
        onEquip={key => perform(game, say, wear(key), () => `Equipped ${itemName(key)}.`)} />
      {game.away && <Away report={game.away} game={game} go={selectTab} />}
    </main>
  );
}

const raidLine = (r: RaidRecord) => r.won ? `You drove off ${r.bot} (CL ${r.cl}): +${fmt(r.gold)} obols, +${r.infamy} Infamy.`
  : r.draw ? `A standstill with ${r.bot} (CL ${r.cl}).`
    : `${r.bot} (CL ${r.cl}) raided you and took ${fmt(-r.gold)} obols.`;

/** How close the raid came, from the winner's life left. */
function closenessLine(r: RaidRecord): string {
  if (r.draw || r.margin === undefined) return '';
  const left = Math.max(1, Math.round(r.margin * 100));
  return r.won ? ` You had ${left}% of your life left.` : ` They had ${left}% of their life left.`;
}

function Away({ report, game, go }: { report: AwayReport; game: Game; go: (tab: Tab) => void }) {
  const capped = report.seconds > offlineCap(game.shade);
  const loot = Object.entries(report.drops);
  const finds = loot.map(([key]) => key).filter(key => rarityOf(key)).sort(byBestFind);
  // Gear before stacks of scrap and supplies.
  const other = loot.filter(([key]) => !rarityOf(key)).sort(([a], [b]) => Number(stacks(a)) - Number(stacks(b)));
  const sold = Object.values(report.sold).reduce((a, b) => a + b, 0);
  const [watch, setWatch] = useState<RaidRecord | null>(null);
  const closest = closestRaid(report.raids);
  const rivals = foldRaids(report.raids.filter(r => r !== closest));
  const links = awayLinks(game.shade, game.now);
  const obols = obolChange(report, game.shade.purse);
  const sign = (n: number) => n > 0 ? 'gold' : n < 0 ? 'warn' : undefined;
  // What explains the net, leaving out what didn't happen. A raid that moved nothing still shows.
  const causes = ([
    ['Hunt', obols.hunt, obols.hunt !== 0],
    [`Pack full: ${sold} item${sold > 1 ? 's' : ''} sold`, obols.sales, sold > 0],
    [`Raids (${report.raids.length})`, obols.raids, report.raids.length > 0],
    ['Run lost in your fall', -obols.lost, obols.lost !== 0],
    ['Since you returned', obols.since, obols.since !== 0]
  ] as const).filter(([, , show]) => show);
  const raidItem = (r: RaidRecord, i: number) => <li key={i}>{raidLine(r)} <button onClick={() => setWatch(r)}>Watch</button></li>;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="away-title">
      <div className="card away">
        <div className="away-body">
          <h2 id="away-title">While you were away</h2>
          <p className="muted">{duration(report.seconds)}{capped ? ` (your shade stopped after ${offlineCap(game.shade) / 3600} h)` : ''}</p>
          {(causes.length > 0 || obols.net !== 0 || report.kills > 0) && <section className="away-obols" aria-label="Obols">
            <p className="away-net">Net obols <b className={sign(obols.net)}>{signed(obols.net)}</b></p>
            <p className="away-purse">Purse {fmt(report.purseBefore)} → {fmt(game.shade.purse)}</p>
            {causes.length > 0 && <dl>
              {causes.map(([label, n]) => <div key={label}><dt>{label}</dt><dd className={sign(n)}>{signed(n)}</dd></div>)}
            </dl>}
          </section>}
          {report.toLevel > report.fromLevel && <p className="away-level">Level <b>{report.fromLevel} → {report.toLevel}</b>, +{report.points} point{report.points > 1 ? 's' : ''}{game.shade.auto ? ' (auto-spent)' : ''}</p>}
          {finds.length > 0 && <ul className="summary away-finds" aria-label="Rare finds">
            {finds.map(key => <li key={key} className={`loot-highlight rarity-${rarityOf(key)}`}>
              <ItemLink source="pack" itemKey={key} detail={`${rarityNames[rarityOf(key)!]}${uniqueOf(key) ? ' unique' : ''} · ${fmt(report.drops[key]!)} kept`} onClick={event => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) game.dismissAway();
              }} />
            </li>)}
          </ul>}
          {report.kills > 0 ? (
            <dl className="away-figures">
              <div><dt>Kills</dt><dd>{fmt(report.kills)}</dd></div>
              <div><dt>XP</dt><dd>+{fmt(report.xp)}</dd></div>
            </dl>
          ) : !Object.keys(report.gathered).length && !Object.keys(report.forged ?? {}).length && !report.raids.length && !report.stopped && <p>Your shade was resting.</p>}
          {report.stopped && <p className="warn">{report.stopped}</p>}
          <ul className="summary">
            {report.movedTo && <li>Moved on to hunt <b>{report.movedTo}</b></li>}
            {!!report.equipped?.length && <li>Put on <b>{[...new Set(report.equipped)].map(itemName).join(', ')}</b></li>}
            {report.eaten > 0 && <li><b>{fmt(report.eaten)}</b> meals eaten</li>}
            {report.tasks > 0 && <li><b>{report.tasks}</b> Slayer task{report.tasks > 1 ? 's' : ''} complete</li>}
            {!!report.salvaged && <li>Salvaged <b>{fmt(report.salvaged)}</b> spare item{report.salvaged > 1 ? 's' : ''} into scrap</li>}
          </ul>
          {other.length > 0 && <details className="away-fold">
            <summary>Other loot ({fmt(other.reduce((sum, [, n]) => sum + n, 0))})</summary>
            <ul className="summary">
              {other.map(([key, n]) => <li key={key}>{n > 1 ? `${fmt(n)} × ` : ''}{itemName(key)}</li>)}
            </ul>
          </details>}
          {Object.keys(report.forged ?? {}).length > 0 && <ul className="summary" aria-label="Forged gear">
            {Object.entries(report.forged ?? {}).map(([key, qty]) => <li key={key}>Forged {fmt(qty)} × {itemName(key)}</li>)}
          </ul>}
          {Object.keys(report.gathered).length > 0 && <ul className="summary" aria-label="Gathered supplies">
            {Object.entries(report.gathered).map(([key, qty]) => <li key={key}>Gathered {fmt(qty)} × {itemName(key)}</li>)}
          </ul>}
          {closest && (
            <div className="raid-highlight">
              <div>
                <strong>{report.raids.length > 1 ? 'Closest raid' : 'Raided'}: {closest.bot} <span className="muted">CL {closest.cl}</span></strong>
                <small>{closest.won ? `You drove them off: +${fmt(closest.gold)} obols, +${closest.infamy} Infamy.` : closest.draw ? 'A standstill.' : `They took ${fmt(-closest.gold)} obols.`}{closenessLine(closest)}</small>
              </div>
              <button className="primary" onClick={() => setWatch(closest)}>Watch it</button>
            </div>
          )}
          {rivals.map(rival => rival.raids.length > 1
            ? <details className="away-fold" key={rival.bot}>
              <summary>{rival.bot} ×{rival.raids.length}: {signed(rival.gold)} obols</summary>
              <ul className="summary raids">{rival.raids.map(raidItem)}</ul>
            </details>
            : <ul className="summary raids" key={rival.bot}>{rival.raids.map(raidItem)}</ul>)}
          {links.length > 0 && <nav className="away-next" aria-label="Waiting for you">
            <h3>Waiting for you</h3>
            {links.map(link => <button key={link.label} onClick={() => { game.dismissAway(); go(link.tab); }}>{link.label} →</button>)}
          </nav>}
        </div>
        <button className="primary" onClick={game.dismissAway}>Back to it</button>
      </div>
      {watch && (
        <Watch title={`${watch.bot} vs ${game.shade.name}`} slots={watch.slots} map={watch.map} seed={watch.seed} again={false} onClose={() => setWatch(null)}
          verdict={() => watch.won ? `You drove off ${watch.bot}: +${fmt(watch.gold)} obols, +${watch.infamy} Infamy.`
            : watch.draw ? `A standstill with ${watch.bot}.` : `${watch.bot} beat you and took ${fmt(-watch.gold)} obols.`} />
      )}
    </div>
  );
}
