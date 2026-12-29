// Glimpses of the living world: the nearest thing to redemption the descent offers. Each story
// chapter ends with one, a little closer than the last.
import { useEffect, useLayoutEffect, useRef } from 'react';
import livingArena from './art/crossing/living-arena.webp';
import { illustration } from './GuideArt.ts';
import { useBackCloses } from './useBackCloses.ts';

export type GlimpseId = 'crossing' | 'ember' | 'gate';

export const glimpseTitles: Record<GlimpseId, string> = {
  crossing: 'The first glimpse', ember: 'The second glimpse', gate: 'The third glimpse'
};

export function GlimpseScene({ name, id = 'crossing' }: { name: string; id?: GlimpseId }) {
  if (id === 'ember') return <div className="glimpse-scene">
    <img src={illustration('street')} alt="Two children run past a baker with a wooden sword between them at dusk." width="1440" height="810" />
    <p>The brazier catches, and the smoke finds a crack in the foundry roof. You follow it with your eyes, and then with the rest of you.</p>
    <p>It is dusk in the street behind the arena. A baker is pulling the last loaves. Two children run past with a wooden sword between them, arguing over who gets to be <b>{name}</b>.</p>
    <p>They still tell it. They still play it.</p>
    <p>The coals go black, and the hammers start again.</p>
  </div>;
  if (id === 'gate') return <div className="glimpse-scene">
    <img src={illustration('grave')} alt="A mourner leaves an obol on a hillside grave above the arena at dawn." width="1440" height="810" />
    <p>The gate swings open on a hillside at dawn. Grass, wet with dew. A row of grave markers above the arena town.</p>
    <p>Someone you know is kneeling at a plain stone. Older now. They trace the letters of <b>{name}</b> with a thumb, then lay a single obol on the stone. “For the ferry,” they say. “I should have paid it years ago.”</p>
    <p>You reach out. The coin is warm when your fingers close on it.</p>
    <p>Then the Gatekeeper’s chain rattles behind you, and the hill is gone. The coin is still in your hand.</p>
  </div>;
  return <div className="glimpse-scene">
    <img src={livingArena} alt="From the sunlit arena sand, a spectator stands out in the stone terraces." width="1440" height="810" />
    <p>The keeper rings your bell from the far bank, and the black water turns gold.</p>
    <p>For one breath it is noon above the arena. Warm sand under your knees. The crowd on its feet. Someone in the third row is calling, over and over, <b>“{name}!”</b></p>
    <p>You remember now. You were looking for that face when the blade came down.</p>
    <p>Then the horn sounds below, and the river is black again.</p>
  </div>;
}

export function Glimpse({ name, id = 'crossing', onClose }: { name: string; id?: GlimpseId; onClose: () => void }) {
  useBackCloses(true, onClose);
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
      <h2 id="glimpse-title">{glimpseTitles[id]}</h2>
      <GlimpseScene name={name} id={id} />
      <button className="primary" onClick={onClose}>Return to the sand</button>
    </div>
  </dialog>;
}
