// The in-game menu: a hamburger in a sticky bar that slides a drawer in from the left. The drawer
// holds the Lanternfall screens with their "!" marks, then the tour, Encyclopedia, Fight Sim
// and the way back to the title menu.
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Icon, type IconName } from './icons.tsx';
import { fmt } from './format.ts';
import type { Tab } from './Grind.tsx';
import { useBackCloses } from './useBackCloses.ts';

export interface NavTab { id: Tab; label: string; icon: IconName; hint: string }

export function NavDrawer({ tabs, tab, marks, purse, name, onTab, onTour, flash }: {
  tabs: NavTab[]; tab: Tab; marks: Partial<Record<Tab, string>>; purse: number; name: string;
  onTab: (t: Tab) => void; onTour?: (() => void) | undefined;
  /** The tour's flashing tab: while the drawer is shut the hamburger flashes in its place. */
  flash?: Tab | undefined;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const current = tabs.find(t => t.id === tab) ?? tabs[0]!;
  const marked = tabs.filter(t => t.id !== tab && marks[t.id]).length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    document.documentElement.classList.add('drawer-open');
    (drawer.current?.querySelector<HTMLElement>('.drawer-tabs .on') ?? drawer.current?.querySelector<HTMLElement>('.drawer-tabs button'))?.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', onKey); document.documentElement.classList.remove('drawer-open'); };
  }, [open]);

  function close() { setOpen(false); toggle.current?.focus({ preventScroll: true }); }
  useBackCloses(open, close);
  // A link leaves from the screen, not from the drawer's history entry.
  function follow(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    location.replace(e.currentTarget.href);
  }
  function pick(next: Tab) { onTab(next); setOpen(false); window.scrollTo(0, 0); }

  return <>
    <div className="appbar">
      <button ref={toggle} className="burger" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="game-drawer"
        aria-label={marked ? `Menu, ${marked} screen${marked > 1 ? 's' : ''} with news` : 'Menu'}
        data-tutor={!open && flash && flash !== tab ? `tab-${flash}` : undefined}>
        <Icon name="menu" size={24} />
        {marked > 0 && <em className="badge" aria-hidden="true">{marked}</em>}
      </button>
      <h2 className="appbar-title"><Icon name={current.icon} size={20} /><span>{current.label}</span></h2>
      <span className="gold appbar-purse"><Icon name="coin" size={16} />{fmt(purse)}</span>
    </div>
    <div className={`drawer-scrim${open ? ' open' : ''}`} onClick={close} aria-hidden="true" />
    <nav ref={drawer} id="game-drawer" className={`drawer${open ? ' open' : ''}`} aria-label="Game menu" inert={!open} aria-hidden={!open}>
      <div className="drawer-head">
        <div><small>Lanternfall</small><strong>{name}</strong></div>
        <button className="drawer-close" onClick={close} aria-label="Close menu">✕</button>
      </div>
      <div className="drawer-tabs">
        {tabs.map(t => {
          const mark = t.id !== tab ? marks[t.id] : undefined;
          return <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => pick(t.id)} data-tutor={open ? `tab-${t.id}` : undefined}
            aria-label={mark ? `${t.label}, ${mark === '!' ? 'something new' : `${mark} unspent stat points`}` : t.label}>
            <Icon name={t.icon} size={22} />
            <span className="drawer-label"><b>{t.label}</b><small>{t.hint}</small></span>
            {mark && <em className="badge" aria-hidden="true">{mark}</em>}
          </button>;
        })}
      </div>
      <div className="drawer-links">
        {onTour && <button onClick={() => { setOpen(false); onTour(); }}><Icon name="tutorial" size={20} /><span>Guided tour</span></button>}
        <a href="#encyclopedia" onClick={follow}><Icon name="lantern" size={20} /><span>Encyclopedia</span></a>
        <a href="./fight.html" onClick={follow}><Icon name="arena" size={20} /><span>Fight Sim</span></a>
        <a href="#" onClick={follow}><Icon name="gate" size={20} /><span>Title menu</span></a>
      </div>
    </nav>
  </>;
}
