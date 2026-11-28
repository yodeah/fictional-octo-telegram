import { useEffect, useState } from 'react';
import { Grind } from './Grind.tsx';
import { useInstall, useUpdateReady } from './pwa.ts';

// Two screens share the app: the menu, and the offline grind at #grind. The Fight Sim is its own
// page (fight.html), the Underworld Duel with 1v1 and 2v2 bouts.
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
      {route === '#grind' ? <Grind /> : <Menu />}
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

function Menu() {
  return (
    <main className="menu">
      <header>
        <h1>Ash &amp; Obol</h1>
        <p>Dead gladiators fight for coin on the black river.</p>
      </header>
      <nav className="modes">
        <a className="mode" href="./fight.html">
          <strong>Fight Sim</strong>
          <span>Watch 1v1 or 2v2 bouts in the Underworld Duel arena. Pick gear, map and speed.</span>
        </a>
        <a className="mode gold" href="#grind">
          <strong>Ash &amp; Obol <em>offline</em></strong>
          <span>Raise a shade that farms 24/7, even while the app is closed. Level up, shop at the Sutler and climb the highscores past 240 rival shades.</span>
        </a>
      </nav>
      <Install />
      <footer>Everything runs on this device and works offline.</footer>
    </main>
  );
}
