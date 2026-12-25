// The arena loader run in Node: once over the real engine scripts in one shared page scope, as a
// browser runs them, and once over a stand-in document that can fail a script.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { createArenaLoader, loadHades, type ArenaEngine, type ScriptHost } from '../src/adapters/arena.ts';
import { enemyFighter, lineup, sampleShade, shadeFighter } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';

const ORDER = ['data', 'sim-core', 'sim-fighter', 'sim-damage', 'sim-hazards', 'sim-actions', 'sim-decisions', 'sim',
  ...['kit', 'effects', 'shots', 'poses', 'limbs', 'gear', 'weapons', 'rig', 'shields', 'heads', 'hats', 'armor',
    'body'].map(part => `sprites-${part}`), 'sprites', 'monsters', ...['kit', 'blows', 'floor', 'scenery', 'stands', 'ambient', 'themes', 'obstacles', 'fighters', 'ground',
    'effects', 'trails', 'hud', 'doors', 'camera'].map(part => `render-${part}`), 'render'].map(name => `./engine/${name}.js`);
const required: ArenaEngine['Sim'] = createRequire(import.meta.url)('../public/engine/sim.js');

/** A page with no modules: each script sees only what the ones before it left as globals. */
function scriptPage() {
  // The sprites make their scratch canvas as they load.
  const canvas = { getContext: () => ({}) };
  const page = createContext({ matchMedia: () => ({ matches: false }), document: { createElement: () => canvas } });
  const loaded: string[] = [];
  const host: ScriptHost = {
    load: async src => {
      loaded.push(src);
      // Named by its file, so coverage sees which browser lines ran.
      const file = new URL('../public/' + src, import.meta.url);
      runInContext(readFileSync(file, 'utf8'), page, { filename: file.href });
    },
    scope: () => page
  };
  return { host, loaded };
}

/** How a bout stands on the first step that has a winner. */
function terminal(sim: ArenaEngine['Sim']) {
  const slots = lineup(shadeFighter(sampleShade('Test', 30, 'blade')), enemyFighter(enemyById('duelist')!));
  const duel = sim.createBattle(slots, 7, 'temple');
  let steps = 0;
  while (duel.winner === null && steps < 9000) {
    sim.step(duel, 1 / 60);
    duel.events.length = 0;
    steps++;
  }
  return { winner: duel.winner, steps, hp: duel.fighters.map(f => f.hp), dead: duel.fighters.map(f => f.dead) };
}

test('GIVEN the real arena scripts WHEN a page without modules loads them THEN they export the engine that Node runs', async () => {
  const { host, loaded } = scriptPage();
  const load = createArenaLoader(host);
  const first = load();
  assert.equal(load(), first);
  const engine = await first;
  assert.deepEqual(loaded, ORDER);
  assert.equal(typeof engine.Render.draw, 'function');
  assert.equal(typeof engine.Sprites.warm, 'function');
  assert.deepEqual(terminal(engine.Sim), terminal(required));
});

test('GIVEN a script that leaves out a function WHEN the arena loads THEN it names it and the next call loads again', async () => {
  for (const [global, key] of [['HadesSim', 'step'], ['HadesRender', 'screen'], ['HadesSprites', 'warm']] as const) {
    const { host, loaded } = scriptPage();
    let broken = true;
    const load = createArenaLoader({
      load: host.load,
      scope: () => broken ? { ...host.scope(), [global]: undefined } : host.scope()
    });
    await assert.rejects(load(), new RegExp(`did not provide ${global}\\.`));
    broken = false;
    assert.equal(typeof (await load()).Sim.step, 'function', key);
    assert.deepEqual(loaded, [...ORDER, ...ORDER]);
  }
});

/** The app's own loader on a stand-in document, whose first script fails. */
function failingDocument(t: TestContext) {
  const engine = scriptPage();
  const loaded: string[] = [];
  const script = () => ({ src: '', onload: null as (() => void) | null, onerror: null as (() => void) | null });
  Object.assign(globalThis, {
    window: engine.host.scope(),
    document: {
      createElement: script,
      head: {
        append: (added: ReturnType<typeof script>) => {
          loaded.push(added.src);
          const first = loaded.length === 1;
          void (first ? Promise.resolve() : engine.host.load(added.src))
            .then(() => first ? added.onerror?.() : added.onload?.());
        }
      }
    }
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  return loaded;
}

test('GIVEN a missing arena script WHEN the loader retries THEN it loads the scripts in order and shares the engine', async t => {
  const loaded = failingDocument(t);
  await assert.rejects(loadHades(), /Could not load engine\/data.js/);
  const retry = loadHades();
  assert.equal(loadHades(), retry);
  assert.equal(typeof (await retry).Sim.createBattle, 'function');
  assert.deepEqual(loaded, [ORDER[0], ...ORDER]);
});
