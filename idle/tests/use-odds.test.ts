// The Gloam's odds hook on its own, with a stand-in React and a worker whose answers the test holds back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { sampleShade } from '../src/rules/build.ts';
import { makeBots } from '../src/rules/bots.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { trialCount } from '../src/rules/odds.ts';
import { gloamTargets } from '../src/rules/pk.ts';

const hook = { ref: null as { current: Map<string, number> } | null, cleanup: null as (() => void) | null,
  asked: [] as ((winner: number | null) => void)[] };
Object.assign(globalThis, { oddsHook: hook });
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/ui/useOdds.ts')) {
      if (specifier === 'react') return { url: 'odds:react', shortCircuit: true };
      if (specifier === '../fight/arena.ts') return { url: 'odds:arena', shortCircuit: true };
      if (specifier === '../fight/trials.ts') return { url: 'odds:trials', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'odds:react') return stand(`
      export const useRef = value => globalThis.oddsHook.ref ??= { current: value };
      export const useState = value => [value, () => {}];
      export const useEffect = effect => { globalThis.oddsHook.cleanup = effect(); };`);
    if (url === 'odds:arena') return stand('export const loadHades = async () => ({ Sim: {} });');
    if (url === 'odds:trials') return stand('export const fightAway = () => new Promise(done => globalThis.oddsHook.asked.push(done));');
    return next(url, context);
  }
});
const { useOdds } = await import('../src/ui/useOdds.ts');

const settle = () => new Promise(done => setTimeout(done, 0));
function visit() {
  const shade = sampleShade('Probe', 33, 'blade', 11);
  const now = 20 * 86400000;
  const targets = gloamTargets(makeBots(shade.seed, 0), now, combatLevel(shade.stats), {}).slice(0, 1).map(t => t.v);
  hook.ref = null;
  hook.asked.length = 0;
  return { shade, targets };
}

test('GIVEN a rival being sized up WHEN every trial bout is answered THEN the wins are counted by the winning side', async () => {
  const { shade, targets } = visit();
  useOdds(shade, targets);
  for (let i = 0; i < trialCount(null); i++) {
    await settle();
    hook.asked[i]!(i < 3 ? 0 : i < 5 ? null : 1);
  }
  await settle();
  assert.deepEqual(useOdds(shade, targets), { [targets[0]!.bot.id]: 3 });
});

test('GIVEN a bout still in the worker WHEN the screen closes before it ends THEN nothing is counted or asked next', async () => {
  const { shade, targets } = visit();
  useOdds(shade, targets);
  await settle();
  hook.cleanup!();
  hook.asked[0]!(0);
  await settle();
  assert.equal(hook.asked.length, 1);
  assert.equal(hook.ref!.current.size, 0);
});
