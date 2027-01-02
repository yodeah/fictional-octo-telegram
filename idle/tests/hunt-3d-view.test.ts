// The hunt window's view (src/fight/HuntFight3D.tsx): 3D once it is there, and 2D before that and whenever something goes wrong. React's hooks, the page and the
// 3D page in its frame are stood in for.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test, type TestContext } from 'node:test';
import type { HuntStage, SolidBout, SolidHunt } from '../src/adapters/huntStage.ts';
import { sampleShade } from '../src/rules/build.ts';
import { enemyById } from '../src/rules/enemies.ts';
import type { HuntFigures } from '../src/rules/figures.ts';
import { compileScreen } from './screen-compile.ts';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react' && context.parentURL?.endsWith('.tsx')) return { url: 'stand-in:react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === 'stand-in:react') return { format: 'module', shortCircuit: true, source: `
      const cell = first => { const { cells } = globalThis.hooks, at = globalThis.hooks.at++; return cells[at] ??= { value: first }; };
      export const useRef = current => cell({ current }).value;
      export const useState = first => { const own = cell(first); return [own.value, next => { own.value = next; }]; };
      export const useEffect = (run, deps) => { const own = cell(null); own.effect = true; if (!own.deps || deps.some((d, i) => d !== own.deps[i])) { own.next = run; own.deps = deps; } };
      export const memo = component => component;` };
    if (!url.endsWith('.tsx')) return next(url, context);
    return { format: 'module', shortCircuit: true, source: compileScreen(url) };
  }
});

interface Cell { value: unknown; effect?: boolean; next?: (() => () => void) | undefined; undo?: (() => void) | undefined; deps?: unknown[] }
interface Hooks { cells: Cell[]; at: number }
const hooks = { current: { cells: [], at: 0 } as Hooks };
Object.defineProperty(globalThis, 'hooks', { get: () => hooks.current });
const page = { now: 0, queued: [] as (() => void)[], frames: [] as Frame[], still: false, warned: [] as unknown[][] };
class Frame { title = ''; tabIndex = 0; src = ''; contentDocument: object | null = {}; contentWindow: object | null = {}; onload: () => void = () => {}; }
Object.assign(globalThis, {
  window: new EventTarget(),
  document: { createElement: () => { const made = new Frame(); page.frames.push(made); return made; } },
  matchMedia: () => ({ matches: page.still }),
  requestAnimationFrame: (run: () => void) => page.queued.push(run),
  cancelAnimationFrame: () => { page.queued = []; }
});

/** A stage whose bouts end a life of 30 at `falls` seconds. */
function actors({ falls = 5, fails = undefined as unknown, crashes = false } = {}) {
  const told = { opened: [] as HuntFigures[], arenas: [] as unknown[], shown: 0, drawn: 0, left: 0, slow: false, bouts: 0 };
  const hunt: SolidHunt = {
    bout: () => {
      told.bouts++;
      let steps = 0;
      const own: SolidBout = {
        get time() { return steps / 60; },
        get winner() { return this.time >= falls ? 0 : null; },
        get lost() { return [4, this.time >= falls ? 30 : 0]; },
        step: () => { steps++; return 0; }
      };
      return own;
    },
    show: () => { told.shown++; },
    draw: () => { told.drawn++; if (crashes) throw new Error('lost the chip'); },
    get slow() { return told.slow; },
    leave: () => { told.left++; }
  };
  const stage: HuntStage = { open: (figures, arena) => { told.opened.push(figures); told.arenas.push(arena); return fails ? Promise.reject(fails) : Promise.resolve(hunt); } };
  return { told, stage };
}

interface Node { type: string | ((props: object) => Node); props: Record<string, any> }
/** The view on the page. The module is taken anew each time, as it remembers a device that cannot do it. */
async function view(t: TestContext, { weapon = 'sword@1' as string | null, still = false } = {}) {
  Object.assign(page, { now: 0, queued: [], frames: [], still, warned: [] });
  t.mock.method(Date, 'now', () => page.now);
  t.mock.method(performance, 'now', () => page.now);
  t.mock.method(console, 'warn', (...words: unknown[]) => { page.warned.push(words); });
  const { HuntView } = await import('../src/fight/HuntFight3D.tsx');
  let enemy = enemyById('shade')!;
  const shade = sampleShade('Lucan', 5, 'blade'), all = new Map<string, Hooks>();
  Object.assign(shade, { carry: 0, lastSeen: 0, kills: 0 });
  Object.assign(shade.equip, { weapon, reserve: null });
  const host = { style: { opacity: '' }, append() {} };
  const effects = () => { for (const own of hooks.current.cells) if (own.next) { own.undo?.(); own.undo = own.next(); own.next = undefined; } };
  const run = (name: string, component: (props: any) => Node, props: object) => {
    hooks.current = all.get(name) ?? { cells: [], at: 0 };
    hooks.current.at = 0;
    all.set(name, hooks.current);
    return component(props);
  };
  const clear = (name: string) => { for (const own of all.get(name)?.cells ?? []) own.undo?.(); all.delete(name); };
  /** Draws it once more, and answers with what there is to see. */
  const render = () => {
    const tree = run('view', HuntView, { shade, enemy, ttk: 5, cycle: 12, hurt: .4, swapped: false }), [solid, flat] = tree.props['children'] as (Node | false)[];
    effects();
    if (!solid) clear('solid');
    else {
      const node = run('solid', solid.type as (props: object) => Node, solid.props);
      if (!node.props['ref'].current) node.props['ref'].current = host;
      effects();
      return { solid: node.props['className'] as string, flat: !!flat };
    }
    return { solid: null, flat: !!flat };
  };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  return {
    shade, host, render, settle, hunt: (id: string) => { enemy = enemyById(id)!; }, leave: () => { clear('solid'); clear('view'); },
    arrive: async (stage: unknown) => {
      const frame = page.frames.at(-1)!;
      frame.contentDocument = stage === undefined ? null : {};
      frame.contentWindow = stage === undefined ? new Proxy({}, { get() { throw new Error('inaccessible error page'); } }) : { HadesHunt3D: stage };
      frame.onload();
      await settle();
    },
    /** So many pictures, with the save ticking along. */
    play(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) {
        page.now += 1000 / 60;
        if (page.now - shade.lastSeen >= 250) {
          shade.carry += (page.now - shade.lastSeen) / 1000;
          shade.lastSeen = page.now;
          if (shade.carry >= 12) { shade.carry -= 12; shade.kills++; }
        }
        for (const draw of page.queued.splice(0)) draw();
      }
    }
  };
}

test('GIVEN a hunt with two figures WHEN the 3D page has come THEN 2D makes way for it, and each kill gets a bout of its own, dark in between', async t => {
  const { told, stage } = actors(), at = await view(t);
  const before = JSON.stringify({ ...at.shade, carry: 0, lastSeen: 0, kills: 0 });
  assert.deepEqual(at.render(), { solid: 'arena-host hunt-arena hunt-solid waiting', flat: true });
  assert.equal(page.frames[0]!.src, './hunt-3d.html');
  await at.arrive(stage);
  at.play(1);
  assert.deepEqual(at.render(), { solid: 'arena-host hunt-arena hunt-solid', flat: false });
  assert.deepEqual([told.opened[0]!.foe.man, told.shown], ['goblin', 1]);
  at.play(10);
  const planned = told.bouts;
  assert.ok(planned > 2, 'the next bout is worked out while he rests');
  at.play(1.3);
  assert.deepEqual([told.shown, at.shade.kills, told.bouts], [2, 1, planned + 1]);
  assert.ok(Number(at.host.style.opacity) < 1);
  at.play(2);
  assert.equal(at.host.style.opacity, '1');
  assert.equal(JSON.stringify({ ...at.shade, carry: 0, lastSeen: 0, kills: 0 }), before, 'the picture changes nothing of the shade');
  at.leave();
  assert.equal(told.left, 1);
});

test('GIVEN a 3D hunt WHEN a watched bout opens over it THEN it stands still until that is closed', async t => {
  const { told, stage } = actors(), at = await view(t, { still: true });
  at.render();
  await at.arrive(stage);
  at.play(1);
  assert.equal(at.host.style.opacity, '1', 'no fading where motion is reduced');
  const { claimArena } = await import('../src/fight/FightView.tsx'), watching = claimArena(), { drawn } = told;
  at.play(1);
  assert.equal(told.drawn, drawn);
  watching.release(null);
  at.play(1);
  assert.ok(told.drawn > drawn);
  at.leave();
});

test('GIVEN a shade without a figure WHEN he hunts THEN nothing of the 3D page is loaded', async t => {
  const at = await view(t, { weapon: 'sling@1' });
  assert.deepEqual(at.render(), { solid: null, flat: true });
  assert.equal(page.frames.length, 0);
});

test('GIVEN a page that does not come, a download that fails or a kill no bout fits WHEN the hunt opens THEN it stays in 2D', async t => {
  for (const [stage, falls] of [[undefined, 5], [{}, 5], [actors({ fails: new Error('offline') }).stage, 5], [actors({ falls: 999 }).stage, 999]] as const) {
    const at = await view(t);
    at.render();
    await at.arrive(stage);
    at.play(falls === 999 ? 3 : .1);
    assert.deepEqual(at.render(), { solid: null, flat: true });
    assert.equal(page.warned.length, 1);
    at.leave();
    t.mock.restoreAll();
  }
});

test('GIVEN an open hunt missing its model offline WHEN the connection returns THEN it shows the fallback until the same hunt is ready in 3D', async t => {
  const at = await view(t), offline = actors({ fails: new Error('offline') }), online = actors();
  at.render();
  await at.arrive(offline.stage);
  assert.deepEqual(at.render(), { solid: null, flat: true });
  const { claimArena } = await import('../src/fight/FightView.tsx');
  const fallback = claimArena(true);
  t.after(() => fallback.release(null));
  at.play(2);
  assert.equal(page.frames.length, 1);
  window.dispatchEvent(new Event('online'));
  assert.deepEqual(at.render(), { solid: 'arena-host hunt-arena hunt-solid waiting', flat: true });
  await at.arrive(online.stage);
  at.play(.1);
  assert.deepEqual(at.render(), { solid: 'arena-host hunt-arena hunt-solid', flat: false });
  assert.deepEqual(online.told.opened, offline.told.opened);
  window.dispatchEvent(new Event('online'));
  at.render();
  assert.equal(page.frames.length, 2);
  assert.equal(at.shade.kills, 0);
  at.leave();
});

test('GIVEN a hunt that is closed while its fighters load WHEN they come or fail THEN they leave again and nobody is told', async t => {
  const unsupported = Object.assign(new Error('no WebGL 2'), { told: 'WebGL 2 is unavailable' });
  for (const { told, stage } of [actors(), actors({ fails: new Error('offline') }), actors({ fails: unsupported })]) {
    const at = await view(t);
    at.render();
    at.leave();
    await at.arrive(stage);
    assert.deepEqual([told.shown, page.warned.length, page.queued.length], [0, 0, 0]);
    t.mock.restoreAll();
  }
});

test('GIVEN a 3D hunt WHEN drawing it breaks THEN the window goes on in 2D', async t => {
  const { told, stage } = actors({ crashes: true }), at = await view(t);
  at.render();
  await at.arrive(stage);
  at.play(1);
  assert.deepEqual([at.render(), told.drawn, page.warned.length], [{ solid: null, flat: true }, 1, 1]);
});

test('GIVEN a slow device WHEN a bout takes more than one picture to work out THEN 2D is shown until it is there', async t => {
  const { told, stage } = actors(), at = await view(t);
  let spent = 0;
  t.mock.method(performance, 'now', () => page.now + (spent += 5));
  at.render();
  await at.arrive(stage);
  at.play(.1);
  assert.deepEqual([at.render().flat, told.shown], [true, 0]);
  at.play(3);
  assert.deepEqual([at.render().flat, told.shown], [false, 1]);
  at.leave();
});

test('GIVEN an open hunt window WHEN the shade hunts in other zones THEN each hunt opens in the arena of its zone, in the same frame, and 2D bridges the gap', async t => {
  const { told, stage } = actors(), at = await view(t);
  at.render();
  await at.arrive(stage);
  at.play(.1);
  for (const [id, arena] of [['thrall', 'skull'], ['banshee', 'skull'], ['warden', 'lava']] as const) {
    at.hunt(id);
    assert.deepEqual([at.render().flat, at.render().flat], [true, true], id);
    await at.settle();
    at.play(.1);
    assert.deepEqual([at.render().flat, told.arenas.at(-1)], [false, arena], id);
  }
  assert.deepEqual([told.arenas, told.opened.map(({ foe }) => foe.name), page.frames.length], [['lava', 'skull', 'skull', 'lava'], ['Restless Shade', 'Forge Thrall', 'Pale Banshee', 'Grave Warden'], 1]);
  at.leave();
  assert.equal(told.left, 4);
});

test('GIVEN a shade who moves on before the 3D page has come WHEN it comes THEN only the arena of the last hunt is asked for', async t => {
  const { told, stage } = actors(), at = await view(t);
  at.render();
  at.hunt('thrall');
  at.render();
  await at.arrive(stage);
  at.play(.1);
  assert.deepEqual([at.render().flat, told.arenas, told.opened[0]!.foe.name], [false, ['skull'], 'Forge Thrall']);
  at.leave();
});

// Last, as the view remembers it for the rest of the visit.
test('GIVEN a device that turns out too slow WHEN it has shown that THEN this hunt and the next go on in 2D', async t => {
  const { told, stage } = actors(), at = await view(t);
  at.render();
  await at.arrive(stage);
  at.play(1);
  told.slow = true;
  at.play(.1);
  assert.deepEqual(at.render(), { solid: null, flat: true });
  const { HuntView } = await import('../src/fight/HuntFight3D.tsx');
  assert.ok(HuntView);
  const next = await view(t);
  assert.deepEqual([next.render(), page.frames.length], [{ solid: null, flat: true }, 0]);
});
