// Where the 3D hunts take place: each zone's arena, and the hunt's page (public/engine/hunt-3d.js) as it fetches, changes and leaves them.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import type { HuntStage, SolidHunt } from '../src/adapters/huntStage.ts';
import { zones } from '../src/rules/enemies.ts';
import { arenas, type FigureMan, type HuntArena, type HuntFigures } from '../src/rules/figures.ts';
import { browser, chip } from './showcase-harness.ts';

const sprites = new URL('../public/sprites/', import.meta.url);
const figures = (man: FigureMan): HuntFigures => ({
  hero: { name: 'Lucan', weapon: 'sword', shield: 'astrid', hair: 'cropped', paint: { skin: '#edc3a4', hair: '#c9c3b8', metal: '#c8894a' }, torso: true, arms: false, feet: false, head: false }, foe: { man, name: man }
});

interface Canvas { name: string; getContext: () => null; cloneNode: () => Canvas; replaceWith: (other: Canvas) => void }
/** The hunt's page, with what it does to its arenas. `hold` names one whose download waits until `release`. */
function page({ width = 360, hold = '', broken = '' } = {}) {
  const at = browser({ gl: chip().gl, width, broken }), { scope } = at, left: string[] = [], loaded: string[] = [], stages: object[] = [];
  let clones = 0, here = 'blank', release = () => {};
  const held = new Promise<void>(go => { release = go; }), of = new Map<object, string>();
  const canvas = (name: string): Canvas => ({ name, getContext: () => null, cloneNode: () => canvas(`ground ${++clones}`), replaceWith(other) { assert.equal(here, name, 'the one in the picture makes way'); here = other.name; } });
  const blank = canvas('blank'), find = scope.document.getElementById;
  scope.document.getElementById = (id: string) => id === 'ground' ? blank : find(id);
  const { load } = scope.HadesShowcaseArena, { init } = scope.HadesRender;
  const on = new Map<string, string>();
  scope.HadesShowcaseArena.load = async (ground: Canvas, options: { name: string }) => {
    loaded.push(options.name);
    const arena = await load(ground, options);
    if (options.name === hold) await held;
    on.set(ground.name, options.name);
    of.set(arena.stage, options.name);
    const { leave } = arena;
    arena.leave = () => { left.push(options.name); leave(); };
    return arena;
  };
  scope.HadesRender.init = (element: object, options: { stage: object }) => { stages.push(options.stage); init(element, options); };
  at.run('hunt-3d');
  return {
    ...at, loaded, left, release, stages: stages as { headroom: number }[], stage: scope.HadesHunt3D as HuntStage,
    /** The arena under the fighters, by its canvas and by what the renderer was given. Both have to agree. */
    get here() { const name = on.get(here); assert.equal(of.get(stages.at(-1)!), name); return name; }
  };
}
const lowest = (bout: unknown, y: number) => { for (const fighter of (bout as { bout: { duel: { fighters: { y: number }[] } } }).bout.duel.fighters) fighter.y = y; };
const show = (hunt: SolidHunt, seed = 3) => { const bout = hunt.bout(seed, [500, 500]); hunt.show(bout); hunt.draw(1 / 60); return bout; };
const settled = async () => { for (let i = 0; i < 20; i++) await new Promise(setImmediate); };
const places = (fetched: string[]) => fetched.filter(name => name.startsWith('arena/')).sort();

test('GIVEN the zones of the game WHEN a hunt looks for its arena THEN the Molten Forge has Skull Gate and every other zone the lava arena', () => {
  assert.deepEqual(Object.fromEntries(zones.map(({ id }) => [id, arenas[id]])), { temple: 'lava', forge: 'skull', garden: 'lava' });
});

test('GIVEN a phone WHEN a hunt opens in an arena THEN only that one is downloaded, in its small version of 1 MB at most', async () => {
  const shared = ['arena/dead-small.webp', 'arena/flames-small.webp', 'arena/lava.webp'];
  const own: Record<HuntArena, string[]> = {
    lava: ['arena/arena.json', 'arena/beyond.webp', ...shared.slice(0, 2), 'arena/floor-small.webp', 'arena/flow.webp', 'arena/lava.webp', 'arena/pieces-small.webp'],
    skull: [...shared, ...['arena.json', 'beyond.webp', 'floor-small.webp', 'flow.webp', 'pieces-small.webp'].map(name => `arena/skull/${name}`)]
  };
  for (const name of new Set(Object.values(arenas))) {
    const at = page();
    show(await at.stage.open(figures('goblin'), name));
    assert.equal(at.here, name);
    assert.deepEqual(places(at.fetched), own[name]);
    assert.ok(own[name].reduce((sum, file) => sum + statSync(new URL(file, sprites)).size, 0) <= 1e6, name);
  }
});

test('GIVEN hunts in the same zone WHEN one follows the other THEN the arena stays, and it goes once a hunt opens in another', async () => {
  const at = page();
  show(await at.stage.open(figures('goblin'), 'skull'));
  const first = await at.stage.open(figures('goblin'), 'skull'), second = await at.stage.open(figures('skeleton'), 'skull');
  show(second);
  first.leave();
  second.leave();
  assert.deepEqual([at.loaded, at.left], [['skull'], []]);
  const again = page(), one = await again.stage.open(figures('goblin'), 'skull');
  show(one);
  one.leave();
  show(await again.stage.open(figures('goblin')));
  await settled();
  assert.deepEqual([again.here, again.loaded, again.left], ['lava', ['skull', 'lava'], ['skull']]);
});

test('GIVEN an arena that is still on its way WHEN the shade hunts elsewhere, or comes back to it THEN the last hunt’s arena and fighters are shown, and the other arena is given back', async () => {
  const at = page({ hold: 'skull' }), late = at.stage.open(figures('lesser'), 'skull');
  const hunt = await at.stage.open(figures('skeleton'), 'lava');
  show(hunt);
  assert.equal(at.here, 'lava');
  at.release();
  (await late).leave();
  await settled();
  hunt.draw(1 / 60);
  assert.deepEqual([at.here, at.left], ['lava', ['skull']]);

  const back = page({ hold: 'skull' }), first = back.stage.open(figures('lesser'), 'skull'), between = back.stage.open(figures('skeleton'), 'lava');
  const last = back.stage.open(figures('goblin'), 'skull');
  (await between).leave();
  back.release();
  (await first).leave();
  const bout = show(await last) as unknown as { bout: { duel: { fighters: { name: string }[] } } };
  await settled();
  assert.deepEqual([back.here, back.loaded, back.left], ['skull', ['skull', 'lava'], ['lava']], 'fetched once for both hunts there');
  assert.equal(bout.bout.duel.fighters[1]!.name, 'goblin');
});

test('GIVEN an arena that cannot be fetched WHEN the hunt opens THEN it says so, other arenas still open, and it is asked for anew', async () => {
  const at = page({ broken: 'arena/skull/' });
  await assert.rejects(at.stage.open(figures('goblin'), 'skull'), /could not load/);
  const other = await at.stage.open(figures('goblin'), 'lava');
  show(other);
  other.leave();
  at.on.broken = '';
  show(await at.stage.open(figures('goblin'), 'skull'));
  await settled();
  assert.deepEqual([at.here, at.loaded, at.left], ['skull', ['skull', 'lava', 'skull'], ['lava']]);
});

test('GIVEN an arena that fails only after the shade has moved on WHEN he hunts there again THEN it is fetched anew, and the hunt he moved on to is not disturbed', async () => {
  const at = page({ broken: 'arena/skull/' }), late = at.stage.open(figures('goblin'), 'skull'), next = at.stage.open(figures('goblin'), 'lava');
  await assert.rejects(late, /could not load/);
  show(await next);
  await settled();
  assert.deepEqual([at.here, at.left], ['lava', []], 'there was nothing to give back');
  at.on.broken = '';
  show(await at.stage.open(figures('goblin'), 'skull'));
  assert.deepEqual([at.here, at.loaded], ['skull', ['skull', 'lava', 'skull']]);
});

test('GIVEN a fighter who cannot be fetched WHEN his hunt fails THEN its arena is given back as soon as somebody hunts elsewhere', async () => {
  const at = page({ broken: 'goblin' });
  await assert.rejects(at.stage.open(figures('goblin'), 'skull'));
  show(await at.stage.open(figures('lesser'), 'lava'));
  await settled();
  assert.deepEqual([at.here, at.left], ['lava', ['skull']]);
});

test('GIVEN a fight at the front rail WHEN the camera shows more of what lies above the ring THEN only as far as the feet and the name below stay in the picture', async () => {
  const at = page({ width: 1280 }), bout = show(await at.stage.open(figures('goblin'), 'skull')), stage = at.stages.at(-1)!;
  const room = (y: number) => { lowest(bout, y); return stage.headroom; };
  assert.equal(room(-5), .7, 'far from the rail there is room for all of it');
  assert.equal(room(60), 0);
  let y = 0;
  while (room(y) === .7) y += .01;
  const some = room(y + .2);
  assert.ok(some > 0 && some < .7, `less and less toward the rail: ${some}`);
});

test('GIVEN one seed WHEN the bout is fought in either arena THEN it is the same, step by step', async () => {
  const fought = async (arena: HuntArena) => {
    const at = page(), hunt = await at.stage.open(figures('hammer'), arena), bout = show(hunt, 11), steps: unknown[] = [];
    const { duel } = (bout as unknown as { bout: { duel: { fighters: { x: number; y: number; hp: number }[] } } }).bout;
    for (let i = 0; i < 900 && bout.winner === null; i++) {
      const hold = bout.step(true);
      if (i % 2) hunt.draw(1 / 30);
      steps.push([bout.time, hold, ...duel.fighters.flatMap(({ x, y, hp }) => [x, y, hp])]);
    }
    return JSON.stringify(steps);
  };
  const [lava, skull] = [await fought('lava'), await fought('skull')];
  assert.ok(lava.length > 1e4);
  assert.equal(skull, lava);
});
