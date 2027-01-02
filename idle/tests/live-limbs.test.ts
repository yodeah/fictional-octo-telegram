// How whole the 3D fighters stay: arms, legs and weapons keep their size in every moment that can be on the screen, knees and
// feet look the way they bend, and Astrid's feet hold the sand. All on the shipped models; nothing is drawn.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, plain } from './showcase-harness.ts';

type Matrices = Float32Array;
interface Clip { count: number; loop: boolean; times: number[]; seconds: number }
const FIGHTERS = ['gladius', 'maul', 'flail', 'arbalest', 'axe', 'blades', 'knight', 'wizard', 'demon', 'skeleton', 'goblin', 'lesser', 'bow', 'fists'], MOMENTS = 300, FRAME = 1000 / 60;
const UNSEEN: Record<string, number> = { arbalest: 27, bow: 26 };
// The legs' bones as tools/gladiator/live.py numbers them.
const LEGS = [[15, 16, 17], [22, 23, 24]] as const;
const { scope } = browser({ drawn: false }), { HadesLiveModel: Model, HadesLiveLimbs: Limbs, HadesLiveCast: Cast } = scope;
const { of } = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => { name: string; loop: boolean; times: number[]; poses: { joints: Record<string, number[]> }[] }[] };

const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);
const column = (m: Matrices, bone: number, c: number) => [0, 4, 8].map(row => m[bone * 12 + row + c]!);
const unit = (a: number[]) => a.map(v => v / Math.hypot(...a));
const angle = (a: number[], b: number[]) => Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) * 180 / Math.PI;
const less = (a: number[], b: number[]) => a.map((v, i) => v - b[i]!);

/** How much of a bone's thickness is left where it is thinnest. */
function thinnest(m: Matrices, bone: number) {
  const c = [0, 1, 2].map(i => column(m, bone, i)), g = c.map(a => c.map(b => dot(a, b))), all = g[0]![0]! + g[1]![1]! + g[2]![2]!;
  let v = [.8, .5, .3];
  for (let i = 0; i < 40; i++) v = unit(v.map((n, r) => all * n - dot(g[r]!, v)));
  return Math.sqrt(Math.max(0, dot(v, g.map(row => dot(row, v)))));
}
/** Moments of a clip, evenly spread. */
const moments = ({ loop, seconds }: Clip, count: number) => Array.from({ length: count }, (_, i) => i / count * (loop ? 1 : seconds));

for (const fighter of FIGHTERS) test(`GIVEN any moment of any clip of ${fighter} WHEN it is worked out THEN arms, legs and weapons are whole, the knee is one hinge and no foot in the air points back`, async () => {
  const model = await Model.load(fighter), m = new Float32Array(model.size), thin: string[] = [], bent: string[] = [], back: string[] = [];
  // What a crossbowman has put away is shrunk to nothing, and so is an arrow that is on its way.
  const bones: number[] = model.joints.map(([bone]: number[]) => bone).filter((bone: number) => bone < (UNSEEN[fighter] ?? Infinity));
  // How knee and foot stand to each other in the model itself, where every bone is at rest.
  const spot = model.limbs.spotOf;
  for (const [name, clip] of Object.entries<Clip>(model.clips)) for (const at of moments(clip, MOMENTS)) {
    model.pose(name, at, m);
    // An arm that reaches far across the chest is up to a sixth shorter, as the shoulder comes along, and no thinner.
    for (const bone of bones) { const left = thinnest(m, bone); if (left < .84) thin.push(`${name} ${at.toFixed(3)} bone ${bone}: ${left.toFixed(2)}`); }
    for (const [thigh, calf, foot] of LEGS) {
      // The knee's own axis, square to both halves in the stance the model is made in, is carried by either half.
      const [hip, knee, ankle] = [thigh, calf, foot].map(spot) as [number[], number[], number[]], a = less(knee, hip), b = less(ankle, knee), axis = unit([a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!]);
      const carry = (bone: number, way: number[]) => [0, 1, 2].map(r => dot([0, 1, 2].map(c => m[bone * 12 + r * 4 + c]!), way)), off = angle(carry(thigh, axis), carry(calf, axis));
      // A bent knee lets the shin turn a little.
      if (off > 40) bent.push(`${name} ${at.toFixed(3)}: ${off.toFixed(0)}`);
      const toes = carry(foot, [1, 0, 0]), front = carry(calf, [1, 0, 0]), sole = Limbs.carried(m, foot, [spot(foot)[0], spot(foot)[1], 0])[2];
      if (sole > .3 && !name.startsWith('dead') && angle(toes, front) > 100) back.push(`${name} ${at.toFixed(3)}: ${angle(toes, front).toFixed(0)}`);
    }
  }
  assert.deepEqual([thin.length, bent.length, back.length], [0, 0, 0], [thin, bent, back].map(list => list.slice(0, 6).join('; ')).join(' | '));
});

for (const fighter of FIGHTERS) test(`GIVEN ${fighter} in the middle of any move WHEN another begins THEN arms, legs and weapons stay whole on the way from one into the other`, async () => {
  const model = await Model.load(fighter), names = Object.keys(model.clips).filter(name => !/^dead/.test(name)), thin: string[] = [];
  const bones: number[] = model.joints.map(([bone]: number[]) => bone).filter((bone: number) => bone < (UNSEEN[fighter] ?? Infinity));
  let now = 0, seen: Matrices | undefined;
  scope.performance.now = () => now;
  const paint = { canvas: { height: 900 }, draw: (_: object, m: Matrices) => { seen = m; return { x: 0, y: 0, w: 1, h: 1, wide: 64, high: 64 }; } };
  const man = Cast.sculpt(model, paint, { blue: false, density: () => 60, shadows: () => false, finer: () => 1 });
  for (const [i, from] of names.entries()) for (const [k, share] of [.2, .45, .7].entries()) {
    const into = names[(i * 7 + k * 3 + 1) % names.length]!, long = ({ loop, seconds }: Clip) => loop ? 1 : seconds;
    // Long enough in the first to have left the one before.
    for (const wait of [0, 200]) { now += wait; man.picture(0, from, 0, long(model.clips[from]) * share); }
    for (let frame = 0; frame < 7; frame++) {
      now += FRAME;
      man.picture(0, into, 0, frame * FRAME / 1000, { part: `${k}` });
      for (const bone of bones) { const left = thinnest(seen!, bone); if (left < .85) thin.push(`${from} > ${into} ${frame} bone ${bone}: ${left.toFixed(2)}`); }
    }
  }
  assert.deepEqual(thin.slice(0, 6), []);
});

test('GIVEN what Astrid strikes and guards with WHEN a foot stays on the sand from one pose to the next THEN it neither slides nor swivels', async () => {
  const model = await Model.load('axe'), from = new Float32Array(model.size), to = new Float32Array(model.size), off: string[] = [];
  for (const { name, times, poses } of of('axe')) {
    if (!/^(cleave|backhand|hook|bash|kick|brace)/.test(name)) continue;
    for (let i = 1; i < poses.length; i++) for (const [side, [, , foot]] of LEGS.entries()) {
      const [a, b] = [poses[i - 1]!, poses[i]!].map(pose => pose.joints[side ? 'footR' : 'footL']!) as [number[], number[]];
      if (Math.max(a[2]!, b[2]!) > .03) continue;
      model.pose(name, times[i - 1], from);
      model.pose(name, times[i], to);
      const slid = Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!), turned = angle(column(from, foot, 0).slice(0, 2), column(to, foot, 0).slice(0, 2));
      if (slid > .05 || turned > 20.5) off.push(`${name} ${times[i - 1]} to ${times[i]}: ${slid.toFixed(2)}, ${turned.toFixed(0)}°`);
    }
  }
  assert.deepEqual(off, []);
  // And her axe comes home to the guard by itself.
  const [, tip] = model.edges[0], held = (name: string, at: number) => less(Limbs.carried(model.pose(name, at, from), model.hands[0], tip), Limbs.carried(from, model.hands[0], model.edges[0][0]));
  assert.ok(angle(held('cleave', model.clips.cleave.seconds), held('idle', 0)) < 12);
});

test('GIVEN two poses of a limb half a turn apart WHEN it is asked for one bone THEN that is where the whole way has it, and a joint stays where both bones have it', async () => {
  const model = await Model.load('axe'), whole = new Float32Array(model.size), one = new Float32Array(12);
  for (const name of ['kick', 'cleave', 'run']) for (const at of moments(model.clips[name], 40)) {
    model.pose(name, at, whole);
    for (const [bone, up, x, y, z] of model.joints as number[][]) {
      model.bone(name, at, bone, one);
      for (let i = 0; i < 12; i++) assert.ok(Math.abs(one[i]! - whole[bone! * 12 + i]!) < 1e-4, `${name} ${at} bone ${bone}`);
      if (up! < 0 || bone! > 24) continue;
      const gap = Math.hypot(...less(Limbs.carried(whole, bone, [x, y, z]), Limbs.carried(whole, up, [x, y, z])));
      assert.ok(gap < .16, `${name} ${at.toFixed(2)}: bone ${bone} is ${gap.toFixed(2)} off`);
    }
  }
  // Two bones that already point the right way are left as they are.
  assert.deepEqual(plain(Limbs.about([0, 0, 1], 0)).map((row: number[]) => row.map(Math.abs)), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
});
