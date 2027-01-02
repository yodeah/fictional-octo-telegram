// The showcase's own attacks, line-ups and downloads: who uses which blow when, who fights next and what is fetched for it.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fakeCanvas } from './render-harness.ts';
import { browser, fetchedAll, open, plain } from './showcase-harness.ts';

// Everyone there are pictures of.
const everyone = ['arbalest', 'axe', 'blades', 'flail', 'gladius', 'maul'];
/** Plays until this bout is over and the next one stands. */
async function through(at: any) {
  const { duel, wits, line } = at.show;
  for (let i = 0; i < 150 && at.show.duel === duel; i++) await at.play(1);
  assert.notEqual(at.show.duel, duel, 'it came to an end');
  return { duel, past: wits.past as string[][], line, winner: duel.winner as number };
}

test('GIVEN the list of attacks WHEN it is held against the plan THEN everybody has at least four of his own, each with all it needs', async () => {
  const { lists, shared } = browser().scope.HadesShowcaseAttacks;
  assert.deepEqual(Object.keys(lists).sort(), [...everyone, 'knight', 'wizard', 'demon', 'skeleton', 'lone', 'bow', 'fists'].sort());
  for (const [fighter, own] of Object.entries<any>(lists)) {
    // Varro's blows without his shield may still speak of those he dealt with it.
    const known = fighter === 'lone' ? lists.gladius : own;
    assert.ok(Object.keys(own).filter(name => name !== shared).length >= 4, fighter);
    for (const [name, { room, around, damage, stance, hurt, falls, after = [], likes = {} }] of Object.entries<any>(own)) {
      assert.ok((room === null || around || room > 1 && room < 3.4) && damage > 0 && stance > 0, `${fighter} ${name}`);
      assert.ok(['fold', 'turn', 'rock', 'drag', 'knee'].includes(hurt) && ['back', 'knees'].includes(falls), `${fighter} ${name}`);
      assert.ok(after.every((other: string) => other in known), `${fighter} ${name} follows something he has`);
      assert.ok(Object.keys(likes).every(when => ['guarding', 'reeling', 'winding', 'far', 'near', 'pair', 'open', 'above', 'crowd'].includes(when)), `${fighter} ${name}`);
    }
  }
  const { cleave, backhand } = lists.axe;
  assert.ok(cleave.damage > backhand.damage && lists.maul.slam.damage > lists.gladius.slash.damage, 'the heavier, the harder');
});

test('GIVEN a cast with every attack WHEN ordinary bouts play THEN nobody does the same thing three times running, all show at least four kinds and either side wins', async () => {
  const at = await open({ full: true, drawn: false }), wins = [0, 0], shown = new Map<string, Set<string>>();
  let again = 0, all = 0;
  await fetchedAll(at);
  for (let bout = 0; bout < 24; bout++) {
    const { duel, past, line, winner } = await through(at);
    await fetchedAll(at);
    wins[winner]!++;
    assert.ok(duel.fighters.every((f: any) => f.dashes === 0), 'and nobody dashes');
    for (const [i, blows] of past.entries()) {
      const who = `${line[i].name} in bout ${bout}: ${blows.join()}`;
      assert.ok(blows.every((name, n) => n < 2 || name !== blows[n - 1] || name !== blows[n - 2]), who);
      assert.ok(new Set(blows.filter(name => name !== 'kick')).size >= 4, who);
      all += blows.length;
      again += blows.filter((name, n) => name === blows[n - 1]).length;
      const seen = shown.get(line[i].fighter) ?? shown.set(line[i].fighter, new Set()).get(line[i].fighter)!;
      for (const name of blows) seen.add(name);
    }
  }
  assert.ok(again < all * .08, `${again} of ${all} were done twice running`);
  assert.ok(wins.every(won => won >= 5), `${wins}`);
  assert.deepEqual([...shown.keys()].sort(), everyone);
  for (const [fighter, seen] of shown) assert.deepEqual([...seen].sort(), Object.keys(at.scope.HadesShowcaseAttacks.lists[fighter]).sort(), `${fighter} shows all he can`);
});

test('GIVEN the same bout twice WHEN it plays THEN every blow is the same again', async () => {
  const played = async () => { const at = await open({ full: true, drawn: false }); await fetchedAll(at); return plain((await through(at)).past); };
  assert.deepEqual(await played(), await played());
});

/** One against another, in a duel we lead by hand. */
async function pair(bout: string, gap: number, full = true) {
  const at = await open({ search: `?bout=${bout}`, full });
  await fetchedAll(at);
  const { duel, cast, wits } = at.show, [one, two] = duel.fighters;
  duel.time = 1;
  Object.assign(one, { x: 0, y: 0, facing: 0, target: two });
  Object.assign(two, { x: gap, y: 0, facing: Math.PI });
  const start = (by: any = one) => { by.action = { id: ++duel.nextId, t: 1 / 60, windup: .3, active: .1, recover: .3, angle: by.facing }; wits.step(0); return by.action; };
  return { at, duel, cast, wits, one, two, start, stage: at.scope.HadesShowcaseMoves.direct(duel, cast), Actions: at.scope.HadesSimActions };
}

test('GIVEN a man who shoots WHEN someone stands next to him THEN he never aims but draws the dagger, and from afar he only shoots', async () => {
  const { at, duel, one, two, start } = await pair('crossbow-sword,hammer', 6), far = new Set<string>(), close = new Set<string>();
  for (let i = 0; i < 12; i++) far.add(start().blow);
  assert.deepEqual([...far].sort(), ['shoot', 'snap']);
  const beside = duel.fighters[2];
  Object.assign(beside, { x: 0, y: 1.5 });
  for (let i = 0; i < 40; i++) {
    one.target = two;
    const a = start();
    assert.equal(a.rival, 2, 'he turns to the one beside him');
    close.add(a.blow);
  }
  assert.ok(Math.abs(one.facing - Math.PI / 2) < 1e-9);
  assert.deepEqual([...close].sort(), ['backslash', 'butt', 'dagger', 'kick', 'shove']);
  duel.time = 8;
  beside.dead = true;
  two.target = null;
  at.show.wits.step(0);
  assert.equal(two.target, null, 'he has shown enough');
});

test('GIVEN a man who shoots and is left alone WHEN the bout goes on THEN the nearest of the others goes for him', async () => {
  const { duel, wits, one, two } = await pair('crossbow-sword', 6);
  two.target = null;
  duel.time = 5;
  wits.step(0);
  assert.equal(two.target, null);
  duel.time = 7;
  wits.step(0);
  assert.equal(two.target, one);
  two.dead = true;
  wits.step(0);
});

test('GIVEN only the pictures of old WHEN an attack begins THEN only blows with pictures are used, and the clip sets their time', async () => {
  const { at, cast, one, start, two } = await pair('flail-hammer', 2.5, false), used = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const a = start(), { contact, seconds } = cast[0].blows[a.blow];
    used.add(a.blow);
    assert.deepEqual([a.windup, Math.abs(a.windup + a.active + a.recover - seconds) < 1e-9], [contact, true]);
  }
  const baked = Object.keys(at.scope.HadesShowcaseAttacks.lists.flail).filter(name => cast[0].has(name));
  assert.deepEqual([...used].sort(), baked.sort());
  two.dead = true;
  assert.equal(start().blow, undefined, 'there is nobody left to hit');
  assert.equal(one.action.windup, .3);
});

test('GIVEN someone too far off for any blow WHEN an attack begins anyway THEN the one that reaches farthest is used', async () => {
  const { start } = await pair('sword-hammer', 7);
  assert.equal(start().blow, 'stab');
});

test('GIVEN a leap WHEN it winds up THEN it carries her to where the blow is drawn for, and no nearer', async () => {
  const { duel, wits, one, two, cast } = await pair('blades-hammer', 4.2), { contact } = cast[0].blows.leap;
  one.action = { id: 99, blow: 'leap', t: 0, windup: contact, active: .1, recover: .4, angle: 0, rival: 1, room: 2.4, leap: 2, back: 0 };
  while (one.action.t < contact) { one.action.t += 1 / 60; wits.step(1 / 60); }
  assert.ok(Math.abs(two.x - one.x - 2.4) < .02, `she lands ${(two.x - one.x).toFixed(2)} from him`);
  const landed = one.x;
  for (let i = 0; i < 5; i++) { one.action.t += 1 / 60; wits.step(1 / 60); }
  assert.equal(one.x, landed);
  one.action.leap = 1;
  duel.time = 2;
  one.stunnedUntil = 3;
  one.action.t = .2;
  wits.step(1 / 60);
  assert.equal(one.x, landed, 'and a stunned one goes nowhere');
});

test('GIVEN a dagger drawn on a man who stands too close WHEN it winds up THEN he gives ground to where the stab is drawn for, and stays there', async () => {
  const { wits, one, two } = await pair('crossbow-hammer', 1.6), a = one.action = { id: 99, blow: 'dagger', t: 0, windup: .3, active: .1, recover: .35, angle: 0, rival: 1, room: 2.6, leap: .4, back: 1.3 };
  while (a.t < .3) { a.t += 1 / 60; wits.step(1 / 60); }
  assert.ok(Math.abs(two.x - one.x - 2.6) < .02 && a.leap === .4, `he stabs from ${(two.x - one.x).toFixed(2)}`);
});

test('GIVEN a blow with a second half WHEN its moment comes THEN it lands once more, with numbers and a wound of its own', async () => {
  const { at, duel, wits, one, two, stage, cast } = await pair('blades-hammer', 2.4), { again, contact } = cast[0].blows.lunge;
  assert.ok(again > contact);
  one.action = { id: 99, blow: 'lunge', weapon: 'blades:lunge', alt: true, kind: 'attack', shape: 'thrust', t: again - .01, windup: contact, active: .1, recover: .4, angle: 0, reach: 3, spread: 1.1, fatigue: 1, rival: 1, room: 2.9, again, leap: 0, struck: new Set([1]) };
  duel.events.length = 0;
  wits.step(1 / 60);
  assert.equal(duel.events.length, 0);
  assert.equal(stage.hit({ by: 0, who: 1, style: 'melee', dirX: 1, dirY: 0 }).line.hurt, 'fold');
  for (let i = 0; i < 12; i++) { one.action.t += 1 / 60; wits.step(1 / 60); }
  const hits = duel.events.filter((e: any) => e.type === 'hit' || e.type === 'block');
  assert.equal(hits.length, 1);
  assert.equal(one.action.weapon, 'blades:lunge+');
  assert.equal(stage.hit({ by: 0, who: 1, style: 'melee', dirX: 1, dirY: 0 }).line.hurt, 'turn');
  assert.ok(at.scope.HadesData.weapons['blades:lunge+'].alt.damage < at.scope.HadesData.weapons['blades:lunge'].alt.damage);
  assert.ok(two.hp <= two.maxHP);
});

test('GIVEN blows that haul, drop or lift a man WHEN they land THEN he shows it, is held that long and his shadow stays on the floor', async () => {
  const { at, duel, stage, one, two } = await pair('blades-hammer', 2);
  const strike = (blow: string) => { one.action = { blow, t: .4, windup: .3, active: .1, recover: .3 }; return stage.hit({ by: 0, who: 1, style: 'melee', dirX: 1, dirY: 0 }); };
  const look = async () => { stage.picture(two, two.facing, 'idle', null, 0); await fetchedAll(at); return stage.picture(two, two.facing, 'idle', null, 0); };
  const { down } = strike('sweep');
  assert.ok(Math.abs(down - .74) < 1e-9);
  two.stunnedUntil = duel.time + 1.2;
  await look();
  assert.equal(stage.showing(1), 'hurt:knee', 'he goes down on his knee before he reels');
  duel.time += .9;
  await look();
  assert.equal(stage.showing(1), 'reel');
  // Lifted by the hammer: up, over the top and down again.
  const hammer = await pair('hammer-blades', 2), { duel: bout, stage: view, one: brute, two: thrown } = hammer;
  brute.action = { blow: 'up', t: .6, windup: .5, active: .1, recover: .6 };
  const lifted = view.hit({ by: 0, who: 1, style: 'melee', dirX: 1, dirY: 0 }), from = bout.time;
  assert.ok(lifted.down > .8 && lifted.down < 1.3);
  thrown.stunnedUntil = from + lifted.down;
  const heights: number[] = [];
  for (const t of [.02, .2, .43, .7, .95]) {
    bout.time = from + t;
    view.picture(thrown, thrown.facing, 'idle', null, 0);
    await fetchedAll(at);
    const image = view.picture(thrown, thrown.facing, 'idle', null, 0);
    heights.push(image.air);
    assert.ok(Math.abs(image.y - (image.at[1] - image.air)) < 1e-9, 'the picture is raised, not bent');
    assert.ok(image.unbent);
  }
  assert.ok(heights[0]! < heights[1]! && heights[1]! < heights[2]! && heights[2]! > heights[3]! && heights[2]! > .6, `${heights}`);
  assert.equal(heights[4], 0);
});

test('GIVEN someone in the air WHEN the arena is drawn THEN only the body rises and the shadow is drawn where it was', async () => {
  const at = await open(), { duel } = at.show, { trace } = at;
  const drawn = (air: number) => {
    const image = Object.assign(fakeCanvas(trace), { width: 200, height: 180 });
    const sprite = { image, unbent: true, x: -1, y: -2 - air, w: 2, h: 2, air, head: [0, -2] };
    trace.log = [];
    at.scope.HadesRender.draw(duel, 0, { rigs: duel.fighters.map(() => 'original'), fighterSprite: () => sprite });
    return trace.log.filter(entry => entry.includes('drawImage'));
  };
  drawn(0);
  const [low, high] = [drawn(0), drawn(1)], moved = low.filter((entry, i) => entry.replace(/^.*?drawImage/, '').split(',').slice(1).join() !== high[i]!.replace(/^.*?drawImage/, '').split(',').slice(1).join());
  assert.equal(low.length, high.length);
  assert.equal(moved.length, duel.fighters.length, 'four bodies and none of the four shadows');
});

test('GIVEN a guard for each kind of blow WHEN one is warded off THEN he shows that one, and who has none the plain one', async () => {
  const { at, duel, stage, one, two } = await pair('sword-hammer', 2.4), { guardFor } = at.scope.HadesShowcaseAttacks;
  const shows = async (f: any) => { stage.picture(f, f.facing, 'idle', null, 0); await fetchedAll(at); stage.picture(f, f.facing, 'idle', null, 0); return stage.showing(f.index); };
  const met = (blow: string) => { two.action = { blow, struck: new Set([0]) }; return guardFor(duel, { who: 0, dirX: -1, dirY: 0 }); };
  assert.deepEqual([met('slam'), met('jab'), met('kick')], ['high', 'deflect', undefined]);
  two.action = null;
  assert.equal(guardFor(duel, { who: 0, dirX: -1, dirY: 0 }), 'deflect', 'a bolt');
  stage.guard(0, 'high');
  assert.equal(await shows(one), 'brace:high');
  assert.ok(stage.guarding(0));
  // As long in 3D as in pictures, whatever their clips: the bout is the same in both.
  duel.time += .43;
  assert.ok(!stage.guarding(0));
  stage.guard(1, 'duck');
  assert.equal(await shows(two), 'brace', 'a man with a hammer does not duck');
});

test('GIVEN someone quick WHEN a high blow comes THEN she ducks some of them, never a low one, and is safe while it passes', async () => {
  const { duel, wits, one, two } = await pair('blades-hammer', 2.4);
  let ducked = 0;
  const comes = (blow: string, i: number) => {
    two.action = { id: 1000 + i, blow, rival: 0, shape: 'arc', t: .25, windup: .3, active: .1, recover: .4 };
    const who = wits.step(0);
    assert.equal(wits.step(0).length, 0, 'she thinks about each only once');
    return who.length;
  };
  for (let i = 0; i < 100; i++) ducked += comes('slam', i);
  assert.ok(ducked > 8 && ducked < 45, `${ducked} of 100`);
  assert.ok(one.safeUntil > duel.time);
  two.action = null;
  Object.assign(two, { action: { id: 5000, blow: 'slam', rival: 0, shape: 'arc', t: .1, windup: .3, active: .1, recover: .4 } });
  assert.equal(wits.step(0).length, 0, 'it is not close yet');
  const twins = await pair('blades-blades', 2);
  for (let i = 0; i < 40; i++) {
    twins.two.action = { id: 1000 + i, blow: 'sweep', rival: 0, shape: 'arc', t: .25, windup: .3, active: .1, recover: .4 };
    assert.equal(twins.wits.step(0).length, 0, 'nobody ducks under a sweep');
  }
});

test('GIVEN an address or none WHEN the fighters are lined up THEN every pairing comes round, only in colors they were baked in', () => {
  const { men, sidesOf, lineOf, roster, USUAL } = browser().scope.HadesShowcaseLineup, both = ['red', 'blue'];
  const all = Object.fromEntries(everyone.map(name => [name, both])), four = { arbalest: both, flail: both, gladius: ['blue'], maul: ['blue'] };
  const turns = roster(all, null), friends = new Map<string, number>(), met = new Set<string>();
  assert.deepEqual(plain(turns.next()), plain(USUAL));
  for (let i = 1; i < 45; i++) {
    const [red, blue] = plain(turns.next()) as [string[], string[]];
    assert.equal(new Set([...red, ...blue]).size, 4);
    for (const side of [red, blue]) friends.set(side.sort().join(), (friends.get(side.join()) ?? 0) + 1);
    met.add([red.join(), blue.join()].sort().join('-'));
  }
  assert.equal(friends.size, 15, 'everyone stands beside everyone');
  assert.ok(Math.max(...friends.values()) - Math.min(...friends.values()) <= 3, [...friends.values()].join());
  assert.ok(met.size >= 40, `${met.size} of 45 line-ups`);
  const trio = roster(all, null, [1, 3]), alone = new Set<string>();
  assert.equal(trio.pairings.length, 60);
  for (let i = 0; i < 12; i++) {
    const [red, blue] = plain(trio.next()) as [string[], string[]];
    assert.deepEqual([red.length, blue.length, new Set([...red, ...blue]).size], [1, 3, 4]);
    alone.add(red[0]!);
  }
  assert.equal(alone.size, 6, 'everyone stands alone at some time');
  const crowd = roster(all, null, [4, 4]), [reds, blues] = plain(crowd.next()) as [string[], string[]];
  assert.deepEqual([crowd.pairings.length, new Set(reds).size, new Set(blues).size], [0, 4, 4], 'six are too few for eight places: some meet their own like');
  assert.deepEqual(plain(roster({}, null, [1, 3]).next()), plain(USUAL), 'nobody there at all: the usual four');
  const old = roster(four, null);
  for (let i = 0; i < 4; i++) assert.deepEqual(plain(old.next()), [['crossbow', 'flail'], ['hammer', 'sword']], 'two have no red yet');
  assert.deepEqual(plain(roster({}, null).next()), plain(roster({}, null).next()));
  const none = roster({}, null);
  none.next();
  assert.deepEqual(plain(none.next()), plain(USUAL));
  assert.deepEqual(plain(roster(all, sidesOf('axe-blades')).next()), [['axe'], ['blades']]);
  assert.deepEqual(plain(roster(four, sidesOf('axe-blades')).next()), plain(USUAL), 'nobody has painted them yet');
  assert.deepEqual([sidesOf(undefined), sidesOf('axe'), sidesOf('axe-dragon')], [null, null, null]);
  assert.deepEqual(plain(sidesOf('axe-sword,sword,flail,blades,hammer,crossbow')), [['axe'], ['sword', 'flail', 'blades', 'hammer']], 'four a side, nobody twice');
  assert.deepEqual(plain(lineOf([['axe', 'axe'], ['blades']]).map((one: any) => `${one.name} ${one.color}`)), ['Astrid red', 'Sigrun red', 'Kalypso blue']);
  assert.deepEqual(plain(lineOf([['axe'], ['blades']]).map((one: any) => one.hp)), [men.axe.alone, men.blades.alone], 'one against one has a health of its own');
  assert.equal(lineOf([['axe', 'axe'], ['blades']])[2].hp, men.blades.hp);
  assert.deepEqual([men.axe.weapon, men.axe.shield, men.blades.weapon, men.blades.shield], ['axe', 'round', 'sword', 'none']);
});

test('GIVEN the folders of pictures WHEN the page asks who there is THEN the list names each with the colors of its index', () => {
  const folder = new URL('../public/sprites/showcase/', import.meta.url);
  const list = JSON.parse(readFileSync(new URL('cast.json', folder), 'utf8'));
  for (const [fighter, teams] of Object.entries(list)) assert.deepEqual(teams, JSON.parse(readFileSync(new URL(`${fighter}/index.json`, folder), 'utf8')).teams, fighter);
  assert.ok(Object.keys(list).every(fighter => readdirSync(folder).includes(fighter)));
});

test('GIVEN a bout that runs WHEN the rest is fetched THEN the rare attacks come first and the next four after them, and the page is named after who fights', async () => {
  const at = await open({ full: true });
  const packs = () => at.fetched.filter(name => name.endsWith('.pack'));
  assert.ok(at.show.cast[0].loaded('shoot') && !at.show.cast[0].has('slash'));
  assert.equal(at.scope.document.title, 'Cassius & Drusus against Brutus & Varro · Ash & Obol');
  await fetchedAll(at);
  assert.ok(at.show.cast[0].loaded('dagger'));
  const firstRare = packs().findIndex(name => name.includes('-more')), lastMain = packs().findIndex(name => /^(axe|blades)/.test(name));
  assert.ok(packs().slice(0, firstRare).every(name => !name.includes('-more')) && firstRare === 4 * 8 * 3 && lastMain >= firstRare + 4 * 8, `${firstRare} ${lastMain}`);
  assert.ok(at.show.coming, 'the next four wait');
  const old = at.show.cast[0], coming = at.show.coming.line.map((one: any) => one.name);
  at.ids['again']!.click();
  at.ids['again']!.click();
  await fetchedAll(at);
  assert.deepEqual(plain(at.show.line.map((one: any) => one.name)), plain(coming));
  assert.deepEqual(at.ids['cards']!.children.filter(card => !card.hidden).map(card => card.children[0]!.textContent), plain(coming));
  assert.ok(coming.every((name: string) => at.scope.document.title.includes(name)));
  assert.match(at.ids['about']!.content, /lava/);
  assert.ok(!at.show.cast.includes(old));
  await at.play(1);
});

test('GIVEN a crowd of words over the fight WHEN it is drawn THEN each man keeps only the loudest, and all his numbers, and a critical blow says so before all else', async () => {
  const at = await open(), { state } = at.scope.HadesDraw;
  const word = (who: number, text: string, size: number) => ({ who, text, size, tag: text === '12' ? 'CRITICAL' : '', x: 0, y: 0, color: '#fff', age: 0, life: 9 });
  state.floaters = [word(0, 'STAGGERED', 1.4), word(0, '12', 1), word(0, 'BLOCK', .7), word(1, 'DODGE', .5), word(1, 'BLOCK', .7), word(2, '12', 1), word(3, 'STAGGERED', 1.4), word(3, '9', 1)];
  await at.play(.04);
  assert.deepEqual(plain(state.floaters.map((f: any) => [f.who, f.text, f.tag])), [[0, '12', 'CRITICAL'], [1, 'BLOCK', ''], [2, '12', 'CRITICAL'], [3, 'STAGGERED', ''], [3, '9', '']]);
});

test('GIVEN fighters close together WHEN they are not striking THEN friends step apart', async () => {
  const at = await open(), [a, b] = at.show.duel.fighters;
  Object.assign(a, { x: -5, y: 0, readyAt: 99 });
  Object.assign(b, { x: -5, y: .1, readyAt: 99 });
  await at.play(1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1.2, `${Math.hypot(a.x - b.x, a.y - b.y)}`);
});
