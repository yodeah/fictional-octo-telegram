// One recorded bout seen four ways: headless, watched in the arena, skipped part way and resumed after
// a reload. The watched and skipped runs go through the real frame loop, with React's hooks, the page and
// the renderer stood in for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSync, transformSync, Visitor } from 'rolldown/utils';
import type { loadHades, Renderer, SimEvent } from '../src/adapters/arena.ts';
import type { BoutEnd } from '../src/fight/FightView.tsx';
import { runToEnd, terminalOutcome, BOUT_LIMIT, type BoutRequest } from '../src/rules/arena/index.ts';
import { finishRoom, practiceChampion, type ChampionId, type Run } from '../src/rules/catacombs.ts';
import type { record } from './bouts.ts';

// Node strips the types itself but can't read JSX. Only the JSX is rewritten, line for line.
function withoutJsx(file: string) {
  let code = readFileSync(file, 'utf8');
  const elements: { start: number; end: number }[] = [];
  const outer = (node: { start: number; end: number }) => {
    if (!elements.some(e => node.start >= e.start && node.end <= e.end)) elements.push(node);
  };
  new Visitor({ JSXElement: outer, JSXFragment: outer }).visit(parseSync(file, code).program);
  for (const { start, end } of elements.reverse()) {
    const part = code.slice(start, end);
    const built = transformSync('part.tsx', `(${part});`, { sourceType: 'module', jsx: { runtime: 'automatic' } }).code;
    const call = built.replace(/^import .*$/gm, '').trim().replace(/;$/, '').replace(/\s*\n\s*/g, ' ');
    code = code.slice(0, start) + call + '\n'.repeat(part.split('\n').length - 1) + code.slice(end);
  }
  return code + "\nimport { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from 'react/jsx-runtime';\n";
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react' && context.parentURL?.endsWith('.tsx')) return { url: 'stand-in:react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'stand-in:react') return { format: 'module', shortCircuit: true, source: `
      export const useRef = current => { const ref = { current }; globalThis.refs.push(ref); return ref; };
      export const useEffect = run => { globalThis.effects.push(run); };
      export const memo = component => component;` };
    if (!url.endsWith('.tsx')) return next(url, context);
    return { format: 'module-typescript', shortCircuit: true, source: withoutJsx(fileURLToPath(url)) };
  }
});

type Sim = Awaited<ReturnType<typeof loadHades>>['Sim'];
const engine: Sim = createRequire(import.meta.url)('../public/engine/sim.js');

let queued: ((time: number) => void)[] = [], now = 0, heard: SimEvent[] = [], painted: unknown[] = [];
const refs: { current: unknown }[] = [];
const effects: (() => (() => void) | void)[] = [];
const element = () => ({
  parentElement: null as object | null, style: {}, className: '', onload: null as (() => void) | null,
  setAttribute() {}, append(child: { parentElement: object | null }) { child.parentElement = this; }, remove() {},
  width: 0, height: 0, getContext: () => context
});
const context = {
  drawImage: (...args: unknown[]) => { painted = args; }, clearRect() {},
  getImageData: (_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) })
};
const render = {
  init() {}, reset() {}, draw() {}, onEvent(e: SimEvent) { heard.push(e); },
  places: () => ({ doors: [], stair: { x: 0, y: 0 } }), screen: (x: number, y: number) => ({ x, y }), route: () => []
} satisfies Renderer;
const specs: unknown[] = [];
Object.assign(globalThis, {
  refs, effects,
  window: {
    HadesSim: engine, HadesRender: render,
    HadesSprites: { get: (spec: unknown) => { specs.push(spec); return { image: { width: 4, height: 2 } }; }, warm() {} }
  },
  document: {
    hidden: false, createElement: element, addEventListener() {}, removeEventListener() {},
    head: { append: (script: ReturnType<typeof element>) => queueMicrotask(() => script.onload?.()) }
  },
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: (run: (time: number) => void) => queued.push(run),
  cancelAnimationFrame() {}
});

const settled = async () => {
  await (await import('../src/fight/arena.ts')).loadHades();
  await new Promise(resolve => setImmediate(resolve));
};

/** Watches a bout frame by frame at uneven frame times; with `skipAt`, presses Skip on that frame. */
async function watch(create: (sim: Sim) => ReturnType<Sim['createBattle']>, speed: number, skipAt = Infinity) {
  const { useBout } = await import('../src/fight/FightView.tsx');
  queued = []; heard = []; now = 0; refs.length = 0; effects.length = 0;
  let end: BoutEnd | undefined, frames = 0, duel!: ReturnType<Sim['createBattle']>;
  const SKIP = 1000;
  useBout({ current: element() as unknown as HTMLDivElement }, {
    create: sim => duel = create(sim), speed, skip: SKIP, onEnd: result => { end = result; }
  }, []);
  const skip = refs.find(ref => ref.current === SKIP)!;
  const cleanups = effects.splice(0).map(run => run());
  await settled();
  while (!end && frames < 40_000) {
    if (++frames === skipAt) skip.current = SKIP + 1;
    now += [16, 33, 7, 50][frames % 4]!;
    const run = queued;
    queued = [];
    for (const frame of run) frame(now);
  }
  cleanups.forEach(cleanup => cleanup?.());
  assert.ok(end, 'the watched bout ended');
  return { end, heard: [...heard], duel, frames };
}

interface Fixture { request: BoutRequest; expected: ReturnType<typeof record>; champion?: ChampionId; level?: number; run?: Run }
const read = (name: string): Fixture => JSON.parse(readFileSync(new URL(`./fixtures/bouts/${name}.json`, import.meta.url), 'utf8'));
const creator = ({ slots, seed, map, waves, traps }: BoutRequest) => (sim: Sim) =>
  sim.createBattle(slots, seed, map, waves || traps ? { waves: waves ?? [], traps: traps ?? [] } : undefined);
const summary = ({ winner, time, fighters }: Pick<BoutEnd, 'winner' | 'time' | 'fighters'>) => ({
  winner, time, fighters: fighters.map(f => ({ name: f.name, team: f.team, hp: f.hp, maxHP: f.maxHP, dead: !!f.dead }))
});
/** Everything a finished watched bout shows, damage and glances included. */
const shown = (end: BoutEnd) => ({ ...summary(end), tally: end.fighters.map(f => [f.dealt, f.glances, f.mana]) });

for (const name of ['weapon-swap', 'pairs-boons', 'boss-reinforcements', 'trapped-room']) {
  test(`GIVEN the recorded ${name} bout WHEN it is run headless, watched and skipped THEN all three report the same first terminal step`, async () => {
    const { request, expected } = read(name);
    const events: SimEvent[] = [];
    const duel = creator(request)(engine);
    runToEnd(engine, duel, BOUT_LIMIT, e => events.push(e));
    const headless = terminalOutcome(duel)!;
    assert.deepEqual(summary(headless), summary({
      winner: expected.winner, time: expected.time, fighters: expected.fighters as unknown[] as BoutEnd['fighters']
    }));
    for (const speed of [.5, 2]) {
      const watched = await watch(creator(request), speed);
      assert.deepEqual(shown(watched.end), shown(headless));
      assert.deepEqual(watched.heard.slice(0, events.length), events);
      assert.ok(watched.duel.time > watched.end.time, 'the picture plays on past the result');
    }
    for (const skipAt of [1, 120]) {
      const skipped = await watch(creator(request), 1, skipAt);
      assert.deepEqual(shown(skipped.end), shown(headless));
      assert.deepEqual(skipped.heard.filter(e => e.type === 'death'), events.filter(e => e.type === 'death'));
    }
  });
}

for (const name of ['boss-reinforcements', 'trapped-room']) {
  test(`GIVEN the ${name} room left mid-fight WHEN it is reloaded and settled THEN it matches the watched bout`, async () => {
    const fixture = read(name);
    const champion = practiceChampion(fixture.champion!, fixture.level!);
    const watched = await watch(creator(fixture.request), 2);
    const run: Run = JSON.parse(JSON.stringify(fixture.run));
    const result = finishRoom(run, champion, engine)!;
    assert.deepEqual([result.won, result.time], [watched.end.winner === 0, watched.end.time]);
    assert.equal(result.kills, watched.end.fighters.filter(f => f.team === 1 && f.dead).length);
  });
}

test('GIVEN a watched bout nobody wins WHEN the draw limit passes THEN it reports the step the headless run stops on', async () => {
  const create = (sim: Sim) => sim.createBattle([], 1, 'temple');
  const stuck = {
    createBattle: () => ({ time: 0, winner: null, map: 'temple', events: [], fighters: [] }),
    step: (duel: ReturnType<Sim['createBattle']>, dt: number) => { duel.time += dt; }
  } satisfies Sim;
  const real = { ...engine };
  Object.assign(engine, stuck);
  try {
    const headless = terminalOutcome(runToEnd(engine, create(engine)))!;
    const watched = await watch(create, 3);
    assert.deepEqual(watched.end, headless);
    assert.equal(watched.end.winner, null);
    assert.ok(watched.duel.time > BOUT_LIMIT);
    assert.equal((await watch(create, 1, 2)).end.time, headless.time);
  } finally { Object.assign(engine, real); }
});

test('GIVEN a bout still being fought WHEN its outcome is asked for THEN there is none, and a finished one is a copy', () => {
  const duel = { winner: null as number | null, time: 1, fighters: [{ hp: 5 }] };
  assert.equal(terminalOutcome(duel), null);
  duel.winner = 1;
  const end = terminalOutcome(duel)!;
  duel.fighters[0]!.hp = 0;
  assert.deepEqual(end, { winner: 1, time: 1, fighters: [{ hp: 5 }] });
});

test('GIVEN a catacomb creature WHEN its portrait is painted THEN the sprites get just the creature', async () => {
  const { CreaturePortrait } = await import('../src/ui/catacombs/bits.tsx');
  refs.length = 0; effects.length = 0; specs.length = 0; painted = [];
  const portrait = CreaturePortrait({ id: 'ash-hound', elite: true }) as unknown as { props: { ref: { current: unknown } } };
  portrait.props.ref.current = element();
  effects.splice(0).forEach(run => run());
  await settled();
  assert.deepEqual(specs, [{ monster: 'ash-hound', elite: true, frozen: false }]);
  assert.equal(painted.length, 9);
});
