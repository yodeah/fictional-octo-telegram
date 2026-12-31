// Corvin's arms and his plate: wherever his poses send his hands, both arms stay outside of him and on the grip, on the poses and on the shipped model.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, plain } from './showcase-harness.ts';

type Spot = [number, number, number];
type Joints = Record<string, Spot>;
interface Pose { joints: Joints; tumble?: { limp: number }; placed?: { at: Spot } }
interface Clip { name: string; loop: boolean; times?: number[]; seconds?: number; contact?: number; travel?: number[][]; poses: Pose[] }
const require = createRequire(import.meta.url);
const { of } = require('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[] };
const { clear, cleared, deepest, trunk } = require('../../tools/gladiator/knight-arms.cjs') as {
  clear: (joints: Joints, limp?: number) => Joints; cleared: (clip: Clip) => Clip; deepest: (joints: Joints) => number;
  trunk: (joints: Joints) => { outside: (spot: Spot) => number; beside: (spot: Spot) => number };
};
const own = of('knight'), clip = (name: string) => own.find(one => one.name === name)!;
const far = (a: Spot, b: Spot) => Math.hypot(...a.map((v, i) => v - b[i]!));

// His roof guard as it was told before anybody asked where his plate is: the left elbow in his belly.
const buried: Joints = {
  hipL: [.06, -.20, 1.23], hipR: [-.06, .20, 1.23], waist: [0, 0, 1.36], chest: [.03, 0, 1.85], neck: [.05, 0, 2.24], head: [-.01, 0, 2.54], shoulderL: [.25, -.43, 1.95], shoulderR: [-.19, .42, 1.96],
  elbowL: [.13, -.07, 1.61], elbowR: [.07, .65, 1.58], handL: [.24, .36, 1.78], handR: [.17, .38, 1.97], aim: [-.48, .14, 1.29]
};

test('GIVEN a guard with the left arm through his chest WHEN his arms are cleared THEN both are outside of him, as long as they were, and still on the grip', () => {
  assert.ok(deepest(buried) > .15);
  const out = clear(buried), blade = buried.aim!.map(v => v / Math.hypot(...buried.aim!)) as Spot;
  assert.ok(deepest(out) < .01, `${deepest(out)} deep`);
  for (const tag of ['L', 'R']) {
    assert.ok(Math.abs(far(out[`shoulder${tag}`]!, out[`elbow${tag}`]!) - .51) < .01 && Math.abs(far(out[`elbow${tag}`]!, out[`hand${tag}`]!) - .48) < .01, `arm ${tag}`);
    assert.deepEqual(out[`shoulder${tag}`], buried[`shoulder${tag}`]);
  }
  // The hilt went as one: hand to hand is what it was.
  const way = (j: Joints) => j.handL!.map((v, i) => v - j.handR![i]!);
  for (const [i, v] of way(out).entries()) assert.ok(Math.abs(v - way(buried)[i]!) < 1e-3);
  assert.ok(far(out.handR!, buried.handR!) < .35 && Math.hypot(...blade) > .99);
});

test('GIVEN arms held off the body WHEN they are cleared THEN the hands stay where they are', () => {
  const free: Joints = { ...buried, handR: [.70, .55, 1.80], elbowR: [.24, .70, 1.72], handL: [.70, -.60, 1.80], elbowL: [.45, -.80, 1.75] }, out = clear(free);
  assert.ok(far(out.handR!, free.handR!) < .03 && far(out.handL!, free.handL!) < .03);
});

test('GIVEN spots round him WHEN his outline is asked THEN the middle is inside, and before, above and below him is not', () => {
  const { outside, beside } = trunk(buried);
  assert.ok(outside([.05, .02, 1.7]) < -.1);
  assert.ok(outside(buried.waist!) < -.2, 'the very middle is the deepest');
  for (const spot of [[1, 0, 1.7], [0, 0, 2.9], [0, 0, .3]] as Spot[]) assert.ok(outside(spot) > .2, `${spot}`);
  assert.ok(beside(buried.head!) < 0 && beside([.6, 0, 2.54]) > .2);
});

test('GIVEN every pose of every clip WHEN Corvin is in it THEN no part of either arm is in his trunk, and no elbow jumps from one pose to the next', () => {
  const deep: string[] = [], jumps: string[] = [];
  for (const { name, times, poses } of own) for (const [i, { joints, tumble }] of poses.entries()) {
    // Lying on the sand his arms lie beside him, and what is under them gives.
    if (deepest(joints) > (tumble?.limp ? .12 : .04)) deep.push(`${name} ${i}: ${deepest(joints).toFixed(2)}`);
    const before = poses[i - 1]?.joints;
    if (before && times) for (const tag of ['L', 'R']) {
      const speed = far(joints[`elbow${tag}`]!, before[`elbow${tag}`]!) / (times[i]! - times[i - 1]!);
      if (speed > 32) jumps.push(`${name} ${times[i]} ${tag}: ${speed.toFixed(0)}`);
    }
  }
  assert.deepEqual([deep, jumps], [[], []]);
});

test('GIVEN a move that brings him back to his guard WHEN it is over THEN its last pose is the guard, so nothing stands still or jumps', () => {
  const guard = clip('idle').poses[0]!.joints, back = own.filter(({ name, loop }) => !loop && !/^(dead|reel)/.test(name));
  assert.ok(back.length > 30);
  for (const { name, times, seconds, poses } of back) {
    const { joints } = poses.at(-1)!;
    assert.equal(times!.at(-1), seconds, name);
    for (const spot of ['handR', 'handL', 'elbowL', 'footL', 'footR']) assert.ok(far(joints[spot]!, guard[spot]!) < .10, `${name} ${spot}: ${far(joints[spot]!, guard[spot]!).toFixed(2)}`);
  }
});

test('GIVEN a dying Corvin WHEN the sword leaves his hand THEN it falls from where the hand had it', () => {
  for (const name of ['dead', 'dead:knees']) {
    const { poses, times } = clip(name), i = poses.findIndex(({ placed }) => placed), before = poses[i - 1]!.joints.handR!;
    assert.ok(far(poses[i]!.placed!.at, before) / (times![i]! - times![i - 1]!) < 12, name);
  }
  // Long after that it is where it would have been anyway.
  const at: Spot = [1, 1, 0], pose = (placed?: { at: Spot }): Pose => ({ joints: buried, ...placed && { placed } });
  const { poses } = cleared({ name: 'x', loop: false, times: [0, .02, .9], poses: [pose(), pose({ at }), pose({ at })] });
  assert.ok(far(poses[1]!.placed!.at, at) > .1);
  assert.deepEqual(poses[2]!.placed!.at, at);
});

test('GIVEN the shipped model WHEN it plays his clips THEN both gauntlets are where the poses have his hands', async () => {
  const { HadesLiveModel: Model } = browser({ drawn: false }).scope, model = await Model.load('knight'), m = new Float32Array(model.size), off: string[] = [];
  for (const { name, loop, times, travel, poses } of own) {
    // Fallen, all of him is turned about.
    if (name.startsWith('dead')) continue;
    assert.equal(model.clips[name].count, poses.length, name);
    // Where a move takes him is told for each of its poses, the last one too.
    assert.deepEqual(plain(model.clips[name].travel ?? null), plain(travel ?? null), name);
    if (travel) assert.equal(travel.length, poses.length, name);
    for (const [i, { joints }] of poses.entries()) {
      model.pose(name, loop ? i / poses.length : times![i], m);
      for (const [bone, tag] of [[14, 'L'], [21, 'R']] as const) {
        const [x, y, z] = joints[`hand${tag}`]!, gap = far(Model.carried(m, bone, model.limbs.spotOf(bone)), [x, -y, z]);
        if (gap > .02) off.push(`${name} ${i} ${tag}: ${gap.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(off.slice(0, 5), []);
});
