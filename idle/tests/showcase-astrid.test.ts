// Astrid of the showcase (tools/gladiator/axe.cjs): that every pose of her was baked, and what hangs on her moves by itself.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

type Point = [number, number, number];
type Joints = Record<string, Point>;
interface Clip {
  name: string; sheet: string; times?: number[]; contact?: number; seconds?: number; impact?: { push: number }; marks: number[][];
  poses: { joints: Joints; cloth: Record<string, Point[][]>; tumble?: { turn: number; pivot: number } }[];
}
interface Step { j: Joints; turn?: number; pivot?: number }
type Wind = (time: number, row: number, u: number) => Point;
const require = createRequire(import.meta.url), tools = '../../tools/gladiator/';
const clips = require(`${tools}clips.cjs`) as { of: (fighter: string) => Clip[]; all: () => Clip[]; asked: () => string[] };
const { hang, breeze } = require(`${tools}cloth.cjs`) as {
  hang: (track: Step[], names: string[] | Record<string, object>, options?: { wind?: Wind }) => Record<string, Point[][]>[];
  breeze: (speed: number, seconds: number) => Wind;
};
const { tipped } = require(`${tools}lying.cjs`) as { tipped: (j: Joints, turn: number, pivot: number) => { to: (p: Point) => Point } };
const hers = clips.of('axe'), clip = (name: string) => hers.find(c => c.name === name)!;
const far = (a: Point, b: Point) => Math.hypot(...a.map((v, i) => v - b[i]!));
const numbers = (value: unknown): number[] => typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : [];
const moved = (j: Joints, x: number): Joints => Object.fromEntries(Object.entries(j).flatMap(([name, spot]) => Array.isArray(spot) ? [[name, [spot[0] + x, spot[1], spot[2]]]] : []));

test('GIVEN Astrid WHEN her clips are compared with her sheets THEN every pose was baked, on the sheet and at the time it says', () => {
  const index = JSON.parse(readFileSync(new URL('../public/sprites/showcase/axe/index.json', import.meta.url), 'utf8'));
  assert.deepEqual([...new Set(hers.map(c => c.sheet))].sort(), ['blows', 'more', 'stand', 'struck']);
  for (const { name, sheet, poses, marks, times, contact, seconds } of hers) {
    assert.equal(index.sheets[`0-${sheet}`][name].length, poses.length, name);
    assert.deepEqual(index.marks[name], marks, name);
    if (times) assert.deepEqual([index.blows[name].times, index.blows[name].contact, index.blows[name].seconds], [times, contact, seconds], name);
    assert.ok(poses.every(pose => numbers(pose).every(Number.isFinite)), `${name} has a number for everything`);
  }
  process.env['FIGHTER'] = 'axe';
  assert.deepEqual(clips.all().map(c => c.name), hers.map(c => `axe:${c.name}`), 'a strip can ask for her alone');
  delete process.env['FIGHTER'];
  assert.ok(['gladius', 'maul', 'flail', 'arbalest', 'axe'].every(name => clips.asked().includes(name)), 'and for everybody');
});

test('GIVEN her five attacks WHEN they are compared THEN the cleave is the slowest and hits hardest', () => {
  const { contact, impact } = clip('cleave');
  for (const name of ['backhand', 'hook', 'bash', 'kick']) {
    assert.ok(clip(name).contact! < contact!, `${name} comes sooner`);
    assert.ok(clip(name).impact!.push < impact!.push, `${name} throws him less far`);
  }
});

test('GIVEN a cloak WHEN she darts forward and stops THEN its hem is late, swings on, and it neither stretches nor sinks into the sand', () => {
  const { joints } = clip('idle').poses[0]!, at = (seconds: number) => Math.round(seconds * 240);
  const track = Array.from({ length: 240 }, (_, i) => ({ j: moved(joints, Math.min(1.4, Math.max(0, i - 24) * .024)) }));
  const cloth = hang(track, ['cloak', 'braid']), hem = cloth.map(step => step['cloak']!.at(-1)![4]!), gone = (i: number) => track[i]!.j['neck']![0] - track[0]!.j['neck']![0];
  assert.ok(hem[at(.25)]![0] - hem[0]![0] < gone(at(.25)) - .25, 'it stays behind while she flies');
  const stopped = track.findIndex((_, i) => gone(i) > 1.399), swung = Math.max(...hem.map(p => p[0]));
  assert.ok(swung - hem[stopped]![0] > .5, 'goes on once she stands');
  assert.ok(swung - hem.at(-1)![0] > .05, 'and swings back from there');
  for (const { cloak, braid } of cloth) {
    assert.ok([...cloak!, ...braid!].flat().every(p => p[2] >= .03));
    for (let r = 1; r < cloak!.length; r++) for (let c = 0; c < cloak![r]!.length; c++) assert.ok(far(cloak![r]![c]!, cloak![r - 1]![c]!) < .134 * 1.6);
  }
});

test('GIVEN a sash of one\'s own WHEN the wind blows THEN it streams with it, and a loop\'s wind ends as it began', () => {
  const { joints } = clip('idle').poses[0]!, wind = breeze(4, .6), track = Array.from({ length: 120 }, () => ({ j: joints }));
  const sash = { columns: 1, rows: 5, gap: .1, air: 1.4, kilos: .2, free: true, start: [0, 0, -1], root: ({ hips }: { hips: Point }) => hips }, last = (options?: { wind: Wind }) => hang(track, { sash }, options).at(-1)!['sash']!.at(-1)![0]!;
  assert.ok(last({ wind })[0] < last()[0] - .15);
  for (const [i, v] of wind(0, .5, .2).entries()) assert.ok(Math.abs(v - wind(.6, .5, .2)[i]!) < 1e-9);
});

test('GIVEN a knot that hangs exactly on a bone of no length WHEN it is carried through a fall THEN it still is somewhere', () => {
  const { joints } = clip('idle').poses[0]!, j = { ...joints, footL: joints['kneeL']!, stance: 2 as unknown as Point };
  const knot = { rows: 2, gap: 0, air: 0, heavy: 0, start: [0, 0, -1], root: (_: object, { kneeL }: Joints) => kneeL! }, net = { ...knot, columns: 3, wide: () => .1 };
  const track = Array.from({ length: 12 }, (_, i) => ({ j, turn: i * .05, pivot: 0 }));
  for (const step of hang(track, { knot: { ...knot, columns: 1 }, net })) assert.ok(numbers(step).every(Number.isFinite));
});

test('GIVEN either of her deaths WHEN she has fallen THEN hands and feet lie on the sand and no knee stands up', () => {
  for (const name of ['dead', 'dead:knees']) {
    const { joints, tumble } = clip(name).poses.at(-1)!, { to } = tipped(joints, tumble!.turn, tumble!.pivot);
    for (const joint of ['handL', 'handR', 'kneeL', 'kneeR', 'footL', 'footR']) {
      const height = to(joints[joint]!)[2];
      assert.ok(height > -.15 && height < (joint.startsWith('knee') ? .55 : .3), `${name} ${joint} at ${height.toFixed(2)}`);
    }
  }
});
