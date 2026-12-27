// The last moment of a windup: the weapon comes down over a few pictures and lands with the hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, type Duel } from './render-harness.ts';
import { spritePage } from './sprite-harness.ts';
import type { SpriteSpec } from '../src/adapters/arena.ts';

const { data, sprites, painter } = spritePage();
const varro = { team: 0, kit: 'murmillo', armor: 'leather', weapon: 'gladius', spare: 'pilum', shield: null, cracks: 0, frozen: false };
const TICK = 1 / 60;
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

/** Where the point of a weapon is, frame by frame, from a while before its blow to the contact. */
function descent(weapon: string, shape: string, windup: number): { release: number; steps: number[] } {
  const release: number = sprites.releaseTime(weapon, shape, windup);
  const tip = (anim: string, progress: number) => {
    const last = sprites.frames[anim] - 1;
    const { j } = sprites.rig({ ...varro, weapon }, 0, anim, shape, Math.round(progress * last) / last);
    return j.handR.map((v: number, i: number) => v + j.aim[i] * sprites.weaponLength[weapon]);
  };
  const points: number[][] = [];
  // Half a tick off, as an attack begins anywhere between two frames.
  for (let left = release - TICK / 2 + TICK; left > 0; left -= TICK) {
    points.push(left >= release ? tip('windup', 1) : tip('release', 1 - left / release));
  }
  points.push(tip('active', 0));
  return { release, steps: points.slice(1).map((p, i) => apart(p, points[i]!)) };
}

test('GIVEN every melee weapon and its second attack WHEN the blow comes THEN the point travels in every frame of the release', () => {
  for (const [weapon, w] of Object.entries<any>(data.weapons)) {
    if (w.style !== 'melee') continue;
    for (const attack of [w, { ...w, ...w.alt }]) {
      const { release, steps } = descent(weapon, attack.shape, attack.windup), whole = steps.reduce((a, b) => a + b, 0);
      assert.ok(release >= .049 && release <= attack.windup * .35 + 1e-9, `${weapon} ${attack.name} ${release}`);
      assert.ok(steps.every(step => step > .02), `${weapon} ${attack.name} stands still: ${steps}`);
      assert.ok(Math.max(...steps) < whole * .6, `${weapon} ${attack.name} jumps: ${steps}`);
    }
  }
});

test('GIVEN weapons of different weight WHEN they come down THEN the heavier one takes longer', () => {
  const time = (weapon: string, shape = 'arc', windup = 1) => sprites.releaseTime(weapon, shape, windup);
  assert.ok(time('maul', 'slam') > time('axe') && time('axe') > time('sword'));
  assert.equal(time('maul', 'kick'), time('sword', 'bash'), 'a kick or a bash is no heavier with a maul in hand');
  assert.equal(time('maul', 'slam', .1), .1 * .35, 'a quickened blow still loads first');
  for (const shape of ['bolt', 'nova', 'self']) assert.equal(time('staff', shape), 0, shape);
});

test('GIVEN a thrower or slinger who kicks WHEN the leg goes out THEN the weapon stays in the carrying hand', () => {
  for (const weapon of ['pilum', 'sling']) {
    const hand = (anim: string, t: number) => sprites.rig({ ...varro, weapon }, 0, anim, 'kick', t).j.handR;
    assert.ok(apart(hand('windup', 1), hand('release', 0)) < .1, weapon);
    assert.ok(apart(hand('release', 1), hand('active', 0)) < .15, weapon);
  }
});

test('GIVEN a flail WHEN it is released THEN the chain straightens from where the windup left it', () => {
  const fling = (anim: string, t: number) => painter.posture('flail', anim, 'arc', t).fling;
  assert.ok(Math.abs(fling('windup', 1) - fling('release', 0)) < 1e-9);
  assert.equal(fling('release', 1), fling('active', 0));
});

/** The pictures of A that are asked for at a moment of its attack. */
function asked(action: object, options: { distance?: number; monster?: string; fighterSprite?: unknown } = {}) {
  const page = renderPage();
  const duel: Duel = page.sim.createBattle([{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }], 1, 'temple');
  const [a, b] = duel.fighters;
  Object.assign(a!, { x: 0, y: 0, facing: 0, action: { id: 1, kind: 'attack', shape: 'arc', weapon: 'sword', windup: .4, active: .1, recover: .3, t: 0, reach: 2, ...action } });
  if (options.monster) a!.kit = { ...a!.kit, monster: options.monster };
  Object.assign(b!, { x: options.distance ?? 1.5, y: 0 });
  const poses = (t: number) => {
    a!.action.t = t;
    page.trace.log = [];
    page.render.draw(duel, 0, { fighterSprite: options.fighterSprite });
    return page.trace.log.filter(e => e.startsWith('sprites.get(') && /"(windup|release|active)"/.test(e))
      .map(e => /"(windup|release|active)","([a-z-]+)",([\d.e-]+)\]/.exec(e)!.slice(1, 4))[0]!;
  };
  return { poses, away: (x: number) => { b!.x = x; } };
}

test('GIVEN a blow WHEN its windup runs out THEN the weapon is held up, released and lands on the first active frame', () => {
  const { poses } = asked({});
  assert.deepEqual(poses(.17), ['windup', 'arc', String(.17 / .34)]);
  const [anim, , late] = poses(.399);
  assert.equal(anim, 'release');
  assert.ok(Number(late) > .9);
  assert.deepEqual(poses(.4), ['active', 'arc', '0']);
});

test('GIVEN a shot or a creature WHEN the windup runs out THEN it goes straight to its own next pose', () => {
  assert.equal(asked({ shape: 'bolt', weapon: 'bow' }).poses(.399)[0], 'windup');
  assert.equal(asked({}, { monster: 'ash-hound' }).poses(.399)[0], 'windup');
});

test('GIVEN a spear thrust in release WHEN the rival moves THEN its reach follows until the point lands', () => {
  const { poses, away } = asked({ id: 7777, shape: 'thrust', weapon: 'spear', reach: 2.8 }, { distance: 2.7 });
  assert.equal(poses(.2)[1], 'thrust');
  assert.equal(poses(.39)[1], 'thrust');
  away(1);
  assert.equal(poses(.395)[1], 'thrust-jab');
  assert.equal(poses(.4)[1], 'thrust-jab');
  away(2.7);
  assert.equal(poses(.41)[1], 'thrust-jab', 'decided once it has landed');
});

test('GIVEN a rig with pictures of its own WHEN the weapon is released THEN it is asked for its windup', () => {
  const seen = new Set<string>();
  const { poses } = asked({}, { fighterSprite: (_f: unknown, _facing: number, anim: string) => { seen.add(anim); } });
  poses(.399);
  assert.ok(seen.has('windup') && !seen.has('release'));
});

test('GIVEN a closer enemy behind a spearman WHEN the enemy in front approaches THEN guard and stride use the forward distance with a steady grip', () => {
  const page = renderPage();
  const duel = page.sim.createBattle([
    { entry: { kit: 'murmillo', weapon: 'spear' }, team: 0, name: 'A' },
    { entry: 'duelist', team: 1, name: 'B' },
    { entry: 'duelist', team: 1, name: 'C' }
  ], 36);
  const [a, b, c] = duel.fighters;
  Object.assign(a!, { x: 0, y: 0, facing: 0, gait: 0 });
  Object.assign(c!, { x: -.8, y: 0 });
  const grip = (q: number) => {
    Object.assign(b!, { x: 2.8 * q, y: 0 });
    page.trace.log = [];
    page.render.draw(duel, 0);
    const request = page.trace.log.find(line => line.startsWith('sprites.get(') && line.includes('"weapon":"spear"'))!;
    return JSON.parse(request.slice(12, -1))[0].grip;
  };
  assert.equal(grip(1), undefined);
  assert.equal(grip(.79), undefined);
  assert.equal(grip(.7), 'thrust-mid');
  a!.gait = .7;
  assert.equal(grip(.4), 'thrust-jab');
  assert.equal(grip(.56), 'thrust-jab');
  assert.equal(grip(.7), 'thrust-mid');
  b!.dead = true;
  assert.equal(grip(.4), undefined);
});

test('GIVEN a thrust with a nearer bystander WHEN a distant opponent is struck THEN the chosen extension follows the victim', () => {
  const page = renderPage();
  const duel = page.sim.createBattle([
    { entry: { kit: 'murmillo', weapon: 'spear' }, team: 0, name: 'A' },
    { entry: 'duelist', team: 1, name: 'B' },
    { entry: 'duelist', team: 1, name: 'C' }
  ], 36);
  const [a, b, c] = duel.fighters;
  Object.assign(a!, { x: 0, y: 0, facing: 0, action: { id: 1, kind: 'attack', shape: 'thrust', weapon: 'spear',
    windup: .4, active: .1, recover: .3, t: .2, reach: 2.8, lunge: .25, lunged: 0 } });
  Object.assign(b!, { x: 1.1, y: .5 });
  Object.assign(c!, { x: 2.5, y: 0 });
  const pose = () => {
    page.trace.log = [];
    page.render.draw(duel, 0);
    return page.trace.log.find(line => line.startsWith('sprites.get(') && line.includes('"weapon":"spear"'))!;
  };
  assert.match(pose(), /"windup","thrust-jab"/);
  Object.assign(a!.action, { t: .41, struck: new Set([2]) });
  assert.match(pose(), /"active","thrust"/);
  a!.action = { ...a!.action, struck: new Set([1]) };
  assert.match(pose(), /"active","thrust-jab"/);
});

test('GIVEN all four long points WHEN drawn at three ranges THEN the point clears the windup and stays within the target on contact and follow-through', () => {
  for (const weapon of ['spear', 'trident', 'tidelance', 'rapier']) {
    for (const [q, shape] of [[.4, 'thrust-jab'], [.7, 'thrust-mid'], [1, 'thrust']] as const) {
      const distance = data.weapons[weapon].reach * q;
      const tip = (anim: string, t: number) => {
        const { j } = sprites.rig({ ...varro, weapon }, 0, anim, shape, t);
        return j.weaponOrigin[0] + j.aim[0] * sprites.weaponLength[weapon];
      };
      assert.ok(tip('windup', 1) < distance - .15, weapon);
      assert.ok(tip('active', 0) <= distance + .35, weapon);
      assert.ok(tip('active', 1) <= distance + .5, weapon);
      if (q > .4) assert.ok(tip('active', 0) >= distance - .35, weapon);
    }
  }
});

test('GIVEN a running fighter with a long weapon WHEN the grip changes THEN each distance has its own reusable frame', () => {
  const { sprites } = spritePage();
  for (const weapon of ['spear', 'trident', 'tidelance', 'rapier']) {
    const frame = (grip?: SpriteSpec['grip']) => sprites.get({ ...varro, weapon, grip } satisfies SpriteSpec, 0, 'run', 0, .5);
    const before = sprites.stats().baked;
    const far = frame(), mid = frame('thrust-mid'), close = frame('thrust-jab');
    assert.notEqual(far, mid);
    assert.notEqual(mid, close);
    assert.equal(frame('thrust-jab'), close);
    assert.equal(sprites.stats().baked, before + 3);
  }
});
