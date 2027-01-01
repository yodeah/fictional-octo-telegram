// How the showcase gets its pictures: what comes first, what a bout may do before all of it is there, when the large ones take
// over and how much of it is kept. And the marks at the fighters' feet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, chip, fetchedAll, open, plain, settle } from './showcase-harness.ts';

const breathe = async () => { for (let i = 0; i < 40; i++) await settle(); };
const packsOf = (at: { fetched: string[] }) => at.fetched.filter(name => name.endsWith('.pack'));

test('GIVEN men whose blows are still on their way WHEN the bout begins THEN they walk about, nobody strikes or is hurt, and they fight once all is there', async () => {
  const at = browser({ broken: '-blows-' });
  at.run('showcase');
  await at.scope.HadesShowcase.ready;
  const { show } = { show: at.scope.HadesShowcase }, { duel } = show, was = plain(duel.fighters.map(({ x, y }: any) => [x, y])), seen = new Set<string>();
  await at.play(6, () => {
    assert.ok(duel.fighters.every((f: any) => !f.action && f.hp === f.maxHP));
    for (let i = 0; i < 4; i++) seen.add(show.showing(i));
  });
  assert.ok(duel.fighters.every((f: any, i: number) => Math.hypot(f.x - was[i][0], f.y - was[i][1]) > .5), 'they do not just stand there');
  assert.deepEqual([...seen].sort(), ['idle', 'run']);
  assert.equal(at.ids['late']!.hidden, false);
  at.on.broken = '';
  for (let i = 0; i < 12 && !duel.fighters.some((f: any) => f.hp < f.maxHP); i++) await at.play(1);
  assert.equal(at.ids['late']!.hidden, true, 'the weapons were asked for again and came');
  assert.ok(duel.fighters.some((f: any) => f.hp < f.maxHP), 'and then they fight');
});

test('GIVEN a blow without a picture WHEN he is asked how he looks THEN he stands, and is never missing', async () => {
  const at = await open(), { cast, duel } = at.show, stage = at.scope.HadesShowcaseMoves.direct(duel, [...cast.slice(0, 3), { ...cast[3], loaded: (name: string) => name === 'idle' }]);
  const sword = duel.fighters[3];
  sword.action = { blow: 'slash', t: .1, windup: .3, active: .1, recover: .3 };
  stage.picture(sword, 0, 'idle', null, 0);
  await breathe();
  assert.ok(stage.picture(sword, 0, 'idle', null, 0));
  assert.equal(stage.showing(3), 'idle');
});

test('GIVEN a large screen WHEN the bout runs THEN each man in turn is swapped to his large pictures, as big and in the same place as before', async () => {
  const at = await open(), { cast } = at.show, turns: string[] = [], man = cast[3];
  assert.deepEqual(plain(cast.map((clips: any) => clips.sharp)), [false, false, false, false]);
  await man.ready(8, 'idle');
  const { image, ...small } = man.picture(8, 'idle', 0), before = at.show.hall.held;
  for (let i = 0; i < 3000 && !cast[3].sharp; i++) {
    const now = cast.map((clips: any) => +clips.sharp).join('');
    if (now !== turns.at(-1)) turns.push(now);
    await settle();
  }
  assert.deepEqual(turns, ['0000', '1000', '1100', '1110']);
  assert.equal(man.picture(8, 'idle', 0).image, image, 'the small one stands in while the large one is unpacked');
  await man.ready(8, 'idle');
  const { image: large, ...sharp } = man.picture(8, 'idle', 0);
  assert.notEqual(large, image);
  assert.deepEqual(plain(sharp), plain(small));
  assert.equal(man.picture(0, 'stab', 0), undefined, 'what was never unpacked small has nothing to stand in');
  await fetchedAll(at);
  const names = packsOf(at), firstLarge = names.findIndex(name => !name.endsWith('-small.pack')), next = names.findIndex((name, i) => i > firstLarge && name.endsWith('-small.pack'));
  assert.ok(firstLarge > 90 && next === firstLarge * 2, `large from ${firstLarge}, the next four from ${next}`);
  assert.ok(names.slice(next, next + 8).every(name => name.endsWith('-small.pack')) && at.show.coming.cast.every((clips: any) => clips.sharp), 'they too come small first');
  assert.equal(new Set(names).size, names.length, 'nothing is fetched twice');
  assert.ok(at.show.hall.held > before);
});

test('GIVEN a phone WHEN ten bouts have been watched THEN it never holds more than the packs of two bouts, under 90 MB, nor more open pictures than allowed', async () => {
  const at = await open({ width: 390, drawn: false }), told: number[] = [];
  for (let bout = 0; bout < 10; bout++) {
    const { line } = at.show;
    await fetchedAll(at);
    assert.ok(at.show.coming && at.show.line === line);
    told.push(at.show.hall.held);
    assert.ok(at.show.cast[0].used <= 24e6);
    at.ids['again']!.click();
    await breathe();
    assert.notEqual(at.show.line, line, 'the next four are in the ring');
  }
  assert.ok(packsOf(at).every(name => name.endsWith('-small.pack')));
  assert.ok(Math.max(...told) < 90e6 && Math.min(...told) > 10e6, `${told.map(bytes => Math.round(bytes / 1e6))} MB`);
});

test('GIVEN fighters who left WHEN the next ones walk in THEN their open pictures are closed and what they were waiting for is let go', async () => {
  const at = browser(), hall = at.scope.HadesShowcaseCast.hall({ budget: 5 }), one = { fighter: 'maul', team: 'blue' };
  const [man] = await hall.load([one]);
  await hall.arm([one]);
  await man.ready(0, 'idle');
  assert.ok(man.here(0, 'idle') && man.used > 0);
  const before = at.bitmaps.made, waiting = man.ready(0, 'slam');
  man.leave();
  await waiting;
  await breathe();
  assert.equal(man.used, 0);
  assert.ok(at.bitmaps.made - before <= 6 && at.bitmaps.closed === at.bitmaps.made - before, 'those just being unpacked are closed at once');
  assert.ok(!man.here(0, 'idle'));
  const files = () => at.fetched.length, was = files();
  await hall.load([one]);
  await hall.sharpen(one);
  await hall.sharpen(one);
  assert.equal(files(), was + 32, 'he is still there, and gets his large pictures once');
  hall.keep([one], [{ fighter: 'flail', team: 'red' }]);
  await hall.arm([one]);
  assert.equal(files(), was + 32);
  hall.keep([{ fighter: 'flail', team: 'red' }]);
  assert.equal(hall.held, 0);
  await hall.load([one]);
  assert.equal(files(), was + 32 + 9, 'and now he has to be fetched again');
  const late = hall.arm([one]).catch((error: Error) => error.message);
  hall.keep();
  assert.equal(await late, 'He has left');
  assert.ok(files() <= was + 32 + 9 + 6, 'nothing more is asked for him');
});

test('GIVEN a connection that fails while they fight WHEN the rest is fetched THEN it is tried twice, nobody is told and the same four fight again', async () => {
  const at = await open({ full: true, broken: '-more' });
  await fetchedAll(at);
  assert.equal(at.fetched.filter(name => name === 'maul/0-more-blue-small.pack').length, 2);
  assert.ok(!at.show.cast[2].loaded('side') && !at.show.cast[2].loaded('nothing') && !at.show.cast[2].sharp);
  const cut = await open({ full: true, width: 390 });
  cut.on.broken = 'showcase/';
  cut.ids['again']!.click();
  await fetchedAll(cut);
  assert.equal(cut.show.coming, undefined);
  const { line } = cut.show, first = cut.show.duel;
  cut.on.broken = '';
  cut.ids['again']!.click();
  await fetchedAll(cut);
  assert.notEqual(cut.show.duel, first);
  assert.equal(cut.show.line, line, 'the same four');
  assert.ok(cut.show.coming, 'and the others are there for the one after');
});

test('GIVEN four men on the sand WHEN they are marked THEN life and name lie at the feet of each, a loss is seen to drain, and the dead fade out', () => {
  const at = browser(), said: string[] = [], arcs: [string, number][] = [];
  const f = (index: number, x: number, y: number, more = {}) => ({ index, x, y, hp: 100, maxHP: 100, team: index % 2, name: ['Cassius', 'Brutus', 'Drusus', 'Varro'][index], dead: false, ...more });
  let duel = { fighters: [f(0, 0, 0), f(1, 0, .1), f(2, 5, 2), f(3, -5, 2)] as any[] };
  const ctx: any = { beginPath() {}, stroke() {}, strokeText() {}, fillText: (name: string) => said.push(name), ellipse: (_x: number, _y: number, _a: number, _b: number, _c: number, from: number, to: number) => arcs.push([ctx.strokeStyle, from - to]) };
  const marks = at.scope.HadesShowcaseFeet.mark(() => duel), draw = (clock: number) => { said.length = arcs.length = 0; marks.draw(ctx, { scale: 40, clock }); };
  draw(1);
  assert.deepEqual([...said].sort(), ['Brutus', 'Drusus', 'Varro'], 'of two names that would cross, only the nearer one is written');
  assert.ok(marks.depth < -20, 'under everybody');
  duel.fighters[2].hp = 50;
  draw(1.05);
  const [lost, left] = arcs.slice(2, 4) as [[string, number], [string, number]];
  assert.ok(lost[1] > left[1] * 1.8 && lost[0] !== left[0], 'what he has just lost is still pale');
  for (let i = 0; i < 40; i++) draw(1.1 + i * .05);
  assert.ok(Math.abs(arcs[2]![1] - arcs[3]![1]) < 1e-9, 'then it is gone');
  duel.fighters[2].dead = true;
  draw(4);
  assert.ok(ctx.globalAlpha === 1 && said.includes('Drusus'), 'he fades');
  for (let i = 0; i < 12; i++) draw(4 + i * .05);
  assert.ok(!said.includes('Drusus'));
  duel = { fighters: [f(0, 0, 0)] };
  draw(9);
  assert.deepEqual([said, arcs.length], [['Cassius'], 4], 'and a new bout starts with full lives');
});

test('GIVEN the showcase WHEN it is drawn THEN no bar hangs over a head and the marks lie on the floor', async () => {
  const at = await open(), { bars } = at.scope.HadesDraw;
  await at.play(.5);
  assert.equal(bars.size, 0);
  assert.ok(at.show.arena.stage.pieces.some((piece: any) => piece.depth === -99));
});

test('GIVEN a lunge that is broken off WHEN he reels or falls THEN his body starts from where it was, gives way back slowly, and a dead man stays there', async () => {
  const at = await open(), { cast, duel } = at.show, stage = at.scope.HadesShowcaseMoves.direct(duel, cast), [, , , sword] = duel.fighters, [archer] = duel.fighters;
  duel.time = 10;
  Object.assign(sword, { x: 0, y: 0, facing: 0, vx: 0, vy: 0, dash: null });
  Object.assign(archer, { x: 3.2, y: 0 });
  duel.fighters[1].dead = true;
  const look = async () => { stage.picture(sword, 0, 'idle', null, 0); await breathe(); return stage.picture(sword, 0, 'idle', null, 0); };
  const place = async () => { const { x, at: own } = await look(); return x - own[0]; };
  sword.action = { blow: 'slash', t: .1, windup: .3, active: .1, recover: .3 };
  assert.ok(Math.abs(await place()) < .2);
  sword.action.t = .45;
  const out = await place(), [body] = stage.shift(3);
  assert.ok(out > .4 && body > out + .3, `carried ${out}, his hips at ${body}`);
  assert.ok(Math.abs(await place() - (out - body)) < 1e-9, 'whoever draws him has moved him there, so the picture is moved back');
  Object.assign(sword, { action: null, stunnedUntil: 12 });
  const reeling = async () => { await look(); return stage.shift(3)[0]; };
  await look();
  const first = await reeling();
  duel.time += .15;
  const later = await reeling();
  duel.time += .4;
  // The reel has a step back of its own, which is no part of the way he gives back.
  const givenBack = later - cast[3].marks.reel[cast[3].frameOf('reel', .15)][0];
  assert.ok(first > body * .8 && later < first * .6 && givenBack > .25, `${body} ${first} ${givenBack}`);
  assert.ok(Math.abs(await reeling()) < .45);
  sword.stunnedUntil = 0;
  sword.action = { blow: 'slash', t: .45, windup: .3, active: .1, recover: .3 };
  await look();
  duel.time += 1;
  await look();
  sword.dead = true;
  await look();
  const [fell] = stage.shift(3);
  duel.time += 3;
  await look();
  assert.ok(fell > .4 && stage.shift(3)[0] === fell, `${fell} ${stage.shift(3)}`);
});

test('GIVEN a bout that is drawn WHEN a picture is done THEN everyone is back in his place with his blow as it was', async () => {
  const at = await open(), { duel } = at.show, { draw } = at.scope.HadesRender, marked = new Set<string>();
  let moved = 0;
  at.scope.HadesRender.draw = (...all: unknown[]) => {
    for (const f of duel.fighters) if (f.action) marked.add(`${f.action.shape} ${f.action.spread}`);
    const [before] = duel.fighters.map((f: any) => f.x);
    draw(...all);
    assert.equal(duel.fighters[0].x, before);
    moved++;
  };
  await at.play(6, () => { for (const f of duel.fighters) if (f.action?.blow) assert.ok(f.action.shape !== 'shot' && (f.action.spread !== undefined || f.action.room === null)); });
  assert.deepEqual([...marked], ['shot undefined'], 'the game marks no ground for them');
  assert.ok(moved > 100);
});

test('GIVEN a 3D bout WHEN the arena link is followed THEN Skull Gate loads its own geometry and shares the fire and crowd', async () => {
  const search = '?view=3d&bout=sword-axe';
  const base = await open({ search, gl: chip().gl });
  const link = base.ids['map']!;
  assert.equal(link.hidden, false);
  assert.equal(link.textContent, 'Skull Gate');
  const gate = await open({ search: link.href, gl: chip().gl });
  assert.equal(gate.ids['map']!.href, search);
  assert.equal(gate.ids['map']!.textContent, 'Fire pit');
  assert.equal(gate.show.hall.solid, true);
  assert.equal(gate.show.arena.layout.grates.length, 4);
  assert.deepEqual(gate.fetched.filter(name => name.startsWith('arena/')).sort(), [
    'arena/dead.webp', 'arena/flames.webp', 'arena/lava.webp', 'arena/skull/arena.json',
    'arena/skull/beyond.webp', 'arena/skull/floor.webp', 'arena/skull/flow.webp', 'arena/skull/pieces.webp'
  ]);
});
