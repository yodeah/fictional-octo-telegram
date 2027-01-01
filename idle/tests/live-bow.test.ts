// The archer's shot on the shipped models (tools/gladiator/bow.cjs and bow.py): fingers, string and arrow are in one place for as long as he holds them, and the
// arrow is gone from the moment the bout has it until he takes the next one out of the quiver.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';
import { plain } from './showcase-harness.ts';

type Vec = [number, number, number];
interface Bow { at: Vec; aim: Vec; draw: number; string: Vec; nocked: boolean; arrow: { at: Vec; aim: Vec } }
interface Clip { name: string; times: number[]; contact: number; impact: { push: number }; poses: { joints: Record<string, Vec>; bow: Bow; drawn?: boolean }[] }
const { of } = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[] };
const { HadesLiveModel: Model, HadesLiveCreator: Creator, HadesShowcaseLineup: Lineup, HadesShowcaseAttacks: Attacks } = scope;
const clips = of('bow'), clip = (name: string) => clips.find(one => one.name === name)!;
const away = (a: Vec, b: Vec) => Math.hypot(...a.map((v, i) => v - b[i]!));
// The bones of what he carries, after the body's 25: the arrows' case is 27.
const [BOW, ARROW, HILT, BLADE, SHEATH] = [25, 26, 28, 29, 30];

test('GIVEN a shot WHEN the bow is drawn THEN string and arrow are in his fingers, the arrow passes the grip, and all stays still before he lets go', () => {
  for (const [name, full] of [['shoot', .9], ['snap', .65]] as const) {
    const { times, contact, poses } = clip(name), held = poses.filter((_, i) => times[i]! < contact - .001);
    for (const { bow, joints } of held) {
      assert.ok(bow.nocked && away(bow.string, joints.handR!) < .001 && away(bow.arrow.at, joints.handR!) < .001, name);
      const off = bow.at.map((v, i) => v - bow.arrow.at[i]!) as Vec, along = off.reduce((sum, v, i) => sum + v * bow.arrow.aim[i]!, 0);
      // It lies on his fist, beside the grip and not through it.
      const beside = Math.sqrt(Math.hypot(...off) ** 2 - along ** 2);
      assert.ok(beside > .05 && beside < .2, `${name}: ${beside}`);
    }
    const last = held.slice(-3);
    assert.ok(last.every(({ bow }) => bow.draw > full));
    assert.ok(away(last[0]!.joints.handL!, last.at(-1)!.joints.handL!) < .05, 'the aim stands');
  }
});

test('GIVEN the string is let go WHEN the arrow flies THEN none is left on the bow until his hand has been at the quiver', async () => {
  const model = await Model.load('custom-bow'), m = new Float32Array(model.size);
  const big = (bone: number) => Math.hypot(m[bone * 12]!, m[bone * 12 + 4]!, m[bone * 12 + 8]!);
  for (const name of ['shoot', 'snap']) {
    const { times, contact, poses } = clip(name), gone = poses.map(({ bow }) => !bow.nocked), first = gone.indexOf(true), back = gone.indexOf(false, first);
    assert.ok(times[first]! >= contact && times[first]! < contact + .02);
    assert.ok(away(poses[first]!.bow.string, poses[first]!.joints.handR!) > .2, 'the string is home at once');
    // Behind his right hip, where the quiver hangs.
    const hand = poses[back]!.joints.handR!, hip = poses[back]!.joints.hipR!;
    assert.ok(away(hand, hip) < .75, `${name}: ${away(hand, hip)}`);
    for (const [at, shown] of [[contact - .05, true], [contact + .1, false], [times[back]! + .01, true]] as const) {
      model.pose(name, at, m);
      assert.ok(big(BOW) > .9);
      assert.equal(big(ARROW) > .9, shown, `${name} ${at}`);
    }
  }
});

test('GIVEN an arrow in the air WHEN it is drawn THEN it comes off the bow where he held it and arrives at the chest, as every other shot does', async () => {
  const { level } = scope.HadesShowcasePlayer, flight = .49, at = (high: number | undefined, gone: number) => Math.round(level({ high, flight, life: flight + .25 - gone }) * 100) / 100;
  for (const name of ['shoot', 'snap']) {
    const { times, contact, poses } = clip(name), grip = poses[times.findIndex(t => t >= contact)]!.bow.at[2];
    assert.ok(Math.abs(Attacks.lists.bow[name].high - grip) < .06, `${name}: ${grip}`);
  }
  assert.deepEqual([at(2.27, 0), at(2.27, .3), at(undefined, 0), at(undefined, .1)], [2.27, 1.7, 1.7, 1.7]);
  const { duel, step } = await bout('bow-sword', 3);
  for (let i = 0; i < 1200 && !duel.projectiles.length; i++) step(() => {});
  assert.ok([2.27, 1.68].includes(duel.projectiles[0].high));
});

test('GIVEN the blows of a bow WHEN they land THEN the full draw hits hardest, a shove drives a man back, and dagger, stave and foot are for up close', () => {
  const push = (name: string) => clip(name).impact.push;
  assert.ok(push('shoot') > push('snap') && push('snap') > push('shove') && push('shove') > push('whip') && push('whip') > push('dagger'));
  const list = Attacks.lists.bow;
  assert.deepEqual(Object.keys(list).filter(name => list[name].room === null), ['shoot', 'snap']);
  assert.ok(['dagger', 'shove', 'whip', 'kick'].every(name => list[name].room < 2.4), 'nothing but shots from afar');
});

test('GIVEN the dagger WHEN he stabs THEN it comes out of its sheath and goes back there, and the arrow waits on the string', async () => {
  const model = await Model.load('custom-bow'), m = new Float32Array(model.size), { poses, times, contact } = clip('dagger'), out = poses.map(pose => !!pose.drawn);
  const size = (bone: number) => Math.hypot(m[bone * 12]!, m[bone * 12 + 4]!, m[bone * 12 + 8]!), spot = (bone: number): Vec => Model.carried(m, bone, [0, 1, 2].map(row => model.rest[bone][row][3]));
  const first = times[out.indexOf(true)]!, back = times[out.lastIndexOf(true) + 1]!;
  assert.ok(first < contact - .2 && back > contact + .2);
  for (const [at, shown] of [[0, false], [first + .01, true], [contact, true], [back + .01, false]] as const) {
    model.pose('dagger', at, m);
    assert.equal(size(BLADE) > .5, shown, `${at}`);
    assert.ok(size(ARROW) > .9, 'the arrow is still there');
  }
  // As it leaves the belt and as it is put back, the hilt is where it hangs.
  for (const at of [first, back]) {
    model.pose('dagger', at, m);
    const held = spot(HILT);
    assert.ok(away(held, spot(SHEATH)) < .3, `${at}: ${away(held, spot(SHEATH))}`);
  }
  for (const { bow, joints } of poses) assert.ok(away(bow.string, bow.arrow.at) < .2 || away(joints.handR!, bow.string) < .01, 'on the string');
});

test('GIVEN somebody at the archer’s throat WHEN he has a choice THEN he never begins to draw, and a draw he had begun is given up for hand, dagger, stave or foot', async () => {
  const used = new Set<string>();
  let relented = 0;
  for (const [foe, seed] of [['sword', 1], ['sword', 2], ['hammer', 3], ['blades', 4]] as const) {
    const { duel, step, men: [archer, other], wits } = await bout(`bow-${foe}`, seed), draws = (name: string) => ['shoot', 'snap'].includes(name);
    let before: { blow?: string; t: number; windup: number } | null = null, beaten = -9, late = 0;
    for (let i = 0; i < 40 * 60 && duel.winner === null; i++) {
      step((e: { type: string; who: number; style: string }) => { if (e.type === 'hit' && e.who === 0 && e.style === 'melee') beaten = duel.time; });
      const a = archer.action, far = Math.hypot(archer.x - other.x, archer.y - other.y);
      if (a?.blow && a !== before) {
        used.add(a.blow);
        if (draws(a.blow)) assert.ok(far > 2.35 && (far > 3.2 || duel.time - beaten > 1.15), `${foe} ${duel.time}: ${a.blow} at ${far}, hit ${duel.time - beaten} s ago`);
      }
      // He sees him a step after he has come.
      late = a?.blow && draws(a.blow) && a.t < a.windup - .15 && wits.pressed(archer) ? late + 1 : 0;
      assert.ok(late < 2, `${foe} ${duel.time} still draws`);
      if (before?.blow && draws(before.blow) && before.t < before.windup && !a && archer.stunnedUntil < duel.time && !archer.dead) relented++;
      before = a;
    }
  }
  assert.ok(relented > 0, 'somebody came while he drew');
  for (const name of ['shoot', 'snap', 'dagger', 'shove', 'whip', 'kick']) assert.ok(used.has(name), name);
});

test('GIVEN a drawn bow WHEN somebody is suddenly next to him THEN he gives the draw up, but lets go of an arrow that is as good as gone', async () => {
  for (const [left, looses] of [[.4, false], [.08, true]] as const) {
    const { duel, step, men: [archer, other] } = await bout('bow-sword', 3);
    const drawing = () => archer.action?.blow === 'shoot' && archer.action.windup - archer.action.t <= left;
    for (let i = 0; i < 20 * 60 && !drawing(); i++) step(() => {});
    const { action } = archer;
    assert.ok(action && !duel.projectiles.length);
    Object.assign(other, { x: archer.x + Math.cos(archer.facing) * 1.6, y: archer.y + Math.sin(archer.facing) * 1.6 });
    let shots = 0;
    for (let i = 0; i < 8; i++) step((e: { type: string; who: number }) => { if (e.type === 'shoot' && e.who === 0) shots++; });
    assert.deepEqual([shots, archer.action === action], looses ? [1, true] : [0, false], `${left} s before he lets go`);
  }
});

test('GIVEN the archer WHEN he is armed THEN he has no shield and no place among the named fighters, and his tier’s metal is on horns and arrow head', async () => {
  const armed = Lineup.armed({ weapon: 'bow', shield: 'varro' });
  assert.equal(armed.weapon, 'longbow');
  assert.ok(!('bow' in Lineup.modelled));
  const look = { rig: 'bow', hair: 'bald' }, plainly = await Model.load('custom-bow'), gold = await Creator.outfit({ ...look, paint: { skin: '#ab704c', hair: '#241923', metal: '#f2c455' } });
  const changed = plain(plainly.pieces).filter(([, , first, count]: [string, string, number, number]) => !Buffer.from(plainly.mesh.subarray(first * 28, (first + count) * 28)).equals(Buffer.from(gold.mesh.subarray(first * 28, (first + count) * 28))));
  assert.deepEqual(changed.filter(([group]: string[]) => group === 'weapon').map(([, name]: string[]) => name), ['Bow horns', 'Arrow head']);
});
