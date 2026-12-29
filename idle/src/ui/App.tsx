import { useEffect, useState } from 'react';
import entries from 'virtual:changelog';
import { news } from '../rules/seen.ts';
import { load } from '../state/store.ts';
import { Practice } from './catacombs/index.tsx';
import { Encyclopedia } from './Encyclopedia.tsx';
import { Grind, type Tab } from './Grind.tsx';
import { guideArt } from './GuideArt.ts';
import { MomentsPreview } from './Moments.tsx';
import temple from './art/stages/temple.webp';
import pack from './art/guide/menu-pack.webp';
import ranks from './art/guide/menu-ranks.webp';
import tutorial from './art/guide/menu-tutorial.webp';
import { useInstall, useUpdateReady } from './pwa.ts';
import { workshopStationFor } from './workshopRoutes.ts';
import { techniqueBranch } from './Techniques.tsx';

// The app holds the menu, the offline grind at #grind (or #grind/<tab>), the Encyclopedia and the
// Catacombs practice mode at #catacombs. The Fight Sim is its own page (public/fight.html): free 1v1
// and 2v2 bouts on the same arena engine. `?moments` shows the level banner and find cards with sample data.
export function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const onHash = () => setRoute(location.hash);
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const update = useUpdateReady();
  const [, start, page, section, workshopItem] = route.split('/');
  const station = start === 'hearth' ? 'fishing' : start === 'workshop' ? workshopStationFor(page) : undefined;
  const branch = start === 'shade' && page === 'techniques' ? techniqueBranch(section) : undefined;
  const tab = start === 'hearth' ? 'workshop' : start as Tab | 'tutorial' | undefined;
  const encodedKey = start === 'workshop' && station && section === 'item' ? workshopItem
    : (start === 'pack' || start === 'sutler') && page === 'item' ? section : undefined;
  let itemKey: string | undefined;
  if (encodedKey) {
    try { itemKey = decodeURIComponent(encodedKey); } catch { itemKey = encodedKey; }
  }
  return (
    <>
      {new URLSearchParams(location.search).has('moments') ? <MomentsPreview /> : route.startsWith('#grind') ? <Grind start={tab} itemKey={itemKey} station={station} branch={branch} /> : route.split('/')[0] === '#encyclopedia' ? <Encyclopedia key={route} /> : route === '#catacombs' ? <Practice /> : <Menu />}
      {update && (
        <div className="update" role="status">
          <span>A new version is ready.</span>
          <button className="primary" onClick={() => location.reload()}>Reload</button>
        </div>
      )}
    </>
  );
}

function Install() {
  const { kind, install } = useInstall();
  if (kind === 'prompt') {
    return (
      <div className="install">
        <p>Install Ash &amp; Obol to play full screen and offline.</p>
        <button className="primary" onClick={install}><img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="24" height="24" />Install</button>
      </div>
    );
  }
  if (kind === 'ios') {
    return (
      <div className="install">
        <p>Install on your iPhone: tap <b>Share</b> <ShareGlyph /> in Safari, then <b>Add to Home Screen</b>. It opens full screen and works offline.</p>
      </div>
    );
  }
  return null;
}

const ShareGlyph = () => (
  <svg className="share" width="15" height="18" viewBox="0 0 15 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-label="the Share button">
    <path d="M7.5 1.5v10M4 5l3.5-3.5L11 5M4.5 8H2v8.5h11V8h-2.5" />
  </svg>
);

const modes = [
  { href: '#grind', art: guideArt.lanternfall, title: 'Enter Lanternfall',
    text: 'Raise your shade, take quests and hunt while away.' },
  { href: '#grind/pit', art: guideArt.pit, title: 'The Cinder Pit',
    text: 'Stake obols on the next duel at the Molten Forge.' },
  { href: './fight.html', art: guideArt.duel, title: 'Fight Sim',
    text: 'Choose fighters, gear and terrain for an arena bout.' },
  { href: '#catacombs', art: guideArt.catacombs, title: 'Catacombs',
    text: 'Pick a champion and see how deep they get.' }
];

const shortcuts: { tab: Tab; label: string; art: string }[] = [
  { tab: 'hunt', art: temple, label: 'Hunt' },
  { tab: 'shade', art: guideArt.shade, label: 'Shade' },
  { tab: 'pack', art: pack, label: 'Pack' },
  { tab: 'workshop', art: guideArt.workshop, label: 'Workshop' },
  { tab: 'sutler', art: guideArt.sutler, label: 'Sutler' },
  { tab: 'board', art: ranks, label: 'Ranks' }
];

// Collapsed until asked for, so it never pushes the ways to play off the start screen.
function Changelog() {
  return (
    <details className="changelog">
      <summary>Changelog <span>Latest {entries[0]?.time.slice(0, 10)}</span></summary>
      <ol>
        {entries.map(e => (
          <li key={e.time + e.title}>
            <time dateTime={e.time.replace(' ', 'T').replace(' ', '')}>{e.time}</time>
            <h2>{e.title}</h2>
            {e.paragraphs.map(p => <p key={p}>{marked(p)}</p>)}
          </li>
        ))}
      </ol>
    </details>
  );
}

// The changelog's only Markdown: **bold** and `code`.
const marked = (text: string) => text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
  part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part);

// What the "!" marks in the game menu would show, so the start screen says why to come back.
const waitingText: Partial<Record<Tab, string>> = {
  hunt: 'a story chapter to claim', quests: 'a quest to turn in', pack: 'news in your Pack', workshop: 'a gathering job paused', gloam: 'the Gloam is open', catacombs: 'your Energy is full'
};

function Menu() {
  const [shade] = useState(load);
  const marks: Partial<Record<Tab, string>> = {};
  const waiting: string[] = [];
  if (shade) {
    const found: Partial<Record<Tab, boolean>> = news(shade, Date.now());
    for (const tab of Object.keys(waitingText) as Tab[]) if (found[tab]) { marks[tab] = '!'; waiting.push(waitingText[tab]!); }
    if (shade.unspent > 0) { marks.shade = String(shade.unspent); waiting.push(`${shade.unspent} stat point${shade.unspent > 1 ? 's' : ''} to spend`); }
  }
  return (
    <main className="menu">
      <div className="menu-bg" aria-hidden="true" />
      <header>
        <h1>Ash <em>&amp;</em> Obol</h1>
        <p>You died on the sand. Hell rings the bell for another bout.</p>
      </header>
      <nav className="modes" aria-label="Play">
        {modes.map(m => (
          <a key={m.href} className="mode" href={m.href}>
            <img className="mode-art" src={m.art} alt="" />
            <strong>{m.title}</strong>
            <span className="mode-text">{m.text}
              {m.href === '#grind' && waiting.length > 0 && <b className="waiting">Waiting: {waiting.join(', ')}.</b>}
            </span>
            <span className="mode-go" aria-hidden="true">→</span>
          </a>
        ))}
      </nav>
      <nav className="shortcuts" aria-label="Go straight to">
        {shortcuts.map(s => (
          <a key={s.tab} href={`#grind/${s.tab}`}>
            <img src={s.art} alt="" />
            <span>{s.label}{marks[s.tab] && <em className="badge">{marks[s.tab]}</em>}</span>
          </a>
        ))}
      </nav>
      <nav className="guide-links" aria-label="Learn the game">
        <a href="#encyclopedia"><img src={guideArt.ledger} alt="" /><span>Encyclopedia</span></a>
        <a href="#grind/tutorial"><img src={tutorial} alt="" /><span>Optional tutorial</span></a>
      </nav>
      <Install />
      <Changelog />
      <footer>Everything runs on this device and works offline.</footer>
    </main>
  );
}
