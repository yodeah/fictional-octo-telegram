// Levels and rare finds, one at a time over whatever screen is open: a banner under the app bar for a
// level or the first weapon, a card for a find. Both wait while something is open that they would cover.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { describe, itemName, slotOf } from '../rules/gear.ts';
import { pointsLine, type Moment } from '../rules/moments.ts';
import { equip, newShade, type Shade } from '../rules/shade.ts';
import { rarityNames, rarityOf, uniqueOf } from '../rules/uniques.ts';
import { ItemArt } from './ItemView.tsx';
import { useBackCloses } from './useBackCloses.ts';

const BANNER_MS = 3000;
/** A watched bout or any other overlay, a Catacombs run, the tour's bar and the open menu. */
const BLOCKERS = 'dialog[open]:not(.find-card), .modal, .delve-run, .tutor-bar, .drawer.open';

interface Props {
  waiting: Moment[];
  take: (moment: Moment) => void;
  shade: Shade;
  onShade: () => void;
  onItem: (key: string) => void;
  onEquip: (key: string) => void;
}

export function Moments({ waiting, take, shade, onShade, onItem, onEquip }: Props) {
  const [current, setCurrent] = useState<Moment | null>(null);
  const [blocked, setBlocked] = useState(true);
  // Looked at after every render: the game redraws four times a second.
  useEffect(() => { setBlocked(document.hidden || !!document.querySelector(BLOCKERS)); });
  useEffect(() => {
    if (current || blocked || !waiting.length) return;
    // Issue 8: the sound for a level or a find starts here, once per moment.
    setCurrent(waiting[0]!);
    take(waiting[0]!);
  }, [current, blocked, waiting, take]);
  useEffect(() => {
    if (!current || current.kind === 'find' || blocked) return;
    const id = setTimeout(() => setCurrent(null), BANNER_MS);
    return () => clearTimeout(id);
  }, [current, blocked]);
  const shown = blocked ? null : current;
  const close = () => setCurrent(null);

  return <>
    <div className="moment-slot" role="status">
      {shown?.kind === 'level' && <button key={shown.to} type="button" className="moment-banner" onClick={() => { close(); onShade(); }}>
        <strong>Level {shown.to}</strong>
        <span>{pointsLine(shown)}</span>
        {shown.opened.map(line => <span key={line} className="moment-new">{line}</span>)}
      </button>}
      {shown?.kind === 'weapon' && <button type="button" className="moment-banner weapon" onClick={() => { close(); onItem(shown.key); }}>
        <ItemArt itemKey={shown.key} />
        <span><b>Your first weapon</b>{itemName(shown.key)}</span>
      </button>}
    </div>
    {shown?.kind === 'find' && <FindCard key={shown.key} itemKey={shown.key} more={shown.more} shade={shade} close={close}
      onEquip={() => { close(); onEquip(shown.key); }} />}
  </>;
}

function FindCard({ itemKey, more, shade, close, onEquip }: {
  itemKey: string; more: number; shade: Shade; close: () => void; onEquip: () => void;
}) {
  useBackCloses(true, close);
  const dialog = useRef<HTMLDialogElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    // A card arrives unasked, so a stray Enter closes it rather than changing the loadout.
    closer.current!.focus({ preventScroll: true });
    return () => panel.close();
  }, []);
  const rarity = rarityOf(itemKey)!, unique = uniqueOf(itemKey);
  const worn = Object.values(shade.equip).includes(itemKey);
  const canTry = !worn && !!slotOf(itemKey) && (shade.pack[itemKey] ?? 0) > 0;
  // Tried on a copy, to say why it can't be worn.
  const refused = canTry ? equip({ ...shade, equip: { ...shade.equip }, pack: { ...shade.pack } }, itemKey) : null;
  return (
    <dialog ref={dialog} className={`card find-card rarity-${rarity}`} aria-labelledby="find-name"
      onCancel={e => { e.preventDefault(); close(); }}>
      <p className={`item-rarity rarity-${rarity}`}>{rarityNames[rarity]}{unique ? ' unique' : ''} found</p>
      <div className="find-art"><ItemArt itemKey={itemKey} large /></div>
      <h2 id="find-name">{itemName(itemKey)}</h2>
      {unique ? <p className="item-lore">“{unique.lore}”</p> : <p className="muted">{describe(itemKey)}</p>}
      {worn && <p className="gold">Equipped</p>}
      {refused && <p className="muted">{refused}</p>}
      {more > 0 && <p className="gold">+{more} more in your Pack</p>}
      <div className="find-actions">
        {canTry && !refused && <button type="button" className="primary" onClick={onEquip}>Equip</button>}
        <button ref={closer} type="button" onClick={close}>Close</button>
      </div>
    </dialog>
  );
}

const samples: Moment[] = [
  { kind: 'level', from: 11, to: 12, points: 1, spent: {}, opened: ['New technique: Heavy Hand'] },
  { kind: 'find', key: 'bonesaw@1', more: 0 },
  { kind: 'find', key: 'eagle@2', more: 0 },
  { kind: 'find', key: 'harvest@7', more: 0 }
];

/** A shade that can wear every sample. It is never saved. */
function sampleShade(): Shade {
  const shade = newShade('Sample', 'blade', 0, 1);
  shade.stats = { a: 99, s: 99, d: 99, r: 99, m: 99 };
  for (const m of samples) if (m.kind === 'find') shade.pack[m.key] = 1;
  return shade;
}

/** `?moments` in the address: a sample of each, without reading or writing the save. */
export function MomentsPreview() {
  const [round, setRound] = useState(0);
  return (
    <main className="grind">
      <div className="appbar"><h2 className="appbar-title">Moments preview</h2></div>
      <div className="card">
        <p>A level banner, then a rare, an epic and a legendary find. Your save is not touched.</p>
        <div className="row">
          <button type="button" onClick={() => setRound(n => n + 1)}>Show them again</button>
          <a href={location.pathname}>Back to the game</a>
        </div>
      </div>
      <Sample key={round} />
    </main>
  );
}

function Sample() {
  const [waiting, setWaiting] = useState(samples);
  const [shade] = useState(sampleShade);
  const [, redraw] = useState(0);
  // The game redraws all the time and Moments looks around when it does; a sample page has to say so.
  useEffect(() => {
    const id = setInterval(() => redraw(n => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const take = useRef((taken: Moment) => setWaiting(list => list.filter(m => m !== taken))).current;
  return <Moments waiting={waiting} take={take} shade={shade} onShade={() => {}} onItem={() => {}}
    onEquip={key => { equip(shade, key); }} />;
}
