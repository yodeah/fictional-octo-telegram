// The feet of a man with a two-handed sword in the showcase: the distance he keeps, that he is really gone when a blow misses him, when he may step at
// all, and that the foot he stands on holds the sand. On the shipped models and the real bout.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';

const { HadesShowcaseSteps: Steps, HadesShowcaseAttacks: Attacks, HadesLiveModel: Model } = scope;
const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1]!;

for (const other of ['sword', 'axe']) test(`GIVEN Corvin against ${other} WHEN neither strikes THEN they stand where only he reaches, without a chase, and what misses him misses because he has gone`, async () => {
  const apart: number[] = [], ends = { gone: 0, hit: 0 };
  let way = 0, time = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const { duel, men: [he, rival], step } = await bout(`knight-${other}`, seed), strikes = ({ action: a }: any) => a && a.t < a.windup + a.active;
    let aimed: any, was = false;
    while (duel.winner === null && duel.time < 90) {
      const before = [he.x, he.y], { action } = rival;
      let struck = false;
      step((e: any) => { struck ||= e.type === 'hit' && e.who === 0; });
      way += Math.hypot(he.x - before[0], he.y - before[1]);
      if (![he, rival].some(f => strikes(f) || f.stunnedUntil > duel.time)) apart.push(Math.hypot(he.x - rival.x, he.y - rival.y));
      if (action !== aimed) [aimed, was] = [action, false];
      if (action?.fate !== 'slipped' || was || action.t < action.windup) continue;
      was = true;
      const moved = Math.hypot(he.x - action.at.x, he.y - action.at.y);
      assert.ok(he.safeUntil <= duel.time, 'nothing protects him');
      assert.ok(struck ? moved < .65 : moved > .35 || he.stunnedUntil > duel.time, `${action.blow} ${struck ? 'hits' : 'misses'} him ${moved.toFixed(2)} from where he was`);
      ends[struck ? 'hit' : 'gone']++;
    }
    time += duel.time;
  }
  assert.ok(median(apart) >= 3.05, `${median(apart)} apart`);
  assert.ok(way / time < 1.3, `${way / time} a second`);
  assert.ok(ends.gone > 10 && ends.hit > 0, JSON.stringify(ends));
});

test('GIVEN the reaches of two WHEN the distance between them is asked for THEN only a two-handed sword keeps one, and only from who reaches less far', () => {
  const band = (a: string, b: string) => Steps.band(a, b, Attacks.reaches);
  for (const other of ['gladius', 'axe']) assert.ok(band('knight', other) > Attacks.reaches[other].reach + .138 && band('knight', other) < Attacks.reaches.knight.reach + .138, other);
  for (const other of ['maul', 'flail', 'arbalest', 'blades', 'knight']) assert.equal(band('knight', other), undefined, other);
  assert.equal(band('gladius', 'axe'), undefined);
});

/** A blow about to land on a man who may step out of its way. */
function scene({ blow = {}, him = {}, dice = [0, .9], left = .28, others = [] as object[], free = true, shape = 'arc' } = {}) {
  const rolls = [...dice], by = { index: 0, x: 0, y: 0, facing: 0, action: { t: .4 - left, windup: .4, active: .1, room: 2.6, shape, spread: .85, reach: 3.1 } as any };
  const rival = { index: 1, x: 2.6, y: 0, vx: 0, vy: 0, dead: false, energy: 50, readyAt: 0, action: null, kit: { speed: 3.6 }, ...him }, duel = { time: 1, arena: { a: 9, b: 7, obstacles: [] }, fighters: [by, rival, ...others] };
  const feet = Steps.feet(duel, { dice: () => rolls.shift() ?? .99, fighterOf: (f: any) => f === by ? 'maul' : 'knight', lineOf: () => ({ room: 2.6, ...blow }), foesOf: () => [by], reaches: Attacks.reaches, free: () => free });
  return { by, rival, duel, feet, seen: () => feet.dodge(by, rival) };
}

test('GIVEN a blow on its way WHEN he steps THEN back from what is heavy or cannot be warded and aside from a thrust, it goes where he stood, and it costs breath', () => {
  const heavy = scene({ blow: { heavy: true } });
  assert.deepEqual({ ...heavy.seen() }, { who: 1, how: 'back', at: 1.28, by: 0 });
  assert.equal(heavy.by.action.fate, 'slipped');
  assert.equal(heavy.rival.energy, 43);
  assert.ok(heavy.by.action.reach < 2.6 && heavy.rival.readyAt > 1.28);
  heavy.by.facing = 1;
  heavy.feet.aim(heavy.by);
  assert.equal(heavy.by.facing, 0);
  const thrust = scene({ blow: { kind: 'point' }, shape: 'thrust' });
  assert.equal(thrust.seen().how, 'side');
  assert.ok(thrust.by.action.spread < .3);
  const slam = scene({ blow: { heavy: true, guard: 'high' }, shape: 'slam' });
  assert.equal(slam.seen().how, 'back');
  assert.ok(slam.by.action.radius < .5 && slam.by.action.reach === 2.6);
});

test('GIVEN a reason not to WHEN a blow comes THEN he stays: too early, nobody of his kind, a bolt, no will, no free feet, a wall or a man behind him, or a step just taken', () => {
  const stays = (how: object) => { const { seen, by, rival } = scene({ blow: { heavy: true }, ...how }), got = seen(); return got === undefined && by.action.fate === undefined && rival.energy === 50; };
  for (const how of [{ left: .35 }, { dice: [.9] }, { free: false }, { free: false, left: .05 }, { him: { x: 8.4 } }, { others: [{ index: 2, x: 3.6, y: 0 }] }]) assert.ok(stays(how), JSON.stringify(how));
  assert.ok(!stays({ others: [{ index: 2, x: 3.6, y: 0, dead: true }, { index: 3, x: 3.6, y: 5 }] }));
  const bolt = scene({ blow: { heavy: true } });
  bolt.by.action.room = null;
  assert.equal(bolt.seen(), undefined);
  const twice = scene({ blow: { heavy: true }, dice: [0, .9, 0, .9, 0, .9] }), again = () => { twice.by.action = { t: .12, windup: .4, active: .1, room: 2.6, shape: 'arc' }; return twice.seen(); };
  assert.ok(twice.seen());
  assert.equal(again(), undefined);
  twice.feet.rests(twice.rival);
  assert.ok(again());
  assert.equal(twice.seen(), undefined, 'once a blow');
});

test('GIVEN he sees it too late WHEN he steps THEN he starts late, and not at all if he has other things to do by then', () => {
  const late = scene({ blow: { heavy: true }, dice: [0, 0] }), { action } = late.by;
  assert.equal(late.seen(), undefined);
  action.t = .30;
  assert.equal(late.seen().how, 'back');
  let free = true;
  const by = { index: 0, x: 0, y: 0, action: { t: .12, windup: .4, active: .1, room: 2.6, shape: 'arc' } as any }, rival = { index: 1, x: 2.6, y: 0, energy: 50, readyAt: 0 }, rolls = [0, 0];
  const feet = Steps.feet({ time: 1, arena: { a: 9, b: 7, obstacles: [] }, fighters: [by, rival] }, { dice: () => rolls.shift()!, fighterOf: () => 'knight', lineOf: () => ({ heavy: true }), foesOf: () => [by], reaches: Attacks.reaches, free: () => free });
  feet.dodge(by, rival);
  free = false;
  by.action.t = .30;
  assert.equal(feet.dodge(by, rival), undefined);
  assert.equal(by.action.fate, undefined);
});

test('GIVEN a blow that passed him, a blow of his own just done or a cut he gives ground in WHEN it is asked for THEN he is told once, waits a little, and only cuts so with sand behind him', () => {
  const { by, rival, feet, duel, seen } = scene({ blow: { heavy: true } });
  seen();
  assert.equal(feet.passed(by), false);
  by.action.t = .51;
  assert.deepEqual([feet.passed(by), feet.passed(by), feet.passed({ action: null })], [true, false, false]);
  rival.action = {} as any;
  feet.bides(rival);
  rival.action = null;
  const before = rival.readyAt;
  feet.bides(rival);
  assert.ok(rival.readyAt > before || rival.readyAt >= duel.time);
  const wait = rival.readyAt;
  feet.bides(rival);
  assert.equal(rival.readyAt, wait);
  assert.equal(feet.back(rival, by, .8), true);
  rival.x = 8.2;
  assert.equal(feet.back(rival, by, .8), false);
});

test('GIVEN a short weapon before him WHEN he holds his distance THEN he gives ground, goes round where the wall is near, and whoever waits long enough comes on, once', () => {
  const stage = (x: number, gap: number, y = 0, more: object = {}) => {
    const he = { index: 0, x, y, vx: 0, vy: 0, kit: { speed: 3.6 } } as any, rival = { index: 1, x: x + gap, y, vx: 0, vy: 0, kit: { speed: 3.9 }, ...more } as any, duel = { time: 0, arena: { a: 9, b: 7 }, fighters: [he, rival] };
    const feet = Steps.feet(duel, { dice: () => 0, fighterOf: (f: any) => f === he ? 'knight' : 'gladius', foesOf: (f: any) => [f === he ? rival : he], reaches: Attacks.reaches });
    return { he, rival, duel, feet, hold: (how: object = {}) => feet.hold({ bold: () => false, busy: () => false, ...how }) };
  };
  const near = stage(0, 2.6);
  near.hold();
  assert.ok(near.he.vx < -2 && near.rival.vx > 0);
  const right = stage(-8, 2.6, .5), left = stage(-8, 2.6, -.5);
  right.hold();
  left.hold();
  assert.ok(right.he.vy < -.3 && left.he.vy > .3, `${right.he.vy} ${left.he.vy}`);
  const busy = stage(0, 2.6);
  busy.hold({ busy: () => true });
  assert.deepEqual([busy.he.vx, busy.rival.vx], [0, 0]);
  const other = stage(0, 2.6, 0, { target: {} });
  other.hold();
  assert.equal(other.rival.vx, 0);
  assert.equal(near.feet.comes(near.rival), false);
  near.duel.time = 3;
  assert.deepEqual([near.feet.comes(near.rival), near.feet.comes(near.rival)], [true, false]);
});

test('GIVEN a move that takes him somewhere WHEN it is played THEN he goes there and the foot he stands on stays on its spot', async () => {
  const { clips, limbs, pose, size } = await Model.load('knight'), low = .125;
  assert.deepEqual(Object.keys(clips).filter(name => clips[name].travel).sort(), ['brace:back', 'brace:side', 'withdraw']);
  for (const [name, clip] of Object.entries(clips) as [string, any][]) if (clip.travel) {
    let last: number[][] = [];
    for (const [i, time] of clip.times.entries()) {
      const matrices = pose(name, time, new Float32Array(size)), [ahead, right] = clip.travel[i];
      const feet = [17, 24].map(bone => { const [x, y, z] = Model.carried(matrices, bone, limbs.spotOf(bone)); return [x + ahead, y - right, z]; });
      for (const [k, [x, y, z]] of feet.entries()) if (last[k] && z! < low && last[k]![2]! < low) assert.ok(Math.hypot(x! - last[k]![0]!, y! - last[k]![1]!) < .035, `${name} foot ${k} at ${time}`);
      last = feet as number[][];
    }
  }
  const f = { index: 0, x: 0, y: 0 }, at = { now: undefined as any }, carry = Steps.carrier({ arena: { a: 9, b: 7, obstacles: [] }, fighters: [f] }, [{ blows: { 'brace:back': clips['brace:back'], 'brace:side': clips['brace:side'] } }], () => at.now);
  for (const now of [['brace:back', .1, 0, 1], ['brace:back', .5, 0, 1], undefined, ['idle', .1, 0, 2]]) { at.now = now; carry(); }
  assert.ok(Math.abs(f.x + .8) < .01 && Math.abs(f.y) < .01, `${f.x} ${f.y}`);
  at.now = ['brace:side', .5, Math.PI / 2, 3];
  carry();
  assert.ok(f.x < -1.5, `${f.x}`);
});

test('GIVEN two without a two-handed sword WHEN they fight THEN nobody steps out of the way, wards with a blade or keeps such a distance', async () => {
  for (const sides of ['sword-axe', 'hammer-blades']) {
    const { duel, men, step, wits } = await bout(sides, 3);
    while (duel.winner === null && duel.time < 40) {
      step((e: any) => { assert.ok(!e.blade); });
      assert.ok(men.every((f: any) => f.action?.fate !== 'slipped' && !wits.bandOf(f, men[1 - f.index])));
    }
  }
});
