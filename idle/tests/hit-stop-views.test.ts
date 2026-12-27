// The two views that hold the picture on a heavy blow, run frame by frame without a browser, with
// React's hooks and the page stood in for.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import type { Duel, loadHades, Renderer, SimEvent, SimFighterState } from '../src/adapters/arena.ts';
import type { BoutEnd } from '../src/fight/FightView.tsx';
import { enemyFighter, lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { shadeHunt } from '../src/rules/farm.ts';
import { boutTime, planBout } from '../src/rules/huntBout.ts';
import { hash } from '../src/rules/rng.ts';
import { compileScreen } from './screen-compile.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react' && context.parentURL?.endsWith('.tsx')) return { url: 'stand-in:react', shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'stand-in:react') {
      const source = `export const useRef = current => ({ current });
        export const useEffect = run => { globalThis.effects.push(run); };
        export const memo = component => component;`;
      return { format: 'module', shortCircuit: true, source };
    }
    if (!url.endsWith('.tsx')) return nextLoad(url, context);
    return { format: 'module', shortCircuit: true, source: compileScreen(url) };
  }
});

type Sim = Awaited<ReturnType<typeof loadHades>>['Sim'];
const engine: Sim = createRequire(import.meta.url)('../public/engine/sim.js');
const FRAME = 1 / 60;

// The page: a clock in milliseconds, the queued animation frames and what the arena was asked to draw.
let now = 0, reduced = false;
let queued: ((time: number) => void)[] = [];
let drawn: { dt: number; time: number; events: SimEvent[] }[] = [];
let told: SimEvent[] = [];
const effects: (() => (() => void) | void)[] = [];
const scripts = new WeakMap<Duel, () => void>();

const element = () => ({
  parentElement: null as object | null, style: { opacity: '' }, className: '', src: '',
  onload: null as (() => void) | null, onerror: null as (() => void) | null,
  setAttribute() {},
  append(child: { parentElement: object | null }) { child.parentElement = this; },
  remove() { this.parentElement = null; }
});
const render = {
  init() {}, reset() {},
  draw(duel: Duel, dt: number) { drawn.push({ dt, time: duel.time, events: told }); told = []; },
  onEvent(e: SimEvent) { told.push(e); },
  places: () => ({ doors: [], stair: { x: 0, y: 0 } }),
  screen: (x: number, y: number) => ({ x, y }),
  route: () => []
} satisfies Renderer;
const sim = {
  createBattle: engine.createBattle,
  step(duel: Duel, dt: number) {
    const script = scripts.get(duel);
    if (!script) return engine.step(duel, dt);
    duel.time += dt;
    script();
  }
} satisfies Sim;

Object.assign(globalThis, {
  effects,
  window: { HadesSim: sim, HadesRender: render, HadesSprites: { get() {}, warm() {} } },
  document: {
    hidden: false, createElement: element, addEventListener() {}, removeEventListener() {},
    head: { append: (script: ReturnType<typeof element>) => queueMicrotask(() => script.onload?.()) }
  },
  matchMedia: () => ({ matches: reduced }),
  requestAnimationFrame: (run: (time: number) => void) => queued.push(run),
  cancelAnimationFrame() {}
});

const views = async () => ({
  ...await import('../src/fight/arena.ts'), ...await import('../src/fight/FightView.tsx'),
  ...await import('../src/fight/HuntFight.tsx')
});
const nextFrame = () => {
  now += 1000 * FRAME;
  const run = queued;
  queued = [];
  for (const frame of run) frame(now);
};
/** Runs the effects a view asked for, waits for the engine and returns the cleanup. */
async function mount() {
  const cleanups = effects.splice(0).map(run => run());
  await (await views()).loadHades();
  await new Promise(resolve => setImmediate(resolve));
  return () => cleanups.forEach(cleanup => cleanup?.());
}
function reset(t: TestContext, calm = false) {
  now = 0; reduced = calm; queued = []; drawn = []; told = [];
  t.mock.method(Date, 'now', () => now);
}

/** The live hunt over `kills` cycles, with the save ticking four times a second as in the game.
 * `away` is a span of frames in which a hidden tab draws nothing. */
async function hunt(t: TestContext, { calm = false, kills = 1, away = [0, 0] } = {}) {
  reset(t, calm);
  const { HuntFight } = await views();
  const shade = sampleShade('Shade', 45, 'blade'), enemy = enemyById('duelist')!;
  const { ttk, cycle } = shadeHunt(shade, enemy);
  Object.assign(shade, { carry: 0, lastSeen: 0, kills: 0 });
  const view = HuntFight({ shade, enemy, ttk, cycle });
  const host = element();
  view.props.ref.current = host;
  const unmount = await mount();
  const frames: { at: number; kill: number; dt: number; time: number; events: SimEvent[] }[] = [];
  for (let i = 1; shade.kills < kills; i++) {
    const hidden = i > away[0]! && i <= away[1]!;
    if (hidden) { now += 1000 * FRAME; continue; }
    drawn = [];
    nextFrame();
    const at = shade.carry + (now - shade.lastSeen) / 1000;
    for (const frame of drawn) frames.push({ at, kill: shade.kills, ...frame });
    if (i % 15 === 0 || away[1] === i - 1) {
      shade.carry += (now - shade.lastSeen) / 1000;
      shade.lastSeen = now;
      if (shade.carry >= cycle) { shade.carry -= cycle; shade.kills++; }
    }
  }
  unmount();
  assert.equal(host.style.opacity === '1', calm, 'the picture fades between bouts, unless motion is reduced');
  // The bout the hunt shows before its first kill.
  const seed = hash(`${shade.seed}:hunt:${enemy.id}:0`) >>> 0;
  const { kill } = planBout(engine, lineup(shadeFighter(shade), enemyFighter(enemy)), seed, enemy.zone);
  return { frames, ttk, kill };
}

const falls = (frames: Awaited<ReturnType<typeof hunt>>['frames']) => frames.filter(f => f.events.some(e => e.type === 'death'));

test('GIVEN the hunt has the arena WHEN a watched bout opens over it and closes THEN the canvas goes there and back', async t => {
  const { claimArena, showArena } = await views();
  const [below, above] = [element(), element()];
  const clean = t.mock.method(render, 'reset');
  const canvas = t.mock.method(document, 'createElement');
  const show = (host: ReturnType<typeof element>) => showArena(host as unknown as HTMLElement, render);
  const hunting = claimArena();
  show(below);
  const watching = claimArena();
  assert.deepEqual([hunting.owns(), watching.owns()], [false, true]);
  show(above);
  show(above);
  watching.release(above as unknown as HTMLElement);
  assert.equal(hunting.owns(), true);
  show(below);
  hunting.release(below as unknown as HTMLElement);
  assert.equal(clean.mock.callCount(), 3);
  assert.ok(canvas.mock.callCount() <= 1, 'the page keeps one canvas');
});

test('GIVEN a live hunt WHEN heavy or critical blows land over two kills THEN the picture holds and each fall is still on time', async t => {
  const calm = await hunt(t, { calm: true, kills: 2 });
  const felt = await hunt(t, { kills: 2 });
  assert.equal(felt.frames.length, calm.frames.length);
  let trailing = 0;
  felt.frames.forEach((frame, i) => {
    const plain = calm.frames[i]!;
    assert.ok(frame.time <= plain.time + 1e-9, 'never ahead of the picture without stops');
    if (frame.time < plain.time - 3 * FRAME) trailing++;
  });
  assert.ok(trailing > 20, `only ${trailing} frames trailed`);
  const strong = felt.frames.flatMap((f, i) => f.at < felt.ttk - 1 && f.events.some(e => e.type === 'hit' && (e.heavy || e.critical)) ? [i] : []);
  const held = strong.filter(i => felt.frames.slice(i + 1, i + 4).every(f => f.dt === 0 && f.time === felt.frames[i]!.time));
  assert.ok(strong.length > 0 && held.length >= strong.length * .8, `${held.length} of ${strong.length} strong blows held the picture`);
  assert.equal(falls(felt.frames).length, 2);
  for (const fall of falls(felt.frames)) assert.ok(fall.at >= felt.ttk - 1e-6 && fall.at < felt.ttk + 2 * FRAME, `fell at ${fall.at}`);
});

test('GIVEN a player who asks for reduced motion WHEN the live hunt plays THEN no heavy blow holds the picture', async t => {
  const { frames, ttk, kill } = await hunt(t, { calm: true });
  // The picture is always on the last whole step the hunt's clock has reached, however the bout is paced.
  for (const frame of frames.filter(f => f.at < ttk - FRAME)) {
    const behind = boutTime(frame.at, ttk, kill) - frame.time;
    assert.ok(behind > -1e-6 && behind < FRAME + 1e-6, `held at ${frame.at}: ${behind} s behind`);
  }
  assert.ok(frames.some(f => f.at < ttk - 1 && f.events.some(e => e.type === 'hit' && (e.heavy || e.critical))), 'no strong blow to hold on');
});

test('GIVEN a live hunt in a hidden tab WHEN it comes back THEN it shows the present at once without a stop', async t => {
  const span = [200, 500];
  const calm = await hunt(t, { calm: true, away: span });
  const felt = await hunt(t, { away: span });
  const back = felt.frames.findIndex(f => f.at > 500 * FRAME);
  assert.ok(back > 0);
  assert.equal(felt.frames[back]!.time, calm.frames[back]!.time);
  assert.ok(felt.frames[back + 1]!.time > felt.frames[back]!.time);
});

const fighter = (team: number, kit: SimFighterState['kit'] = {}): SimFighterState =>
  ({ name: 'Shade', team, hp: 1, maxHP: 1, mana: 0, maxMana: 0, dead: false, dealt: 0, glances: 0, kit });

/** A watched bout whose events come at set steps; returns the frames drawn and when it ended. */
async function bout(t: TestContext, events: Record<number, SimEvent[]>, foe: SimFighterState, seconds = 4) {
  reset(t);
  const { useBout } = await views();
  const duel: Duel = { winner: null, time: 0, map: 'temple', events: [], fighters: [fighter(0), foe] };
  let steps = 0, frame = 0, ended: { frame: number; end: BoutEnd } | undefined;
  const decided: { frame: number; end: BoutEnd }[] = [];
  scripts.set(duel, () => {
    const due = events[++steps] ?? [];
    if (due.some(e => e.type === 'death' && e.who === 1)) duel.winner = 0;
    duel.events.push(...due);
  });
  const host = { current: null };
  Object.assign(host, { current: element() });
  useBout(host, { create: () => duel, onDecided: end => { decided.push({ frame, end }); }, onEnd: end => { ended = { frame, end }; } }, []);
  const unmount = await mount();
  for (; frame < seconds / FRAME; frame++) nextFrame();
  unmount();
  return { frames: drawn, ended, decided };
}

/** How many frames stood still after the one that drew an event, and the frame that drew it. */
function after(frames: typeof drawn, match: (e: SimEvent) => boolean) {
  const at = frames.findIndex(f => f.events.some(match));
  assert.ok(at >= 0);
  let still = 0;
  while (frames[at + 1 + still]?.dt === 0) still++;
  return { at, still };
}
const lasts = (frames: number, seconds: number) => assert.ok(Math.abs(frames - seconds / FRAME) <= 1.2, `${frames} frames for ${seconds} s`);

test('GIVEN a watched bout WHEN blows, a block and a parry land THEN the picture holds as long as each earns', async t => {
  const { frames } = await bout(t, {
    10: [{ type: 'hit' }], 30: [{ type: 'hit', critical: true }], 50: [{ type: 'hit', heavy: true }],
    70: [{ type: 'block', perfect: true }], 90: [{ type: 'parry' }]
  }, fighter(1));
  lasts(after(frames, e => e.type === 'hit' && !e.heavy && !e.critical).still, .02);
  lasts(after(frames, e => !!e.critical).still, .055);
  lasts(after(frames, e => !!e.heavy).still, .08);
  lasts(after(frames, e => e.type === 'block').still, .07);
  lasts(after(frames, e => e.type === 'parry').still, .05);
});

test('GIVEN a watched bout WHEN the last foe or a boss falls THEN it holds, slows down and ends later for a boss', async t => {
  for (const [foe, slowFor, endsAfter] of [[fighter(1), 1.1, 1.6], [fighter(1, { casts: [] }), 2.2, 2.88]] as const) {
    const { frames, ended } = await bout(t, { 10: [{ type: 'death', who: 1 }] }, foe);
    const { at, still } = after(frames, e => e.type === 'death');
    lasts(still, .14);
    lasts(frames.filter(f => f.dt > 0 && f.dt < FRAME / 2).length, slowFor);
    assert.equal(ended?.end.winner, 0);
    lasts(ended!.frame - at, endsAfter);
  }
});

test('GIVEN a watched bout WHEN the last foe falls THEN the result is told once in that frame and the picture ends later', async t => {
  const { frames, ended, decided } = await bout(t, { 10: [{ type: 'death', who: 1 }] }, fighter(1));
  assert.deepEqual(decided.map(({ frame, end }) => [frame, end.winner]), [[after(frames, e => e.type === 'death').at, 0]]);
  assert.ok(ended!.frame > decided[0]!.frame + 1 / FRAME);
});

test('GIVEN the watched bout’s view WHEN its fight is played out THEN the result is told once, before the picture ends', async t => {
  reset(t);
  const { FightView } = await views();
  const slots = lineup(shadeFighter(sampleShade('Shade', 45, 'blade')), enemyFighter(enemyById('duelist')!));
  const told: string[] = [];
  const View = FightView as unknown as (props: object) => { props: { children: [{ props: { ref: { current: unknown } } }] } };
  const view = View({ slots, seed: 1, map: 'temple', onDecided: () => told.push('decided'), onEnd: () => told.push('ended') });
  view.props.children[0].props.ref.current = element();
  const unmount = await mount();
  for (let i = 0; i < 160 / FRAME && !told.includes('ended'); i++) nextFrame();
  unmount();
  assert.deepEqual(told, ['decided', 'ended']);
});

test('GIVEN a watched bout on top WHEN a new live hunt mounts under it THEN the watched bout keeps the arena', async () => {
  const { claimArena } = await views();
  const host = element() as unknown as HTMLElement;
  const watching = claimArena(), hunting = claimArena(true);
  assert.deepEqual([watching.owns(), hunting.owns()], [true, false]);
  watching.release(host);
  assert.equal(hunting.owns(), true);
  hunting.release(host);
});

test('GIVEN a watched pack WHEN a heavy blow lands and a creature falls THEN only the fall holds the picture', async t => {
  const { frames } = await bout(t, { 10: [{ type: 'hit', heavy: true }], 30: [{ type: 'death', who: 0 }] }, fighter(1, { monster: 'ash-hound' }), 1);
  assert.equal(after(frames, e => e.type === 'hit').still, 0);
  lasts(after(frames, e => e.type === 'death').still, .07);
});
