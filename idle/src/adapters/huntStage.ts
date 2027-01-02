// The hunt's 3D picture: a page of its own (public/hunt-3d.html) in a frame, as the showcase's fighters bring weapons and rules that the game's own
// bouts must never see. Plain scripts have no types, so what they exported is checked here.

import type { HuntArena, HuntFigures } from '../rules/figures.ts';
import type { HuntTrial, Lives } from '../rules/huntBout.ts';

export interface SolidBout extends HuntTrial { readonly winner: number | null }
/** Two figures, ready to fight. */
export interface SolidHunt {
  /** The same seed is the same bout, whatever life each has. */
  bout: (seed: number, life: Lives) => SolidBout;
  /** Starts a clean picture of that bout. */
  show: (bout: SolidBout) => void;
  draw: (dt: number) => void;
  /** Whether this device is too slow for it, however much is left out. */
  readonly slow: boolean;
  leave: () => void;
}
export interface HuntStage {
  /** In the lava arena, unless another is named. A hunt that nobody waits for any more only has to be left. */
  open: (figures: HuntFigures, arena?: HuntArena) => Promise<SolidHunt>;
}

/** Puts the page into `host` and answers once its scripts have run. */
export function huntStage(host: HTMLElement): Promise<HuntStage> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.title = 'The hunt in 3D';
    frame.tabIndex = -1;
    frame.src = './hunt-3d.html';
    frame.onload = () => {
      const stage = Object(frame.contentDocument && Reflect.get(frame.contentWindow!, 'HadesHunt3D')) as HuntStage;
      if (typeof stage.open === 'function') resolve(stage);
      else reject(new Error('The 3D hunt did not load'));
    };
    host.append(frame);
  });
}
