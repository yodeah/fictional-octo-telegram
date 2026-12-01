// A glimpse of the living world: the nearest thing to redemption the descent offers.
import { useEffect, useLayoutEffect, useRef } from 'react';
import livingArena from './art/crossing/living-arena.jpg';

export function GlimpseScene({ name }: { name: string }) {
  return <div className="glimpse-scene">
    <img src={livingArena} alt="From the sunlit arena sand, a spectator stands out in the stone terraces." width="1440" height="810" />
    <p>The keeper rings your bell from the far bank, and the black water turns gold.</p>
    <p>For one breath it is noon above the arena. Warm sand under your knees. The crowd on its feet. Someone in the third row is calling, over and over, <b>“{name}!”</b></p>
    <p>You remember now. You were looking for that face when the blade came down.</p>
    <p>Then the horn sounds below, and the river is black again.</p>
  </div>;
}

export function Glimpse({ name, onClose }: { name: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('.card')!.scrollTop = 0;
    return () => el.close();
  }, []);
  useEffect(() => {
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, []);
  return <dialog ref={dialog} className="modal glimpse" aria-labelledby="glimpse-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="card">
      <h2 id="glimpse-title">The first glimpse</h2>
      <GlimpseScene name={name} />
      <button className="primary" onClick={onClose}>Return to the sand</button>
    </div>
  </dialog>;
}
