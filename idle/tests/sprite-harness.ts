// Bakes sprites in a page of its own on the canvas of render-harness.ts, which writes down every call,
// so two versions of the painting can be compared call by call.
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { fakeCanvas, Trace } from './render-harness.ts';

/** The sprite painter's files, in load order (see adapters/arena.ts). */
export const SPRITES = ['kit', 'effects', 'shots', 'poses', 'limbs', 'gear', 'weapons', 'rig', 'shields', 'heads', 'hats', 'armor', 'body'].map(part => `sprites-${part}`).concat('sprites');

export interface SpritePage { trace: Trace; data: any; sprites: any; canvases: number; painter: any }

export function spritePage(): SpritePage {
  const trace = new Trace();
  const page = { trace, canvases: 0 } as SpritePage;
  let clock = 0;
  const scope = createContext({
    performance: { now: () => clock += .5 },
    document: { createElement: () => { page.canvases++; return fakeCanvas(trace); } }
  });
  for (const name of ['data', ...SPRITES, 'monsters']) {
    // Named by its file, so coverage sees which lines ran.
    const file = new URL(`../public/engine/${name}.js`, import.meta.url);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  }
  page.data = (scope as any).HadesData;
  page.sprites = (scope as any).HadesSprites;
  page.painter = (scope as any).HadesPaint;
  return page;
}

/** One frame from the cache or freshly painted, with its place and size written into the trace. */
export function frame(page: SpritePage, spec: object, facing: number, anim: string, shape: string | number | null, progress: number) {
  const sprite = page.sprites.get(spec, facing, anim, shape, progress);
  page.trace.add(`frame(${JSON.stringify([sprite.image.traceId, sprite.image.width, sprite.image.height, sprite.x, sprite.y, sprite.w, sprite.h, sprite.head])})`);
  return sprite;
}
