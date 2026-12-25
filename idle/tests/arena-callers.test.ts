// The screens that take the arena from fight/arena.ts, imported without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compileScreen } from './screen-compile.ts';
import { pitCard, trialOdds } from '../src/rules/pit.ts';
import { newShade } from '../src/rules/shade.ts';

const hooks = registerHooks({
  load(url, context, next) {
    // Vite gives the screens their art's address.
    if (/\.(jpg|png|webp|svg|css)$/.test(url)) return { format: 'module', shortCircuit: true, source: "export default ''" };
    if (!/\/src\/.*\.tsx?$/.test(url)) return next(url, context);
    if (url.endsWith('.tsx')) return { format: 'module', shortCircuit: true, source: compileScreen(url) };
    const source = readFileSync(fileURLToPath(url), 'utf8');
    // Vite fills these folders of art in at build time.
    return { format: 'module-typescript', shortCircuit: true, source: source.replace(/import\.meta\.glob.*;$/gm, '{};') };
  }
});

const SCREENS = [
  'ChampionPreview.tsx', 'FighterPortrait.tsx', 'Gloam.tsx', 'HuntScene.tsx', 'Pit.tsx', 'TechniqueDemo.tsx',
  'useOdds.ts', 'catacombs/CatacombFight.tsx', 'catacombs/Doors.tsx', 'catacombs/Lanternfall.tsx', 'catacombs/bits.tsx'
];

test('GIVEN the screens that use the arena WHEN Node imports them THEN each loads without a page or a script', async t => {
  t.after(() => hooks.deregister());
  // The Back button sets itself up as its module loads. There is still no document.
  Object.assign(globalThis, { addEventListener() {}, history: { state: null } });
  assert.equal('document' in globalThis, false);
  for (const screen of SCREENS) assert.ok(Object.keys(await import(`../src/ui/${screen}`)).length, screen);
});

test('GIVEN a Pit card WHEN the screen prices it through the loaded arena THEN the odds match the headless trial bouts', async t => {
  const sim = createRequire(import.meta.url)('../public/engine/sim.js');
  const nothing = () => {};
  // Every script "loads" at once and finds the real sim, with a renderer that is never asked to draw.
  Object.assign(globalThis, {
    window: {
      HadesSim: sim,
      HadesRender: Object.fromEntries(['init', 'draw', 'onEvent', 'reset', 'places', 'screen', 'route'].map(k => [k, nothing])),
      HadesSprites: { get: nothing, warm: nothing }
    },
    document: { createElement: () => ({}), head: { append: (script: { onload(): void }) => queueMicrotask(() => script.onload()) } }
  });
  t.after(() => { Reflect.deleteProperty(globalThis, 'window'); Reflect.deleteProperty(globalThis, 'document'); });
  const { oddsFor } = await import('../src/ui/Pit.tsx');
  const card = pitCard(newShade('Ada', 'blade', 100, 1));
  const odds = await oddsFor(card);
  assert.deepEqual(odds, trialOdds(sim, card));
  assert.equal(await oddsFor(card), odds);
});
