// The showcase: its loader, what its fighters are seen doing, and whole bouts on the page.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { test } from 'node:test';
import { fakeCanvas, renderPage } from './render-harness.ts';

const folder = new URL('../public/', import.meta.url);
type Listener = () => void;

/** Something on the page: a button, a line of text, a list. */
class Element {
  textContent = ''; hidden = false; disabled = false; value = 0;
  style: Record<string, string> = {}; dataset: Record<string, unknown> = {}; attributes = new Map<string, string>();
  children: Element[];
  private listeners = new Map<string, Listener>();
  constructor(children = 0) { this.children = Array.from({ length: children }, () => new Element()); }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  addEventListener(name: string, listener: Listener) { this.listeners.set(name, listener); }
  click() { this.listeners.get('click')!(); }
}

/** The page on the real engine and the shipped indexes. `broken` is part of a file name that can't be fetched. */
function browser({ width = 1200, dots = 2, broken = '', search = '' } = {}) {
  const page = renderPage(), scope = page.scope as any;
  const ids = Object.fromEntries(['again', 'slow', 'retry', 'loading', 'gate', 'bar', 'result', 'winner', 'verdict', 'score', 'fps'].map(id => [id, new Element()]));
  ids['cards'] = new Element(4);
  for (const card of ids['cards'].children) card.children = [new Element(), new Element()];
  ids['tags'] = new Element(4);
  const canvas = fakeCanvas(page.trace, 900, 470);
  const frames: ((now: number) => void)[] = [], fetched: string[] = [], bitmaps = { made: 0, closed: 0 }, on = { broken, blind: false };
  let now = 0;
  Object.assign(scope, {
    window: scope, URL, URLSearchParams, location: { search }, innerWidth: width, devicePixelRatio: dots, setTimeout, performance: { now: () => now },
    document: {
      currentScript: { src: new URL('engine/any.js', folder).href }, createElement: () => fakeCanvas(page.trace),
      getElementById: (id: string) => id === 'arena' ? canvas : id === 'ground' ? { getContext: (): null => null } : ids[id]
    },
    fetch: (url: URL) => {
      fetched.push(url.href.split('sprites/')[1]!.replace('showcase/', ''));
      const ok = existsSync(url) && !(on.broken && url.href.includes(on.broken));
      return Promise.resolve({ ok, json: () => Promise.resolve(JSON.parse(readFileSync(url, 'utf8'))), blob: () => Promise.resolve({ parts: [readFileSync(url)] }), arrayBuffer: () => Promise.resolve(new Uint8Array(readFileSync(url)).buffer) });
    },
    Blob: class { parts: Uint8Array[]; constructor(parts: Uint8Array[]) { this.parts = parts; } },
    // A picture's size is in its first bytes: a real one says RIFF … WEBP.
    createImageBitmap: ({ parts: [bytes] }: { parts: Uint8Array[] }) => {
      assert.equal(Buffer.from(bytes!.subarray(0, 4)).toString() + Buffer.from(bytes!.subarray(8, 12)).toString(), 'RIFFWEBP');
      if (on.blind) return Promise.reject(new Error('no memory'));
      bitmaps.made++;
      return Promise.resolve(Object.assign(fakeCanvas(page.trace), { width: 200, height: 180, close() { bitmaps.closed++; } }));
    },
    requestAnimationFrame: (callback: (now: number) => void) => { frames.push(callback); }
  });
  const run = (name: string) => {
    const file = new URL(`engine/${name}.js`, folder);
    runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  };
  for (const part of ['pace', 'ground', 'crowd', 'life', 'arena', 'cast']) run(`showcase-${part}`);
  run('showcase-moves');
  return {
    scope, ids, canvas, fetched, bitmaps, on, run, trace: page.trace,
    /** Lets the page draw frame by frame, unpacking sheets in between as a browser would. */
    async play(seconds: number, each: () => void = () => {}) {
      for (let i = 0; i < seconds * 30; i++) {
        now += 1000 / 30;
        frames.shift()!(now);
        each();
        if (i % 3 === 0) await new Promise(setImmediate);
      }
    }
  };
}

async function open(options = {}) {
  const at = browser(options);
  at.run('showcase');
  await at.scope.HadesShowcase.ready;
  return { ...at, show: at.scope.HadesShowcase };
}

const settle = () => new Promise(setImmediate);
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const names = ['Cassius', 'Drusus', 'Brutus', 'Varro'];

test('GIVEN a visitor on a computer WHEN the page opens THEN the bar fills, only the fighters shown are fetched and all four walk in', async () => {
  const at = browser();
  at.run('showcase');
  assert.equal(at.ids['again']!.disabled, true, 'nothing to press while it loads');
  await at.scope.HadesShowcase.ready;
  assert.equal(at.ids['bar']!.value, 1);
  assert.equal(at.ids['gate']!.hidden, true);
  assert.equal(at.ids['again']!.disabled, false);
  const pictures = at.fetched.filter(name => name.endsWith('.pack'));
  assert.equal(pictures.length, 4 * 8 * 3);
  assert.deepEqual([...new Set(pictures.map(name => `${name.split('/')[0]} ${name.split('-')[2]}`))].sort(), ['arbalest red.pack', 'flail red.pack', 'gladius blue.pack', 'maul blue.pack']);
  assert.deepEqual(plain(at.scope.HadesShowcase.duel.fighters.map((f: any) => `${f.team} ${f.name} ${f.weapon}`)), ['0 Cassius heavycrossbow', '0 Drusus flail', '1 Brutus maul', '1 Varro gladius']);
  await at.play(1.2);
  assert.match(at.ids['fps']!.textContent, /^(29|30|31) fps · 0\.0 ms · step 0$/);
  assert.ok(at.ids['tags']!.children.every(tag => !tag.hidden && /translate\(\d+px, \d+px\)/.test(tag.style['transform']!)), 'every name hangs at its owner');
});

test('GIVEN a phone WHEN the page opens THEN it fetches the small pictures and unpacks only what it is about to show', async () => {
  const at = await open({ width: 390 });
  assert.ok(at.fetched.filter(name => name.endsWith('.pack')).every(name => name.endsWith('-small.pack')));
  await at.play(20);
  assert.ok(at.show.cast[0].used <= 24e6, `${at.show.cast[0].used} pixels are unpacked`);
  assert.ok(at.bitmaps.made < 20 * 90, `${at.bitmaps.made} pictures were unpacked in 20 seconds`);
  assert.equal((await open({ width: 900, dots: 1 })).fetched.every(name => !name.endsWith('.pack') || name.endsWith('-small.pack')), true, 'as does a plain small screen');
});

test('GIVEN a file that cannot be fetched WHEN the page opens THEN it says so and trying again starts the bout', async () => {
  const at = await open({ broken: 'maul/4-blows' });
  assert.match(at.ids['loading']!.textContent, /could not be loaded/);
  assert.equal(at.ids['retry']!.hidden, false);
  at.on.broken = '';
  at.ids['retry']!.click();
  await at.show.ready;
  assert.equal(at.ids['gate']!.hidden, true);
  await at.play(.2);
});

test('GIVEN a file of a fighter that fails WHEN trying again THEN the arena is not fetched twice and the bar still fills', async () => {
  const at = await open({ broken: 'maul/4-blows' }), arena = () => at.fetched.filter(name => name.startsWith('arena/')).length;
  await settle();
  const once = arena();
  at.on.broken = '';
  at.ids['retry']!.click();
  await at.show.ready;
  // The dead come only once someone has painted them.
  const files = 'dead' in at.show.arena.layout ? 7 : 6;
  assert.deepEqual([once, arena()], [files, files]);
  assert.ok(Math.abs(at.ids['bar']!.value - 1) < 1e-9);
});

test('GIVEN the lava pit WHEN a bout begins THEN nothing stands in the middle and the pit is as large as the usual arena', async () => {
  const { duel, arena } = (await open()).show;
  assert.equal(arena.alive, false, 'here without a graphics chip, on its still picture');
  assert.equal(duel.map, 'firepit');
  assert.deepEqual(plain(duel.arena), { name: 'Fire pit', a: 10.2, b: 6.9, obstacles: [] });
});

test('GIVEN a browser held at 30 pictures a second WHEN the page tries doing less THEN it goes back to everything, with its canvas as sharp as before', async () => {
  const at = await open(), wide = at.canvas.width, seen: number[] = [], widths = new Set<number>();
  await at.play(8, () => {
    if (at.show.pace.step !== seen.at(-1)) seen.push(at.show.pace.step);
    widths.add(at.canvas.width);
  });
  assert.deepEqual(seen, [0, 5, 0]);
  assert.deepEqual([...widths], [wide, Math.round(wide * .7)]);
  assert.equal(at.canvas.width, wide);
});

test('GIVEN an address with a step WHEN the page opens THEN it stays at that step and says so', async () => {
  const at = await open({ search: '?step=5' });
  await at.play(5);
  assert.equal(at.show.pace.step, 5);
  assert.match(at.ids['fps']!.textContent, / · step 5$/);
  assert.equal(at.canvas.width, Math.round(900 * 2 * .7));
});

test('GIVEN whole bouts WHEN they play THEN no fighter is ever painted by the game, blows are seen from the right distance and a new bout follows', async () => {
  const at = await open(), painted: string[] = [], seen = new Set<string>(), gaps: number[] = [], cards = at.ids['cards']!.children;
  const { get } = at.scope.HadesSprites, { step } = at.scope.HadesSim, first = at.show.duel;
  at.scope.HadesSprites.get = (...spec: unknown[]) => { painted.push(String(spec[2])); return get(...spec); };
  at.scope.HadesSim.step = (duel: any, dt: number) => {
    step(duel, dt);
    for (const e of duel.events) if (e.type === 'hit' && e.style === 'melee' && duel.fighters[e.by]?.action?.kind === 'attack') {
      const by = duel.fighters[e.by], to = duel.fighters[e.who];
      gaps.push(Math.hypot(by.x - to.x, by.y - to.y));
    }
  };
  let won = '', bent = false;
  for (let i = 0; i < 40 && at.show.duel === first; i++) await at.play(3, () => {
    names.forEach((_, who) => seen.add(at.show.showing(who)));
    bent ||= at.show.duel.fighters.some((f: any) => at.scope.HadesDraw.recoil(at.show.duel, f));
    if (at.show.duel === first && first.winner !== null) won ||= at.ids['winner']!.textContent;
  });
  assert.notEqual(at.show.duel, first, 'a new bout began by itself');
  assert.deepEqual(painted, []);
  assert.ok(!bent, 'no picture is slanted or squashed by a hit');
  assert.ok(['Cassius & Drusus', 'Brutus & Varro'].includes(won), won);
  assert.match(at.ids['score']!.textContent, /^(1 : 0|0 : 1)$/);
  assert.equal(at.ids['result']!.hidden, true);
  assert.equal(at.ids['verdict']!.textContent, 'stand over the fallen');
  assert.ok(cards.every(card => card.dataset['fallen'] === String(false)), 'and everyone is up again');
  for (const name of ['idle', 'run', 'shoot', 'strike', 'slash', 'slam', 'reel']) assert.ok(seen.has(name), `${name} was seen`);
  assert.ok(seen.has('dead') || seen.has('dead:knees'), 'and someone fell');
  gaps.sort((a, b) => a - b);
  assert.ok(gaps[gaps.length >> 1]! > 2.2, `the middle blow lands at ${gaps[gaps.length >> 1]!.toFixed(2)}`);
});

test('GIVEN a link that names the fighters WHEN it opens THEN only they are fetched and fight, and a senseless one shows the usual four', async () => {
  const at = await open({ search: '?bout=flail-flail' }), cards = at.ids['cards']!.children;
  assert.deepEqual(plain(at.show.duel.fighters.map((f: any) => `${f.team} ${f.name} ${f.weapon}`)), ['0 Drusus flail', '1 Cato flail']);
  assert.ok(at.fetched.every(name => name.startsWith('flail/') || name.startsWith('arena/')));
  assert.deepEqual(cards.map(card => [card.hidden, card.children[0]!.textContent]), [[false, 'Drusus'], [false, 'Cato'], [true, ''], [true, '']]);
  for (let i = 0; i < 40 && at.show.duel.winner === null; i++) await at.play(2);
  assert.equal(at.ids['verdict']!.textContent, 'stands over the fallen');
  for (const search of ['?bout=flail', '?bout=flail-dragon', '?bout=toString-flail']) assert.equal((await open({ search })).show.duel.fighters.length, 4);
  const red = await open({ search: '?bout=sword-flail' });
  assert.ok(red.fetched.some(name => name.startsWith('gladius/') && name.endsWith('-blue.pack')), 'a man baked in one color wears that');
});

test('GIVEN a wound that no blow of the moment dealt WHEN it is counted THEN nobody is thrown by it', async () => {
  const at = await open(), { step } = at.scope.HadesSim, [victim, , by] = at.show.duel.fighters;
  let told = false;
  at.scope.HadesSim.step = (duel: any, dt: number) => {
    step(duel, dt);
    if (told) return;
    told = true;
    Object.assign(victim, { vx: 0, vy: 0 });
    by.action = null;
    duel.events.push({ type: 'hit', who: 0, by: 2, style: 'melee', damage: 3, dirX: 1, dirY: 0 });
  };
  await at.play(.04);
  assert.ok(told && Math.abs(victim.vx) < 1, `he goes on at ${victim.vx}`);
  assert.equal(victim.stunnedUntil, 0);
});

test('GIVEN the two buttons WHEN they are pressed THEN a new bout starts at once and slow motion slows it', async () => {
  const at = await open(), first = at.show.duel;
  await at.play(1);
  const usual = first.time;
  at.ids['again']!.click();
  assert.notEqual(at.show.duel, first);
  at.ids['slow']!.click();
  assert.equal(at.ids['slow']!.attributes.get('aria-pressed'), 'true');
  await at.play(1);
  assert.ok(at.show.duel.time < usual * .4 && at.show.duel.time > 0);
  at.ids['slow']!.click();
  assert.equal(at.ids['slow']!.attributes.get('aria-pressed'), 'false');
});

/** Four fighters in a duel of our own, to put them in any situation. */
async function staged() {
  const at = await open(), moves = at.scope.HadesShowcaseMoves, { cast, duel } = at.show;
  const stage = moves.direct(duel, cast), [archer, flail, maul, sword] = duel.fighters;
  duel.time = 10;
  for (const f of duel.fighters) Object.assign(f, { x: f.team * 2.5, y: f.index % 2 * 6, vx: 0, vy: 0, action: null, dash: null, stunnedUntil: 0 });
  const look = async (f: any, anim = 'idle', progress = 0, facing = f.facing) => {
    stage.picture(f, facing, anim, null, progress);
    // A pose is there a moment after it is first asked for.
    await settle();
    await settle();
    return stage.picture(f, facing, anim, null, progress);
  };
  const attack = (f: any, kind: string, t: number, id = 1) => { f.action = { id, kind, t, windup: .3, active: .1, recover: .3 }; };
  return { ...at, moves, duel, cast, stage, archer, flail, maul, sword, look, attack };
}

test('GIVEN each attack of the game WHEN it is shown THEN it has a blow of its own, landing as its windup ends', async () => {
  const { moves, sword, maul, flail, archer, cast, attack } = await staged();
  const called = (f: any, kind: string, id = 1) => { attack(f, kind, 0, id); return moves.blowOf(f); };
  assert.deepEqual(['attack', 'alt', 'bash', 'kick'].map(kind => called(sword, kind)), ['slash', 'stab', 'shove', 'kick']);
  assert.deepEqual([called(sword, 'attack', 3), called(sword, 'kick', 2)], ['slam', 'shove']);
  assert.deepEqual(['attack', 'alt', 'kick'].map(kind => called(maul, kind)), ['slam', 'shove', 'kick']);
  assert.deepEqual(['attack', 'alt', 'bash', 'kick'].map(kind => called(flail, kind, 2)), ['strike', 'wrap', 'punch', 'punch']);
  assert.deepEqual(['attack', 'alt', 'kick'].map(kind => called(archer, kind)), ['shoot', 'shoot', 'butt']);
  archer.action = null;
  assert.equal(moves.blowOf(archer), undefined);
  const { slash } = cast[3].blows, at = (t: number) => moves.momentOf({ t, windup: .4, active: .1, recover: .3 }, slash);
  assert.deepEqual([at(0), at(.4)], [0, slash.contact]);
  assert.ok(Math.abs(at(.8) - slash.seconds) < 1e-9);
});

test('GIVEN a man further off than a lunge is made for WHEN the blow lands THEN he is carried the rest of the way, and back after it', async () => {
  const { sword, archer, flail, look, attack, cast } = await staged();
  flail.dead = true;
  Object.assign(sword, { x: 0, y: 0, facing: 0 });
  Object.assign(archer, { x: 3.1, y: .3, team: 0 });
  attack(sword, 'attack', 0);
  const off = async (t: number) => {
    sword.action.t = t;
    const { x, y, head } = await look(sword);
    const { blows, picture, frameOf } = cast[3], { times, contact, seconds } = blows.slash;
    const own = picture(0, 'slash', frameOf('slash', t < .3 ? t / .3 * contact : contact + (t - .3) / .4 * (seconds - contact)));
    assert.ok(times.length && head[1] < -1);
    return [x - own.at[0], y - own.at[1]];
  };
  assert.deepEqual(await off(0), [0, 0]);
  await off(.2);
  const [x, y] = await off(.46);
  assert.ok(x! > .45 && x! < .65, `forward ${x}`);
  assert.ok(y! > .1 && y! < .25, `and across ${y}`);
  const [last] = await off(.7);
  assert.ok(Math.abs(last!) < .1);
});

test('GIVEN a hit WHEN it comes from in front or behind, light or staggering THEN the man folds, turns, reels, is dazed and rises', async () => {
  const { stage, sword, flail, maul, archer, duel, look, attack } = await staged();
  Object.assign(sword, { facing: Math.PI });
  const says = async (f: any) => { await look(f); return stage.showing(f.index); };
  assert.equal(await says(sword), 'idle');
  attack(archer, 'attack', .3);
  assert.equal(stage.hit({ by: 0, who: 3, style: 'ranged', dirX: 1, dirY: 0 }).name, 'shoot');
  assert.equal(await says(sword), 'hurt:fold');
  stage.hit({ by: 0, who: 3, style: 'ranged', dirX: -1, dirY: 0 });
  assert.equal(await says(sword), 'hurt:turn', 'from behind he is turned');
  attack(sword, 'attack', .1);
  assert.equal(await says(sword), 'slash', 'a blow under way goes on');
  sword.action.t = .55;
  assert.equal(await says(sword), 'hurt:turn', 'but not its end');
  duel.time += .6;
  sword.action = null;
  assert.equal(await says(sword), 'idle');
  sword.stunnedUntil = duel.time + 1;
  assert.equal(await says(sword), 'reel');
  duel.time += .8;
  assert.equal(await says(sword), 'stun');
  duel.time += .3;
  assert.equal(await says(sword), 'hurt:fold', 'he straightens up');
  duel.time += .3;
  stage.guard(3);
  assert.equal(await says(sword), 'brace');
  attack(maul, 'attack', .3);
  assert.equal(stage.hit({ by: 2, who: 1, style: 'melee', dirX: -1, dirY: 0 }).name, 'slam');
  flail.dead = true;
  assert.equal(await says(flail), 'dead', 'a hammer throws him on his back');
  archer.dead = true;
  assert.equal(await says(archer), 'dead:knees', 'an old wound brings him to his knees');
  maul.action = null;
  assert.equal(stage.hit({ by: 2, who: 3, style: 'melee', dirX: 1, dirY: 0 }), undefined, 'nothing is owed to a blow already over');
});

test('GIVEN a fighter on the move WHEN he goes forward, back or dashes away THEN his feet go the way he goes', async () => {
  const { cast, sword, look, stage } = await staged(), asked: [number, string, number][] = [], { picture } = cast[3];
  cast[3].picture = (view: number, name: string, frame: number) => { asked.push([view, name, frame]); return picture(view, name, frame); };
  sword.facing = 0;
  const shown = async (anim: string, progress: number) => { await look(sword, anim, progress); return asked.at(-1); };
  sword.vx = 3;
  assert.deepEqual(await shown('run', .25), [0, 'run', 3]);
  sword.vx = -3;
  assert.deepEqual(await shown('run', .25), [0, 'run', 9], 'backing off the stride runs backward');
  Object.assign(sword, { vx: 0, vy: 3 });
  assert.deepEqual(await shown('run', 0), [2, 'run', 0], 'sideways he turns half into it');
  sword.dash = { vx: 9, vy: 0 };
  assert.deepEqual(await shown('dash', 0), [0, 'dash', 0]);
  sword.dash = { vx: -9, vy: 0 };
  assert.deepEqual(await shown('dash', 0), [0, 'dash', 8]);
  sword.dash = null;
  await look(sword, 'idle', 0, .45);
  assert.equal(asked.at(-1)![0], 0, 'a small turn does not flip him to another side');
  await look(sword, 'idle', 0, .6);
  assert.equal(asked.at(-1)![0], 2);
  assert.equal(stage.showing(3), 'idle');
});

test('GIVEN a pose that is still packed WHEN it is asked for THEN it comes a moment later with the rest of its clip, and is cut out once', async () => {
  const at = browser();
  const [man] = await at.scope.HadesShowcaseCast.load([{ fighter: 'maul', team: 'blue' }]);
  assert.equal(man.picture(0, 'slam', 0), undefined);
  assert.equal(man.picture(0, 'slam', 20), undefined, 'one it is waiting for goes to the front');
  await man.ready(0, 'slam');
  const own = man.picture(0, 'slam', 0);
  assert.ok(own.w > .5 && own.w < 5 && own.at[1] < -1, 'it stands on his feet');
  assert.equal(man.picture(0, 'slam', 0), own);
  assert.equal(at.bitmaps.made, man.marks.slam.length);
  assert.deepEqual([man.viewOf(-.1), man.viewOf(Math.PI), man.has('slam'), man.has('shoot')], [0, 8, true, false]);
  at.on.blind = true;
  await man.ready(8, 'idle');
  assert.equal(man.picture(8, 'idle', 0), undefined, 'one that will not unpack is asked for again');
  at.on.blind = false;
  await settle();
  await man.ready(8, 'idle');
  assert.ok(man.picture(8, 'idle', 0));
});

test('GIVEN more poses than there is room for WHEN they are unpacked THEN the longest unused go, and are closed once nothing can show them', async () => {
  const at = browser();
  const [man] = await at.scope.HadesShowcaseCast.load([{ fighter: 'maul', team: 'blue' }], { budget: .4 });
  await man.ready(0, 'idle');
  const old = man.picture(0, 'idle', 0);
  for (const view of [2, 4, 6]) await man.ready(view, 'run');
  assert.ok(man.used <= .4e6 && !old.gone, 'an afterimage may still show it');
  assert.equal(man.picture(0, 'idle', 0), undefined);
  await new Promise(done => setTimeout(done, 3100));
  assert.ok(old.gone && at.bitmaps.closed > 20);
});

test('GIVEN whole bouts WHEN the arena hears of them THEN every slam, wound and death reaches it, with the impact of the blow, and the fight goes as it would without it', async () => {
  const played = async (step: string) => {
    const at = await open({ search: `?step=${step}` }), { arena } = at.show, { hear } = arena, first = at.show.duel, heard: [string, number][] = [];
    arena.hear = (e: any, duel: unknown, impact?: { push: number }) => { heard.push([e.type, impact?.push ?? 0]); hear(e, duel, impact); };
    for (let i = 0; i < 60 && first.winner === null; i++) await at.play(1);
    return { heard, end: plain(first.fighters.map(({ x, y, hp }: any) => [x, y, hp])) };
  };
  const [all, less] = [await played('0'), await played('2')];
  assert.deepEqual(all.end, less.end);
  const pushes = all.heard.filter(([type]) => type === 'hit').map(([, push]) => push);
  assert.ok(Math.max(...pushes) > 1.7 && pushes.some(push => push < 1));
  assert.ok(all.heard.some(([type]) => type === 'swing') && all.heard.filter(([type]) => type === 'death').length >= 2);
});
