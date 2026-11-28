import { useEffect, useState, type PointerEvent } from 'react';
import { Grind, type Tab } from './Grind.tsx';
import { Icon, type IconName } from './icons.tsx';
import { useInstall, useUpdateReady } from './pwa.ts';

// Two screens share the app: the menu, and the offline grind at #grind (or #grind/<tab>). The Fight
// Sim is its own page (fight.html), the Underworld Duel with 1v1 and 2v2 bouts.
export function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const onHash = () => setRoute(location.hash);
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const update = useUpdateReady();
  return (
    <>
      {route.startsWith('#grind') ? <Grind start={route.split('/')[1] as Tab | undefined} /> : <Menu />}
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
        <button className="primary" onClick={install}>Install</button>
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

// A card leans toward the mouse and catches the light; on a touch screen it just presses in.
function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const el = event.currentTarget, box = el.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
  el.style.setProperty('--rx', `${(.5 - y) * 6}deg`);
  el.style.setProperty('--ry', `${(x - .5) * 8}deg`);
  el.style.setProperty('--mx', `${x * 100}%`);
  el.style.setProperty('--my', `${y * 100}%`);
}
function untilt(event: PointerEvent<HTMLElement>) {
  for (const v of ['--rx', '--ry']) event.currentTarget.style.removeProperty(v);
}

const modes: { href: string; icon: IconName; art: string; title: string; tag?: string; text: string }[] = [
  { href: '#grind', icon: 'lantern', art: 'farm', title: 'Ash & Obol', tag: 'offline',
    text: 'Raise a shade that farms 24/7, even while the app is closed. Level up, shop at the Sutler and climb past 240 rival shades.' },
  { href: '#grind/pit', icon: 'pit', art: 'pit', title: 'The Cinder Pit',
    text: 'Stake obols on two of the damned, drawn fresh for every bout, and watch them fight it out on the Molten Forge.' },
  { href: './fight.html', icon: 'arena', art: 'fight', title: 'Fight Sim',
    text: 'Watch 1v1 or 2v2 bouts in the Underworld Duel arena. Pick gear, map and speed.' }
];

const shortcuts: { tab: Tab; icon: IconName; label: string }[] = [
  { tab: 'hunt', icon: 'hunt', label: 'Hunt' }, { tab: 'shade', icon: 'shade', label: 'Shade' },
  { tab: 'pack', icon: 'pack', label: 'Pack' }, { tab: 'sutler', icon: 'sutler', label: 'Sutler' },
  { tab: 'board', icon: 'board', label: 'Ranks' }
];

// Embers rising off the river: fixed spots so the picture is the same on every visit.
const embers = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`, delay: `${-(i * 1.7) % 9}s`, duration: `${7 + (i * 5) % 6}s`, size: `${2 + (i % 3)}px`
}));

function Menu() {
  return (
    <main className="menu">
      <div className="menu-bg" aria-hidden="true">
        {embers.map((e, i) => <i key={i} style={{ left: e.left, animationDelay: e.delay, animationDuration: e.duration, width: e.size, height: e.size }} />)}
      </div>
      <header>
        <span className="crest"><Icon name="coin" size={30} /></span>
        <h1>Ash &amp; Obol</h1>
        <p>Dead gladiators fight for coin on the black river.</p>
      </header>
      <nav className="modes">
        {modes.map(m => (
          <a key={m.href} className={`mode ${m.art}`} href={m.href} onPointerMove={tilt} onPointerLeave={untilt}>
            <span className="mode-art" />
            <span className="mode-icon"><Icon name={m.icon} size={26} /></span>
            <strong>{m.title}{m.tag && <em> {m.tag}</em>}</strong>
            <span className="mode-text">{m.text}</span>
            <span className="mode-go" aria-hidden="true">→</span>
          </a>
        ))}
      </nav>
      <nav className="shortcuts" aria-label="Go straight to">
        {shortcuts.map(s => (
          <a key={s.tab} href={`#grind/${s.tab}`}><Icon name={s.icon} /><span>{s.label}</span></a>
        ))}
      </nav>
      <Install />
      <footer>Everything runs on this device and works offline.</footer>
    </main>
  );
}
