// Bare hands on the shipped models (tools/gladiator/fists.cjs and fists.py): one fist strikes while the other guards the chin, the blow comes out of the hips,
// it touches whom it hits, and flash and blood begin there.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';
import { browser, chip } from './showcase-harness.ts';

type Vec = [number, number, number];
interface Clip { name: string; times: number[]; contact: number; impact: { push: number }; poses: { by?: 'left' | 'right'; wake: unknown; joints: Record<string, Vec> }[] }
const { of } = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[] };
const { HadesLiveModel: Model, HadesLiveCreator: Creator, HadesShowcaseLineup: Lineup, HadesShowcaseAttacks: Attacks, HadesShowcaseShield: Shield } = scope;
const clips = of('fists'), punches = ['jab', 'cross', 'hook', 'body', 'upper', 'overhand'], clip = (name: string) => clips.find(one => one.name === name)!;
const away = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!)), dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);
const { names } = JSON.parse(readFileSync(new URL('../public/models/custom-fists.json', import.meta.url), 'utf8')) as { names: string[] };
const turn = (a: Vec, b: Vec) => Math.atan2(b[1] - a[1], b[0] - a[0]);

test('GIVEN each punch WHEN it lands THEN that fist is farthest out, at the height its blood begins, and the other one is before his own chin', () => {
  for (const name of punches) {
    const { times, contact, poses } = clip(name), at = poses[times.findIndex(t => t >= contact - 1e-6)]!, { joints: j } = at;
    const [fist, other] = at.by === 'left' ? [j.handL!, j.handR!] : [j.handR!, j.handL!];
    assert.ok(fist[0] > j.head![0] + .45 && fist[0] > other[0] + .4, `${name} reaches ${fist}`);
    assert.ok(Math.abs(fist[2] - Attacks.lists.fists[name].lands) < .1, `${name} lands at ${fist[2]}`);
    if (name !== 'overhand') assert.ok(away(other, j.head!) < .62, `${name}: the other hand is ${away(other, j.head!)} away`);
  }
  assert.deepEqual(punches.map(name => clip(name).poses[0]!.by), ['left', 'right', 'left', 'right', 'right', 'right']);
});

test('GIVEN a punch WHEN it is thrown THEN hips and shoulders turn into it, and the harder ones are wound up longer and hit harder', () => {
  for (const name of punches) {
    const { times, contact, poses } = clip(name), hit = times.findIndex(t => t >= contact - 1e-6), wound = poses.slice(0, hit).map(({ joints: j }) => turn(j.shoulderL!, j.shoulderR!));
    const lands = turn(poses[hit]!.joints.shoulderL!, poses[hit]!.joints.shoulderR!), swing = poses[0]!.by === 'left' ? lands - Math.min(...wound) : Math.max(...wound) - lands;
    assert.ok(swing > (name === 'jab' ? .5 : .9), `${name} turns by ${swing}`);
  }
  const push = (name: string) => clip(name).impact.push;
  assert.ok(push('overhand') > push('upper') && push('upper') > push('cross') && push('cross') > push('jab'));
  assert.ok(clip('overhand').contact > clip('upper').contact && clip('upper').contact > clip('cross').contact && clip('cross').contact > clip('jab').contact);
});

test('GIVEN any pose WHEN the fists are closed THEN each thumb lies square to its forearm, and linen goes with either hand', async () => {
  const unit = (v: number[]) => v.map(one => one / Math.hypot(...v));
  for (const { name, poses } of clips) if (!name.startsWith('dead')) for (const { joints: j } of poses) for (const [thumb, tag] of [['aim', 'R'], ['off', 'L']] as const) {
    const fore = unit(j[`hand${tag}`]!.map((v, i) => v - j[`elbow${tag}`]![i]!));
    assert.ok(Math.abs(dot(unit(j[thumb]!), fore)) < .01, `${name} ${tag}`);
  }
  const model = await Model.load('custom-fists'), m = new Float32Array(model.size);
  assert.deepEqual([...model.pieces.filter(([group]: string[]) => group === 'weapon')].map(([, name]: string[]) => name), ['Hand wrap', 'Hand wrap']);
  for (const name of punches) {
    model.pose(name, clip(name).contact, m);
    for (const [i, tag] of ['R', 'L'].entries()) {
      const bone = names.indexOf(`hand${tag}`), home = [0, 1, 2].map(row => model.rest[model.hands[i]][row][3]);
      assert.ok(away(Model.carried(m, model.hands[i], home), Model.carried(m, bone, home)) < .03, `${name} ${tag}`);
    }
  }
});

test('GIVEN real bouts WHEN a punch hits THEN the fist is at the face as it was last seen, rearing back or reeling, and flash and blood begin there', async () => {
  const head = names.indexOf('head'), off: Record<string, number[]> = {}, marks: number[] = [];
  await Promise.all(['goblin', 'sword', 'blades'].map(async foe => {
    const fight = await bout(`fists-${foe}`, 2), [me] = fight.men, [mine, his] = fight.cast as any[];
    const spot = ({ drawn, model }: any, bone: number) => Shield.outOf({ x: drawn.x, y: drawn.y, angle: drawn.angle }, Model.carried(drawn.matrices, bone, model.spheres[bone].slice(0, 3)));
    let face: number[] | undefined;
    for (let i = 0; i < 60 * 30 && fight.duel.winner === null; i++) {
      let hit = '', contact: { x: number; y: number; z: number } | undefined;
      fight.frame((e: any, _parted: any, blow: any) => { if (e.type === 'hit' && e.by === 0) [hit, contact] = [me.action?.blow ?? '', blow?.contact]; });
      if (face && punches.includes(hit) && hit !== 'body') {
        const fist = spot(mine, mine.model.hands[clip(hit).poses[0]!.by === 'left' ? 1 : 0]), { angle } = mine.drawn;
        (off[hit] ??= []).push((face[0]! - fist[0]) * Math.cos(angle) + (face[1]! - fist[1]) * Math.sin(angle));
        marks.push(away([contact!.x, contact!.y, contact!.z], fist));
      }
      face = spot(his, head);
    }
  }));
  const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1]!, all = Object.values(off).flat();
  for (const [name, some] of Object.entries(off)) assert.ok(middle(some) > -.15 && middle(some) < .42, `${name}: ${middle(some)} short of the face`);
  assert.deepEqual(Object.keys(off).sort(), punches.filter(name => name !== 'body').sort());
  assert.ok(all.filter(one => one > .55 || one < -.5).length <= all.length * .1, `${all}`);
  assert.ok(middle(marks) < .35, `the flash is ${middle(marks)} from the fist`);
});

test('GIVEN a punch and a sword WHEN they hit THEN the punch is drawn where it landed, a clad man throws no sparks for it, and the sword’s mark stays at the belt', () => {
  const at = browser({ gl: chip().gl }), told: any[] = [], heard: any[] = [], Render = at.scope.HadesRender, contact = { x: 2.7, y: 2, z: 2.34 };
  Render.onEvent = (e: object) => told.push(e);
  const arena = { hear: (e: object) => heard.push(e) }, { tell } = at.scope.HadesShowcasePlayer.player(() => ({ arena, bout: { duel: { fighters: [{ x: 1, y: 2 }, { x: 3, y: 2 }] } } }));
  const hit = { type: 'hit', who: 1, by: 0, dirX: 1, dirY: 0 }, { lists } = at.scope.HadesShowcaseAttacks, impact = { push: .3, freeze: .05 };
  assert.equal(tell(hit, { line: lists.fists.jab, impact, contact }, true), .05);
  tell(hit, { line: lists.gladius.slash, impact }, true);
  assert.ok(told[0].kick && told[0].contact === contact && heard[0].contact === contact && !('contact' in told[1]) && !('contact' in heard[1]));
});

test('GIVEN nobody’s weapon WHEN he is armed THEN it is his own, apart from the Tomb Brute’s, he has no shield, and he is none of the named fighters', async () => {
  const armed = Lineup.armed({ weapon: 'fists', shield: 'astrid' });
  assert.equal(armed.weapon, 'barehands');
  assert.equal(scope.HadesData.weapons.fists.name, 'Grave fists');
  assert.ok(!('fists' in Lineup.modelled));
  assert.ok((await Creator.outfit({ rig: 'fists', hair: 'bald' })).pieces.every(([, name]: string[]) => !name!.startsWith('Shield')));
});
