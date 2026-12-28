// Bouts of the showcase in 3D without a page: the shipped models and the real rules, drawn on a chip that only writes down what it is to draw.
import { browser } from './showcase-harness.ts';

export interface Drawn { matrices: Float32Array; angle: number; paths: unknown[]; x: number; y: number }
export interface Bears { give?: number; age: number; low: number; high: number; on?: number[]; hands?: number }
export interface Shown { name: string; at: number; part?: string; bears?: Bears }
export const FRAME = 1 / 60, K = .64;
export const { scope } = browser({ drawn: false });
const { HadesShowcaseBout: Bout, HadesShowcaseLineup: Lineup, HadesLiveModel: Model } = scope;
let clock = 0;
scope.performance.now = () => clock * 1000;

/** A fighter as the page has him in 3D, on a chip that only writes down what it is to draw. */
export async function sculpted(fighter: string) {
  const model = await Model.load(fighter), drawn: Drawn = { matrices: new Float32Array(model.size), angle: 0, paths: [], x: 0, y: 0 };
  const paint = { canvas: { height: 900 }, draw(_: object, matrices: Float32Array, { angle, paths }: Drawn) { drawn.matrices.set(matrices); Object.assign(drawn, { angle, paths }); return { x: 0, y: 0, w: 1, h: 1, wide: 64, high: 64 }; } };
  const live = scope.HadesLiveCast.sculpt(model, paint, { blue: false, density: () => 60, shadows: () => false, finer: () => 1 });
  const { clips } = model, shown: Shown[] = [];
  const picture = (view: number, name: string, frame: number, at: number, how: object) => { shown.push({ name, at, ...how }); return live.picture(view, name, frame, at, how); };
  return { shown, turns: true, model, drawn, markAt: live.markAt, blows: live.blows, marks: live.marks, has: (name: string) => name in clips, loaded: (name: string) => name in clips, viewOf: () => 0, frameOf: () => 0, expect() {}, picture };
}

/** A bout in 3D without a page: it holds the picture as the page does and draws every frame. */
export async function bout(sides: string, seed: number) {
  const line = Lineup.lineOf(Lineup.sidesOf(sides)), cast = await Promise.all(line.map(({ fighter }: { fighter: string }) => sculpted(fighter)));
  const { duel, stage, step, wits } = Bout.start(line, cast, seed);
  const men = duel.fighters;
  let hold = 0;
  function draw() {
    clock += FRAME;
    const home = men.map(({ x, y }: Drawn) => [x, y]);
    for (const f of men) { const [x, y] = stage.shift(f.index); f.x += x; f.y += y; }
    for (const f of men) {
      const image = stage.picture(f, f.facing, f.gait > .5 ? 'run' : 'idle', '', 0), { drawn } = cast[f.index];
      Object.assign(drawn, { x: f.x + image.x, y: f.y + (image.y + image.air) / K });
    }
    for (const [i, f] of men.entries()) [f.x, f.y] = home[i];
  }
  return {
    duel, stage, wits, men, cast, line, step, draw,
    /** One picture on. `told` hears what happened in it. */
    frame(told: (e: any, parted: any) => void = () => {}) {
      if (hold > 1e-6) hold -= FRAME;
      else step((e: any, blow: any, thrown: boolean, parted: any) => { hold = Math.max(hold, thrown ? blow?.impact.freeze ?? .02 : 0, parted?.hold ?? 0); told(e, parted); });
      draw();
    }
  };
}
