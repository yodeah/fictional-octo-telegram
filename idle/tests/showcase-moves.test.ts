// The hand-keyed moves of the showcase's four fighters (tools/gladiator): what carries weight, what follows late, how hard
// each blow lands, and that every pose of them was baked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

type Point = [number, number, number];
interface Pose {
  joints: Record<string, Point>; chain?: Point[]; bow?: { at: Point; aim: Point; draw: number; bolt: boolean; span: number };
  tumble?: { angle: number } | number[]; placed?: unknown;
}
interface Clip {
  name: string; sheet: string; loop: boolean; ahead: boolean; times?: number[]; contact?: number; seconds?: number;
  impact?: { push: number; stagger: number; freeze: number }; marks: number[][]; poses: Pose[];
}
const require = createRequire(import.meta.url), tools = '../../tools/gladiator/';
const { of } = require(`${tools}clips.cjs`) as { of: (fighter: string) => Clip[] };
const { swing, falling, CHAIN } = require(`${tools}chain.cjs`) as {
  swing: (ends: Point[], options?: object) => { points: Point[]; tug: Point }[]; CHAIN: number;
  falling: (from: Point, speed: Point, aim: Point, time: number) => { handR: Point; aim: Point };
};
const fighters = ['gladius', 'maul', 'flail', 'arbalest'], clips = Object.fromEntries(fighters.map(name => [name, of(name)]));
const clip = (fighter: string, name: string) => clips[fighter]!.find(c => c.name === name)!;
const far = (a: Point, b: Point) => Math.hypot(...a.map((v, i) => v - b[i]!));
const numbers = (value: unknown): number[] => typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : [];
/** How fast something goes at each picture of a clip. */
const speeds = ({ times, poses }: Clip, at: (pose: Pose) => Point) => poses.map((pose, i) => i ? far(at(pose), at(poses[i - 1]!)) / (times![i]! - times![i - 1]!) : 0);
const hand = (pose: Pose) => pose.joints['handR']!, ball = (pose: Pose) => pose.chain!.at(-1)!, chest = (pose: Pose) => pose.joints['chest']!;

test('GIVEN every clip of the four fighters WHEN its poses are read THEN each is whole, never floats off or sinks in, and has its marks', () => {
  for (const fighter of fighters) for (const { name, poses, marks, times, contact } of clips[fighter]!) {
    assert.ok(poses.every(pose => numbers(pose).every(Number.isFinite)), `${fighter} ${name} has a number for everything`);
    assert.equal(marks.length, poses.length);
    if (!name.startsWith('dead')) assert.ok(poses.every(({ joints: { footL, footR } }) => Math.min(footL![2], footR![2]) < .3 && Math.min(footL![2], footR![2]) > -.01), `${fighter} ${name} stays near the ground`);
    if (times) assert.equal(times.length, poses.length);
    if (contact) assert.ok(times!.some(t => Math.abs(t - contact) < .013), `${fighter} ${name} has a picture of the moment it lands`);
  }
});

test('GIVEN a bout WHEN any fighter is asked for a move THEN he has it: standing, going, being hit two ways and dying two ways', () => {
  for (const fighter of fighters) {
    const names = clips[fighter]!.map(c => c.name);
    for (const name of ['idle', 'run', 'dash', 'brace', 'hurt:fold', 'hurt:rock', 'hurt:turn', 'reel', 'stun', 'dead', 'dead:knees']) assert.ok(names.includes(name), `${fighter} ${name}`);
    // Attacks that load behind the first bout are on a sheet of their own, once he has more than the first three.
    const later = clips[fighter]!.filter(c => c.sheet === 'more');
    assert.ok(later.every(c => c.contact), `${fighter} waits for nothing but attacks`);
    assert.deepEqual([...new Set(clips[fighter]!.map(c => c.sheet))].filter(sheet => sheet !== 'more').sort(), ['blows', 'stand', 'struck']);
  }
});

test('GIVEN a flail WHEN its handle is thrown and stopped THEN the head lags, overtakes it and drags at the hand', () => {
  const ends = Array.from({ length: 300 }, (_, i): Point => [Math.min(1.2, Math.max(0, i - 24) * .02), 0, 1.6]);
  const track = swing(ends), head = track.map(t => t.points.at(-1)!), at = (seconds: number) => Math.round(seconds * 240);
  assert.ok(Math.abs(head[0]![2] - (1.6 - CHAIN)) < .03, 'it hangs straight down before he moves');
  assert.ok(head[at(.2)]![0] < ends[at(.2)]![0] - .3, 'the head is behind while the handle flies');
  assert.ok(Math.max(...head.map(p => p[0])) > 1.2 + .4, 'and past it once the handle has stopped');
  for (const { points } of track) for (let n = 1; n < points.length; n++) assert.ok(far(points[n]!, points[n - 1]!) < CHAIN / 6 * 1.35, 'the chain does not stretch');
  assert.ok(Math.max(...track.map(t => Math.hypot(...t.tug))) > .02);
  assert.ok(track.every(t => Math.hypot(...t.tug) <= .2001));
});

test('GIVEN a post in its way WHEN the flail comes round THEN the head stops at the post and never sinks into the sand', () => {
  const ends = Array.from({ length: 160 }, (_, i): Point => [Math.min(1.4, i * .02), 0, .5]);
  const track = swing(ends, { bodies: () => [{ at: [1.6, 0], r: .2 }], settle: .3 });
  assert.ok(track.every(({ points }) => Math.hypot(points.at(-1)![0] - 1.6, points.at(-1)![1]) > .34 && points.at(-1)![2] > .149));
});

test('GIVEN the blows of the flail WHEN one lands THEN the hand has already stopped and the head is at full speed', () => {
  for (const name of ['strike', 'wrap']) {
    const blow = clip('flail', name), lands = blow.times!.indexOf(blow.contact!), grip = speeds(blow, hand), head = speeds(blow, ball);
    assert.ok(grip[lands]! < Math.max(...grip.slice(0, lands)) * .5, `${name}: the hand is slowing`);
    assert.ok(head[lands]! > grip[lands]! * 3, `${name}: the head at ${head[lands]!.toFixed(1)}, the hand at ${grip[lands]!.toFixed(1)}`);
  }
  const { poses, times, contact } = clip('flail', 'strike'), lands = ball(poses[times!.indexOf(contact!)]!);
  assert.ok(lands[0] > 2.5 && lands[2] > .9 && lands[2] < 2.3, `it lands on a man's upper half: ${lands}`);
});

test('GIVEN the heavy crossbow WHEN it is shot THEN he braces, is thrown back by it and spans it again with a foot in the stirrup', () => {
  const { poses, times, contact } = clip('arbalest', 'shoot'), i = times!.findIndex(t => t >= contact!);
  const loosed = poses[i]!, before = poses[i - 1]!, after = poses.slice(i), lowest = Math.min(...after.map(pose => chest(pose)[0]));
  assert.ok(before.bow!.bolt && !after[1]!.bow!.bolt, 'the bolt leaves as it is loosed');
  assert.ok(before.bow!.draw > .95 && Math.min(...after.map(pose => pose.bow!.draw)) < .1 && poses.at(-1)!.bow!.draw > .9, 'the string goes slack and is drawn again');
  assert.ok(chest(loosed)[0] - lowest > .5, `his chest goes back ${(chest(loosed)[0] - lowest).toFixed(2)}`);
  const spanning = after.filter(pose => pose.bow!.span > .95);
  assert.ok(spanning.length >= 3);
  assert.ok(Math.max(...spanning.map(pose => chest(pose)[2])) - Math.min(...spanning.map(pose => chest(pose)[2])) > .5, 'his back does the work');
  assert.ok(spanning.every(({ joints: { footL } }) => footL![2] < .12), 'and the foot holds the bow down');
});

test('GIVEN each blow WHEN it lands THEN its weight and speed decide how far a man is thrown and how long he reels', () => {
  const push = (fighter: string, name: string) => clip(fighter, name).impact!.push;
  const order = [push('gladius', 'stab'), push('gladius', 'slash'), push('arbalest', 'shoot'), push('flail', 'wrap'), push('gladius', 'slam'), push('maul', 'slam')];
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(push('arbalest', 'shoot') > push('gladius', 'slash') * 1.5, 'a bolt throws a man further than a cut');
  assert.ok(push('arbalest', 'butt') > push('flail', 'punch') && push('flail', 'strike') > push('flail', 'punch'));
  for (const fighter of fighters) for (const { impact } of clips[fighter]!) if (impact) assert.ok(impact.stagger > .05 && impact.stagger < .9 && impact.freeze < .15);
});

test('GIVEN a killing blow WHEN he falls THEN he lies on the sand at the end and what he held lies beside him', () => {
  for (const fighter of fighters) for (const name of ['dead', 'dead:knees']) {
    const { poses } = clip(fighter, name), last = poses.at(-1)!;
    assert.ok(last.tumble, `${fighter} ${name} is laid down`);
    assert.ok(last.placed, `${fighter} ${name} has let go`);
    assert.ok(!poses[0]!.placed, 'he still holds it as he is struck');
  }
  const from: Point = [0, 0, 1.4], early = falling(from, [1, 0, 1], [1, 0, .8], .1), late = falling(from, [1, 0, 1], [1, 0, .8], 2);
  assert.ok(early.handR[2] > 1.3 && late.handR[2] < .1 && late.handR[0] > .4);
  assert.ok(Math.abs(late.aim[2]) < .05, 'and it lies flat');
});

const sheets = new URL('../public/sprites/showcase/', import.meta.url);
const baked = JSON.parse(readFileSync(new URL('cast.json', sheets), 'utf8')) as Record<string, string[]>;
for (const [fighter, teams] of Object.entries(baked)) test(`GIVEN the baked ${fighter} WHEN his sheets are held against his moves THEN every pose is there from every side`, () => {
  const index = JSON.parse(readFileSync(new URL(`${fighter}/index.json`, sheets), 'utf8'));
  // What only the models have by now was never baked, or in another shape: of Varro that is everything, and only his files are looked at.
  const all = clips[fighter] ?? of(fighter), own = all.filter(c => !c.ahead), old = (name: string) => own.some(c => c.name === name), kinds = [...new Set(Object.keys(index.sheets).map(key => key.slice(key.indexOf('-') + 1)))];
  assert.ok(own.length > 8 || fighter === 'gladius' && !own.length, `${own.length} moves as they were baked`);
  assert.ok(['stand', 'blows', 'struck'].every(kind => kinds.includes(kind)));
  assert.deepEqual([index.directions / index.step, index.teams], [8, teams]);
  const kept = (list: object) => Object.fromEntries(Object.entries(list).filter(([name]) => old(name)));
  assert.deepEqual(kept(index.marks), Object.fromEntries(own.map(c => [c.name, c.marks])));
  for (let side = 0; side < index.directions; side += index.step) {
    const sheet = Object.assign({}, ...kinds.map(kind => index.sheets[`${side}-${kind}`]));
    assert.deepEqual(Object.fromEntries(Object.entries(kept(sheet)).map(([name, frames]) => [name, (frames as unknown[]).length])), Object.fromEntries(own.map(c => [c.name, c.poses.length])));
    for (const kind of kinds) for (const team of teams) for (const size of ['', '-small']) {
      const pack = readFileSync(new URL(`${fighter}/${side}-${kind}-${team}${size}.pack`, sheets)), count = pack.readUInt32LE(0);
      const lengths = Array.from({ length: count }, (_, i) => pack.readUInt32LE(4 + i * 4));
      assert.equal(count, Object.values(index.sheets[`${side}-${kind}`] as Record<string, unknown[]>).flat().length);
      assert.equal(lengths.reduce((sum, length) => sum + length, 4 + count * 4), pack.length, 'the pack is whole');
    }
  }
  if (own.length) for (const [name, { impact }] of Object.entries(index.blows as Record<string, Clip>)) assert.deepEqual(impact, all.find(c => c.name === name)!.impact);
});
