// The striking side of a blade or hammer head: it leads the blow, and it shows on whoever it lands on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from './render-harness.ts';
import { spritePage } from './sprite-harness.ts';
import type { SpriteSpec } from '../src/adapters/arena.ts';

const page = spritePage(), { sprites, painter } = page;
const varro: SpriteSpec = { team: 0, kit: 'murmillo', armor: 'leather', weapon: 'axe', spare: 'pilum', shield: null, cracks: 0, frozen: false };
const screen = ([x, y, z]: number[]) => [x!, y! * .62 - z! * .8];

test('GIVEN a weapon with an edge or a face WHEN it comes down at any heading THEN it never leads with its back', () => {
  for (const weapon of ['axe', 'khopesh', 'sword', 'gladius', 'sica', 'mace', 'glaive', 'falx', 'greatsword', 'hammer']) {
    for (const shape of weapon === 'hammer' ? ['slam'] : ['arc', 'hook']) for (const turnedOnVictim of [false, true]) {
      for (let d = 0; d < sprites.DIRECTIONS; d++) {
        const facing = d / sprites.DIRECTIONS * Math.PI * 2;
        const strike = turnedOnVictim ? [Math.cos(facing), Math.sin(facing)].map(v => Math.round(v * 5) / 4) as [number, number] : undefined;
        const hit: number = shape === 'slam' ? painter.contacts.slam : painter.CUT_HIT;
        const [before, landed] = [hit * .55, hit].map(t => {
          const { j } = sprites.rig({ ...varro, weapon, strike }, facing, 'sweep', shape, t);
          return { side: j.side, head: j.handR.map((v: number, i: number) => v + j.aim[i] * sprites.weaponLength[weapon]) };
        });
        const moved = screen(landed!.head.map((v: number, i: number) => v - before!.head[i]));
        const edge = screen(landed!.side.map((v: number) => -v));
        const agreement = (moved[0]! * edge[0]! + moved[1]! * edge[1]!) / (Math.hypot(...moved) * Math.hypot(...edge) || 1);
        // A swing seen nearly side-on shows the flat; it must not show the back.
        assert.ok(agreement > -.3, `${weapon} ${shape} ${turnedOnVictim} ${d}: ${agreement}`);
      }
    }
  }
});

test('GIVEN a swing turned onto its victim partway through WHEN its phases are compared THEN the edge never changes sides of the handle', () => {
  // Winding up and recovering have no victim; the release and the blow itself do.
  const phases: [string, number, boolean][] = [['windup', 1, false], ['release', 0, true], ['release', 1, true], ['active', 0, true], ['recover', 1, false]];
  for (let d = 0; d < sprites.DIRECTIONS; d++) {
    const facing = d / sprites.DIRECTIONS * Math.PI * 2;
    const strike = [Math.cos(facing), Math.sin(facing)].map(v => Math.round(v * 5) / 4) as [number, number];
    const sides = phases.map(([anim, t, aimed]) => {
      const { j } = sprites.rig({ ...varro, strike: aimed ? strike : undefined }, facing, anim, 'arc', t);
      const haft = screen(j.aim), edge = screen(j.side.map((v: number) => -v));
      return Math.sign(haft[0]! * edge[1]! - haft[1]! * edge[0]!);
    });
    assert.equal(new Set(sides).size, 1, `${d}: ${sides}`);
  }
});

test('GIVEN nobody within reach WHEN an edged weapon swings THEN it comes down straight ahead like a landed blow', () => {
  const joints = (weapon: string, strike?: [number, number]) => sprites.rig({ ...varro, weapon, strike }, 0, 'active', 'arc', 0).j;
  assert.deepEqual(joints('axe'), joints('axe', [1.25, 0]));
  // A point is only turned when there is somebody to turn it onto.
  assert.notDeepEqual(joints('spear'), joints('spear', [1.25, 0]));
});

test('GIVEN each one-sided weapon WHEN it is painted THEN its bright edge lies on the side that leads', () => {
  Object.assign(painter.state, { res: 100, ox: 0, oy: 0 });
  // The highlight along the edge of each, and the weapon it is a kind of.
  const edges: [string, string, string?][] = [['axe', '#ffffff'], ['khopesh', '#fff7b2'], ['glaive', '#ffffff'], ['falx', '#ffffff'],
    ['sica', '#ffffff'], ['hammer', '#ffffff'], ['axe', '#dfc6a9', 'cleaver'], ['axe', '#efe3c6', 'bonesaw'],
    ['glaive', '#ffffff', 'headsman'], ['glaive', '#ffffff', 'orchard']];
  for (const [kind, color, model] of edges) {
    page.trace.log = [];
    painter.weapon(kind, [0, 0, 0], [1, 0, 0], [0, 1, 0], sprites.looks[0], undefined, 1, model);
    const across: number[] = [];
    let path: number[] = [];
    for (const line of page.trace.log) {
      const point = /\.(?:moveTo|lineTo)\([^,]+,([^)]+)\)/.exec(line);
      if (line.includes('beginPath')) path = [];
      else if (point) path.push(Number(point[1]));
      else if (line.endsWith(`Style=${color}`)) across.push(...path);
    }
    const mean = across.reduce((sum, v) => sum + v, 0) / across.length;
    assert.ok(mean < 0, `${model ?? kind}: ${mean}`);
  }
});

test('GIVEN a fighter WHEN only the blade is asked for THEN it is baked apart from the whole body', () => {
  const whole = sprites.get(varro, 0, 'active', 'arc', 0), blade = sprites.get({ ...varro, blade: true }, 0, 'active', 'arc', 0);
  assert.notEqual(blade, whole);
  assert.equal(sprites.get({ ...varro, blade: true }, 0, 'active', 'arc', 0), blade);
});

test('GIVEN a cut that lands WHEN it is drawn THEN its spot is painted over the impact, for a moment, as depth allows', () => {
  const view = renderPage();
  const duel = view.sim.createBattle([
    { entry: { kit: 'murmillo', weapon: 'axe' }, team: 0, name: 'A' },
    { entry: 'duelist', team: 1, name: 'B' }
  ], 36);
  const [a, b] = duel.fighters;
  const action = { id: 1, kind: 'attack', shape: 'arc', weapon: 'axe', windup: .4, active: .1, recover: .3, t: .45, reach: 2 };
  Object.assign(a!, { x: 0, y: 0, facing: 0, action });
  Object.assign(b!, { x: 1.2, y: .5 });
  // What is painted again once everything, the impact marks included, is down.
  const bite = () => {
    view.trace.log = [];
    view.render.draw(duel, 0);
    const log = view.trace.log!;
    const at = log.map(line => line.startsWith('sprites.get(') && line.includes('"weapon":"axe"')).lastIndexOf(true);
    const after = log.slice(at, at + 12);
    if (!after.some(line => line.endsWith('.clip()'))) return null;
    return {
      weaponAlone: log[at]!.includes('"blade":true'),
      brightened: after.some(line => line.endsWith('globalCompositeOperation=lighter')),
      pictures: after.filter(line => line.includes('.drawImage(')).length
    };
  };
  assert.equal(bite(), null);
  view.render.onEvent({ type: 'swing', who: 0, shape: 'arc', angle: 0, reach: 2, spread: 1 }, duel);
  assert.equal(bite(), null);
  view.render.onEvent({ type: 'hit', who: 1, by: 0, damage: 8, style: 'melee', dirX: 1, dirY: 0 }, duel);
  assert.deepEqual(bite(), { weaponAlone: true, brightened: true, pictures: 2 });
  b!.y = -.5;
  assert.deepEqual(bite(), { weaponAlone: false, brightened: false, pictures: 1 });
  b!.y = .5;
  action.t = .52;
  assert.equal(bite(), null);
  action.t = .46;
  a!.action = null;
  assert.equal(bite(), null);
});
