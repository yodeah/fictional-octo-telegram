// The sprites-*.js files at the edges no fighter reaches: shapes with no length or no side, taken
// part by part so that no guard against dividing by nothing goes unrun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPRITES, spritePage } from './sprite-harness.ts';

const varro = { team: 0, kit: 'murmillo', armor: 'leather', weapon: 'gladius', spare: 'pilum', shield: 'scutum', cracks: 0, frozen: false };
const reaver = { ...varro, kit: 'duelist', armor: 'plate' };

/** A page whose brushes can be called one by one, with every entry kept. */
function parts() {
  const page = spritePage();
  page.trace.log = [];
  const drawn = () => page.trace.log!.length;
  const nothingBroken = () => assert.ok(!page.trace.log!.some(e => e.includes('undefined')));
  return { ...page, P: page.painter, look: page.sprites.looks[0], drawn, nothingBroken };
}

const finite = (values: unknown) => JSON.stringify(values).includes('null') === false;

test('GIVEN a chain with no length WHEN it is walked THEN the last point is returned', () => {
  const { P } = parts();
  assert.deepEqual([...P.along([[1, 2, 3]], .5)], [1, 2, 3]);
  assert.deepEqual([...P.along([[0, 0, 0], [0, 0, 0]], .5)], [0, 0, 0]);
});

test('GIVEN width keys on one station or behind it WHEN a width is read THEN it is one of the keys', () => {
  const { P } = parts();
  assert.equal(P.curve([[0, 1], [0, 2]], 0), 1);
  assert.equal(P.curve([[0, 1], [1, 2]], 2), 2);
  const arm = P.armProfile([0, 0, 0], [0, 0, 0], [0, 0, 0]);
  assert.equal(arm(2), arm(1));
});

test('GIVEN a limb that doubles back on itself WHEN it is sampled and dressed THEN the elbow is halfway and nothing lineless is drawn', () => {
  const { P, drawn } = parts();
  // Doubled back so that its three samples after the first lie ahead, behind and ahead again.
  const lost = P.limbSamples([0, 2, 1, 1.5, -1, -1.25, 1.5].map(x => [x, 0, 0]), () => .1, 3);
  assert.equal(lost.elbow, .5);
  const limb = P.limbSamples([[0, 0, 0], [1, 0, 0]], () => .1);
  let before = drawn();
  P.limbBand(limb, 0, .5, 1, '#fff', false);
  const bare = drawn() - before;
  before = drawn();
  P.limbBand(limb, 0, .5, 1, '#fff', true);
  assert.ok(bare > 0 && drawn() - before > bare);
});

test('GIVEN either hand WHEN it is held open THEN the thumbs point opposite ways', () => {
  const { P, trace } = parts();
  const hand = (left: boolean) => {
    trace.log = [];
    P.openHand([0, 0, 1], [.2, 0, 1], left, '#fff', '#000');
    return trace.log.join();
  };
  assert.notEqual(hand(true), hand(false));
});

test('GIVEN a flat shot and a bow with no side WHEN its frame is set THEN it has no width and no broken number', () => {
  const { P } = parts();
  assert.ok(finite(P.bowAxes([1, 0, 0], [0, 0, 0])));
  assert.equal(P.towardCamera([0, 0, 0]), 0);
});

test('GIVEN nothing to point along WHEN a bolt is carried on a repeating bow THEN it is still painted', () => {
  const { P, look, drawn, nothingBroken } = parts();
  P.weapon('bow', [0, 0, 1], [0, 0, 0], [0, 1, 0], look, { charge: 0, lever: 0, ammo: [0, 0, 1] });
  assert.ok(drawn() > 0);
  nothingBroken();
});

test('GIVEN a draw that is not a number WHEN the recurve is painted THEN its limbs still get drawn', () => {
  const { P, look, drawn } = parts();
  P.championGear.recurve((d: number) => [d, 0, 1], [1, 0, 0], [0, 1, 0], look, { draw: NaN, charge: NaN });
  assert.ok(drawn() > 20);
});

test('GIVEN the string hand late in its recovery WHEN it moves THEN it goes from the quiver to the string', () => {
  const { P } = parts();
  const at = (t: number) => {
    const j = { handR: [0, 0, 1] };
    P.stringHand(j, {}, 'recover', t, (...v: number[]) => v, (...v: number[]) => v, 0, 1);
    return j.handR;
  };
  assert.deepEqual([...at(.75)], [0, 0, 1]);
  assert.notDeepEqual([...at(.6)], [0, 0, 1]);
});

test('GIVEN a melee weapon with no guard of its own WHEN it is taken THEN the hand stays where the pose put it', () => {
  const { P } = parts();
  const pose = P.posture('gladius', 'idle', null, 0);
  const { yaw, pitch, out } = pose;
  P.takeGuard(pose, 'stick', 'idle', 0);
  assert.deepEqual([pose.yaw, pose.pitch, pose.out], [yaw, pitch, out]);
});

test('GIVEN a blow that names no hand height at its end WHEN posed THEN the weapon keeps its own', () => {
  const { P } = parts();
  const { blow } = P.posture('maul', 'windup', 'slam', .5);
  blow.end[2] = null;
  assert.equal(P.posture('maul', 'recover', 'slam', 0).high, P.posture('maul', 'idle', null, 0).high);
});

test('GIVEN a champion facing no number WHEN rigged THEN the joints are made without a throw', () => {
  const { sprites, data } = parts();
  for (const weapon of Object.keys(data.weapons)) {
    for (const anim of ['idle', 'windup', 'stun', 'dead']) {
      assert.ok(sprites.rig({ ...varro, weapon }, NaN, anim, anim === 'windup' ? data.weapons[weapon].shape : null, .5).j);
    }
  }
});

test('GIVEN a fallen robe with its hips on one spot WHEN painted THEN the cloth has no width', () => {
  const { P, drawn, nothingBroken } = parts();
  const at = (z: number) => [0, 0, z];
  const r = (hip: number, knee: number, foot: number, waist: number) => ({
    j: { hipL: at(hip), hipR: at(hip), kneeL: at(knee), kneeR: at(knee), footL: at(foot), footR: at(foot), waist: at(waist) },
    p: { sway: 0 }, P: (...v: number[]) => v, vector: () => at(0), anim: 'brace', t: 0
  });
  const paint = (rig: object, drop?: number) => {
    const queued: { draw(): void }[] = [{ depth: 0, draw() {} } as never];
    P.gown(rig, { cloth: ['#111', '#222'], hem: '#333', drop }, 0, queued, queued.slice());
    for (const part of queued) part.draw();
  };
  P.state.lying = true;
  paint(r(1, .5, 0, 1.1));
  P.state.lying = false;
  // Hem, knee, hip and waist on one level, and then knee and ankle.
  paint(r(1, 1, 0, .95), 0);
  paint(r(1, .91, .82, .86), 0);
  assert.ok(drawn() > 0);
  nothingBroken();
});

test('GIVEN a bare chest whose length points nowhere WHEN painted THEN the bands are still wound', () => {
  const { P, sprites, drawn } = parts();
  const spec = { ...varro, appearance: { skin: '#a70', hair: 'Cropped', color: '#222', gender: 'Woman', bare: true, unarmed: true } };
  const r = sprites.rig(spec, -Math.PI / 2, 'idle', null, 0);
  Object.assign(r, { anim: 'idle', t: 0 });
  r.P = () => [0, 0, 1];
  r.j.elbowL = r.j.handL;
  P.championFigure(spec, -Math.PI / 2, r);
  assert.ok(drawn() > 0);
});

test('GIVEN a closed helm facing no number WHEN its guard is painted THEN no panel of it is', () => {
  const { P, sprites, look, drawn } = parts();
  const r = sprites.rig(reaver, NaN, 'idle', null, 0);
  const before = drawn();
  P.head(r, reaver, look, NaN);
  assert.ok(drawn() > before);
});

test('GIVEN the painter\'s files WHEN each page and tool lists its scripts THEN they come in load order', () => {
  for (const page of ['public/fight.html', 'public/sprite-preview.html', 'tools/rooms.html', 'tools/pack-camera.html',
    '../tools/contact-sheet.html', '../tools/sprites.html']) {
    const html = readFileSync(new URL('../' + page, import.meta.url), 'utf8');
    assert.deepEqual([...html.matchAll(/engine\/(sprites[a-z-]*)\.js"/g)].map(m => m[1]), SPRITES, page);
  }
});

test('GIVEN a fighter struck down WHEN the fall is posed THEN the head is already back in the first frame and only goes on down', () => {
  const { P } = parts();
  for (const spec of [varro, { ...varro, weapon: 'maul', shield: null }, { ...reaver, weapon: 'bow', shield: null }]) {
    // Facing 0 the body falls toward -x.
    const tilt = (shape: string | null, t: number) => { const [x, , z] = P.rig(spec, 0, 'dead', shape, t).j.head; return Math.atan2(-x, z) * 180 / Math.PI; };
    const fall = Array.from({ length: 16 }, (_, i) => tilt('felled', i / 15));
    assert.ok(fall[0]! > 15 && tilt(null, 0) < 5, `${spec.weapon} ${fall[0]}`);
    assert.ok(fall.every((at, i) => !i || at > fall[i - 1]!), `${spec.weapon} never comes back up`);
    assert.ok(Math.abs(fall[15]! - tilt(null, 1)) < 1, 'both falls end alike');
  }
});

test('GIVEN the slow motion of a last blow WHEN the fall is baked THEN it has twice the pictures of a plain one', () => {
  const { sprites } = parts();
  const pictures = (shape: string | null) => new Set(Array.from({ length: 61 }, (_, i) => sprites.get(varro, 0, 'dead', shape, i / 60))).size;
  assert.equal(pictures('felled'), 16);
  assert.equal(pictures(null), 8);
});
