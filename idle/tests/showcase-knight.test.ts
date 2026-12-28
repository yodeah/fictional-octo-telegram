// Corvin, the black knight of the showcase: his sword is for one hand or for two, and he exists as a 3D model only, so the
// page has to bring everyone else along into 3D when he is chosen.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, chip, fetchedAll, open, plain, settle } from './showcase-harness.ts';

type Spot = [number, number, number];
interface Pose { joints: { handR: Spot; handL: Spot; aim: Spot; off: Spot; head: Spot } }
interface Clip { name: string; ahead: boolean; times?: number[]; contact?: number; again?: number; poses: Pose[] }
const require = createRequire(import.meta.url), clips = require('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[]; solid: string[] };
const own = clips.of('knight'), clip = (name: string) => own.find(one => one.name === name)!;
const less = (a: Spot, b: Spot) => a.map((v, i) => v - b[i]!) as Spot, dot = (a: Spot, b: Spot) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);

/** How far his left hand is behind the right one along the grip, and how far beside it. */
function grip({ joints: { handR, handL, aim } }: Pose) {
  const blade = aim.map(v => v / Math.hypot(...aim)) as Spot, way = less(handL, handR), behind = -dot(way, blade);
  return { behind, beside: Math.hypot(...way.map((v, i) => v + blade[i]! * behind)) };
}
/** Whether both hands hold the sword in the pose nearest to a moment. */
const both = (name: string, at: number) => {
  const { poses, times } = clip(name), i = times!.reduce((best, t, n) => Math.abs(t - at) < Math.abs(times![best]! - at) ? n : best, 0), { behind, beside } = grip(poses[i]!);
  return behind > .15 && behind < .25 && beside < .02;
};

test('GIVEN a sword for a hand and a half WHEN he strikes THEN the left hand is on the grip for the heavy blows, off it for the quick ones, and joins in between two', () => {
  for (const name of ['cleave', 'sweep', 'pommel']) {
    const { contact } = clip(name);
    assert.ok(both(name, contact! * .5) && both(name, contact!) && !both(name, 0), name);
  }
  for (const name of ['thrust', 'charge', 'kick']) assert.ok(!both(name, clip(name).contact!), name);
  const { contact, again } = clip('double');
  assert.deepEqual([both('double', contact!), both('double', again!)], [false, true]);
  assert.ok(both('brace', .1), 'and he wards off with both');
  for (const { name, poses } of own) for (const { joints } of poses) assert.ok(Object.values(joints).flat().every(v => typeof v !== 'number' || Number.isFinite(v)), name);
  assert.ok(clips.solid.includes('knight') && own.every(one => one.ahead), 'no picture is asked of him');
});

const begin = async (options: Parameters<typeof browser>[0]) => { const at = await open(options); await fetchedAll(at); return at; };
const modelsOf = (at: { fetched: string[] }) => new Set(at.fetched.filter(name => name.startsWith('models/')).map(name => name.replace(/^models\/|\..*/g, ''))), packs = (at: { fetched: string[] }) => at.fetched.filter(name => name.endsWith('.pack'));

test('GIVEN a page of pictures WHEN the knight is chosen THEN all fight in 3D, the address keeps it, and nobody pays for pictures', async () => {
  const at = browser({ choose: true, gl: chip().gl }), pool = at.ids['pool']!.children;
  at.run('showcase');
  at.ids['size1']!.click();
  pool[6]!.click();
  pool[4]!.click();
  for (let i = 0; i < 40; i++) await settle();
  const { HadesShowcase: show } = at.scope;
  assert.deepEqual([[...modelsOf(at)].sort(), packs(at), show.hall.solid], [['axe', 'knight'], [], false], 'they come while they are still looked at');
  at.ids['fight']!.click();
  await show.ready;
  await fetchedAll({ show });
  assert.deepEqual([show.hall.solid, at.ids['solid']!.attributes.get('aria-pressed'), at.scope.location.search, packs(at)], [true, 'true', '?view=3d', []]);
  assert.deepEqual(plain(show.line.map((one: any) => `${one.name}: ${one.arms}`)), ['Corvin: Hand-and-a-half sword', 'Astrid: Axe & round shield']);
  const names = new Set<string>();
  for (let i = 0; i < 40 && show.duel.winner === null; i++) await at.play(2, () => { names.add(show.showing(0)); });
  assert.ok(['cleave', 'thrust', 'double'].every(name => names.has(name)), [...names].join());

  // Switched back to pictures, the others are pictures again; he stays what he is.
  at.ids['solid']!.click();
  for (let i = 0; i < 4000 && at.ids['solid']!.disabled; i++) await settle();
  const [knight, astrid] = show.cast;
  assert.deepEqual([show.hall.solid, knight.turns, astrid.turns, at.scope.location.search], [false, true, undefined, '']);
  await fetchedAll({ show });
  await at.play(1);
  assert.ok(packs(at).length > 0 && packs(at).every(name => name.startsWith('axe/')), 'and nothing is asked for that he does not have');
});

test('GIVEN whoever is next WHEN they are pictures THEN the knight is not among them, and among models he is', () => {
  const { roster, men, modelled, sidesOf } = browser().scope.HadesShowcaseLineup, all = Object.fromEntries(Object.values<any>(men).map(({ fighter }) => [fighter, ['red', 'blue']]));
  assert.deepEqual(plain(modelled), { knight: ['red', 'blue'] });
  const flat = (sides: string[][]) => !sides.flat().includes('knight'), turns = roster(all, undefined, 1), seen = { pictures: 0, models: 0 };
  for (let i = 0; i < 20; i++) seen.pictures += Number(!flat(plain(turns.next(flat))));
  for (let i = 0; i < 20; i++) seen.models += Number(!flat(plain(turns.next())));
  assert.equal(seen.pictures, 0);
  assert.ok(seen.models >= 6, `${seen.models}: he has some catching up to do`);
  assert.deepEqual(plain(roster(all, sidesOf('knight-axe'), 1).next(flat)), [['knight'], ['axe']], 'whoever was chosen comes in any case');
});

test('GIVEN a bout of pictures and one of models WHEN others are surprised by who comes THEN only the models bring the knight', async () => {
  const flat = await begin({ search: '?bout=sword-blades', gl: chip().gl });
  flat.ids['teams']!.click();
  flat.ids['size1']!.click();
  flat.ids['surprise']!.click();
  await flat.show.ready;
  await fetchedAll(flat);
  assert.deepEqual([flat.show.hall.solid, modelsOf(flat).size], [false, 0]);
  const solid = browser({ search: '?view=3d', gl: chip().gl, choose: true, drawn: false });
  solid.run('showcase');
  solid.ids['size1']!.click();
  solid.ids['surprise']!.click();
  const { HadesShowcase: show } = solid.scope;
  await show.ready;
  let came = false;
  for (let i = 0; i < 6 && !came; i++) {
    await fetchedAll({ show });
    came = show.coming.line.some((one: any) => one.man === 'knight');
    const { duel } = show;
    solid.ids['again']!.click();
    for (let n = 0; n < 4000 && show.duel === duel; n++) await settle();
  }
  assert.ok(came);
});

test('GIVEN a browser without WebGL 2 WHEN the knight is asked for THEN it says why he cannot come, and others can be chosen', async () => {
  const at = browser({ search: '?bout=knight-axe' });
  at.run('showcase');
  await at.scope.HadesShowcase.ready;
  assert.match(at.ids['loading']!.textContent, /need 3D graphics \(WebGL 2\)/);
  assert.deepEqual([at.ids['retry']!.hidden, at.ids['teams']!.disabled, at.scope.HadesShowcase.duel], [false, false, undefined]);
});

test('GIVEN a connection that drops while teams are chosen WHEN the knight could not be fetched THEN he is asked for again as the bout begins', async () => {
  const at = browser({ choose: true, gl: chip().gl, broken: 'knight.bin' }), pool = at.ids['pool']!.children, asked = () => at.fetched.filter(name => name === 'models/knight.bin').length;
  at.run('showcase');
  at.ids['size1']!.click();
  pool[6]!.click();
  pool[6]!.click();
  for (let i = 0; i < 40; i++) await settle();
  const early = asked();
  assert.ok(early > 0);
  at.on.broken = '';
  at.ids['fight']!.click();
  const { HadesShowcase: show } = at.scope;
  await show.ready;
  assert.ok(asked() > early && at.ids['gate']!.hidden);
  assert.deepEqual(plain(show.line.map((one: any) => one.name)), ['Corvin', 'Roderic']);
});
