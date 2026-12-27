import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkCoverage } from '../tools/checks/changes.ts';

const source = 'src/ui/useBackCloses.ts';
const effects: (() => (() => void) | void)[] = [];
const pops: (() => void)[] = [];
const entries: number[] = [0];
const back = () => {
  entries.pop();
  for (const pop of pops) pop();
};

// Keep the real module URL and every source line. Only the surrounding browser and hooks are fakes.
Object.assign(globalThis, {
  effects,
  addEventListener: (name: string, handler: () => void) => {
    assert.equal(name, 'popstate');
    pops.push(handler);
  },
  history: {
    get state() { return { layer: entries.at(-1) }; },
    pushState: (state: { layer: number }) => entries.push(state.layer),
    go: (delta: number) => {
      entries.splice(delta);
      queueMicrotask(() => pops.forEach(pop => pop()));
    },
    back
  }
});

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react' && context.parentURL?.endsWith(source)) return { url: 'test:react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url !== 'test:react') return next(url, context);
    return { format: 'module', shortCircuit: true, source: `
      export const useRef = current => ({ current })
      export const useEffect = effect => globalThis.effects.push(effect)` };
  }
});
const { useBackCloses, onLayerEntry } = await import('../src/ui/useBackCloses.ts');
hooks.deregister();

test('GIVEN an open overlay WHEN Back is pressed THEN its close callback runs once', async () => {
  let closed = 0;
  useBackCloses(true, () => { closed++; });
  const cleanup = effects.shift()?.();
  await Promise.resolve();
  assert.equal(onLayerEntry(), true);
  back();
  assert.equal(closed, 1);
  assert.equal(onLayerEntry(), false);
  cleanup?.();
  await Promise.resolve();
});

test('GIVEN an abandoned overlay entry WHEN Back reaches it THEN history skips the stale entry', () => {
  entries.push(1, 2);
  back();
  assert.deepEqual(entries, [0]);
});

function verifyCoverage(file: string, suite: string, marker: string, omitted: string, exercised: string) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const line = lines.findIndex(text => text.includes(marker)) + 1;
  assert.ok(line > 0);
  const changes = { [file]: [line] };
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const report = (scenario: string) => execFileSync(process.execPath, [
    '--enable-source-maps', '--experimental-test-coverage', '--test-reporter=lcov', '--test-reporter-destination=stdout',
    '--test', '--test-name-pattern', scenario, fileURLToPath(new URL(suite, import.meta.url))
  ], { encoding: 'utf8', env });
  const missed = report(omitted);
  assert.ok(missed.includes('SF:' + file));
  assert.throws(() => checkCoverage(changes, missed), new RegExp(file + ': ' + line));
  assert.equal(checkCoverage(changes, report(exercised)), 1);
}

test('GIVEN a browser branch WHEN its original line is omitted from a run THEN the staged coverage gate rejects it', () => {
  verifyCoverage(source, './browser-coverage.test.ts', 'history.back();', '^GIVEN an open overlay', '^GIVEN an abandoned overlay');
});

test('GIVEN the arena loader WHEN script loading fails THEN the error callback is covered on its original line', () => {
  verifyCoverage('src/adapters/arena.ts', './arena-loader.test.ts', 'script.onerror =',
    '^GIVEN the real arena scripts', '^GIVEN a missing arena script');
});

test('GIVEN the arena view WHEN a boss falls THEN its branch is covered on its original TSX line', () => {
  verifyCoverage('src/fight/FightView.tsx', './hit-stop-views.test.ts', 'const boss =',
    '^GIVEN a live hunt WHEN', '^GIVEN a watched bout WHEN the last foe');
});
