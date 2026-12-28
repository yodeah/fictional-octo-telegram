// Embers, smoke, steam and the way the showcase's arena answers to the fight.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { test } from 'node:test';
import { seeded } from './render-harness.ts';

interface Life {
  mood: { clock: number; heat: number; flares: Float32Array };
  pieces: { depth: number; draw: (ctx: object) => void }[];
  airy: boolean | number; lively: boolean;
  step: (view: View) => void; back: (ctx: object) => void; front: (ctx: object, view: View) => void;
  hear: (e: object, duel: object, impact?: { push: number }) => void;
}
interface View { x: number; y: number; scale: number; width: number; height: number; clock: number }
interface Drawn { from: number; x: number; y: number; wide: number; alpha: number; light: string }

const layout = { grates: [[0, -5.72], [0, 5.72], [8.45, 0]], cracks: [[9, 3], [-9, 3]], bowls: [[4, 3, .66], [-4, 3, .66]] };
const pools = [[-13, 5], [13, 5], [0, 8], [1, 8]];

/** An arena of our own with a clock to wind. */
function arena({ small = false, lava = pools, places = layout, crowd = true, scale = 40 } = {}) {
  const heard: [name: string, ...at: number[]][] = [];
  const brush = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  const scope: any = createContext({
    Math: Object.assign(Object.create(Math), { random: seeded(9) }), document: { createElement: () => ({ getContext: () => brush }) }
  });
  scope.window = scope;
  const file = new URL('../public/engine/showcase-life.js', import.meta.url);
  runInContext(readFileSync(file, 'utf8'), scope, { filename: file.href });
  const dead = Object.fromEntries(['step', 'stir', 'leap', 'cheer'].map(name => [name, (...at: number[]) => { heard.push([name, ...at]); }]));
  const life: Life = scope.HadesShowcaseLife.wake({ layout: places, lava, crowd: crowd ? dead : null, small });
  const view: View = { x: 20 * scale, y: 10 * scale, scale, width: 40 * scale, height: 20 * scale, clock: 5 };
  const seen = (paint: (ctx: object) => void) => {
    const drawn: Drawn[] = [], ctx = {
      globalAlpha: 1, globalCompositeOperation: 'source-over',
      drawImage(_: unknown, from: number, _y: number, _w: number, _h: number, x: number, y: number, wide: number, high: number) {
        drawn.push({ from, x: x + wide / 2, y: y + high / 2, wide, alpha: this.globalAlpha, light: this.globalCompositeOperation });
      }
    };
    paint(ctx);
    assert.deepEqual([ctx.globalAlpha, ctx.globalCompositeOperation], [1, 'source-over'], 'the next one finds the brush as it was');
    return drawn;
  };
  const fighters = [{ x: 0, y: 0 }, { x: 1, y: 5 }], duel = { fighters, winner: null as number | null };
  life.step(view);
  return {
    life, view, heard, duel,
    embers: () => seen(ctx => life.front(ctx, view)), smoke: () => seen(ctx => life.back(ctx)), steam: () => [...life.pieces].flatMap(piece => seen(ctx => piece.draw(ctx))),
    pass(seconds: number, each: () => void = () => {}) {
      for (let i = 0; i < Math.round(seconds * 60); i++) { view.clock += 1 / 60; life.step(view); each(); }
    }
  };
}
const flares = ({ mood }: Life) => [mood.flares[2]!, mood.flares[5]!];

test('GIVEN a machine that cannot afford all of it WHEN half is asked for THEN half the embers and smoke are left', () => {
  const at = arena();
  at.pass(12);
  const all = [at.embers().length, at.smoke().length];
  at.life.airy = .5;
  at.pass(1 / 60);
  const half = [at.embers().length, at.smoke().length];
  assert.ok(half[0]! <= 30 && half[1]! <= 5 && half.every((count, i) => count > 0 && count < all[i]!), `${half} of ${all}`);
});

test('GIVEN a computer or a phone WHEN the arena lives for a while THEN there are never more embers and smoke than allowed, and they rise', () => {
  for (const [small, embers, puffs] of [[false, 60, 10], [true, 24, 5]] as const) {
    const at = arena({ small });
    let most = 0, some = Infinity, most2 = 0;
    at.pass(12, () => {
      most = Math.max(most, at.embers().length);
      some = Math.min(some, at.embers().length);
      most2 = Math.max(most2, at.smoke().length);
    });
    assert.ok(most <= embers && some > embers * .7, `${some} to ${most} embers`);
    assert.equal(most2, puffs);
    const [before, puff] = [at.embers(), at.smoke()];
    at.pass(1 / 60);
    const risen = at.embers().filter((ember, i) => ember.y < before[i]!.y).length;
    assert.ok(risen > before.length * .8);
    assert.ok(at.smoke().filter((one, i) => one.y < puff[i]!.y).length >= puffs - 1);
    assert.ok(before.every(({ alpha, light, wide }) => light === 'lighter' && alpha <= 1 && wide < .5));
    assert.ok(puff.every(({ alpha, light }) => light === 'source-over' && alpha < .75));
  }
});

test('GIVEN a phone WHEN an ember is drawn THEN it is larger in the arena, so that it is still a dot on the screen', () => {
  const widest = (scale: number) => Math.max(...arena({ scale }).embers().map(ember => ember.wide)) * scale;
  assert.ok(widest(15) > 5 && widest(100) > 15);
});

test('GIVEN lava that is out of sight WHEN embers look for a place THEN none is drawn where nobody sees it', () => {
  const at = arena({ lava: [[500, 500]], places: { grates: [], cracks: [], bowls: [] } });
  at.pass(2);
  assert.deepEqual([...at.embers(), ...at.smoke()], []);
  at.life.hear({ type: 'death', who: 0 }, at.duel);
  at.life.hear({ type: 'swing', who: 0, shape: 'slam', angle: 0, reach: 2 }, at.duel);
  at.pass(.5);
  assert.deepEqual([at.embers().length, ...flares(at.life)], [0, 0, 0]);
});

test('GIVEN a hammer WHEN it slams the floor THEN the two nearest vents flare once the shock is there, throw embers and go out again', () => {
  const at = arena({ lava: [] });
  at.duel.fighters[0]!.y = 3;
  at.life.hear({ type: 'swing', who: 0, shape: 'slam', angle: 0, reach: 2 }, at.duel);
  // The man under it, in the same moment.
  at.life.hear({ type: 'hit', who: 1, dirX: 0, dirY: 0 }, at.duel, { push: 1.75 });
  assert.deepEqual(flares(at.life), [0, 0]);
  at.pass(.12);
  assert.ok(flares(at.life)[0]! > .7, `${flares(at.life)}`);
  assert.deepEqual([...at.life.mood.flares.subarray(0, 2)].map(v => Number(v.toFixed(2))), [0, 3.66]);
  assert.deepEqual([...at.life.mood.flares.subarray(3, 5)].map(v => Number(v.toFixed(2))), [9, 1.92]);
  at.pass(.15);
  const high = at.embers().filter(({ x, y }) => Math.abs(x) < 1.2 && y < 3.3 && y > 1);
  assert.ok(high.length > 5, `${high.length} embers fly`);
  at.pass(2);
  assert.deepEqual(flares(at.life), [0, 0]);
});

test('GIVEN blows of every weight WHEN they land THEN only the heavy ones shake the ground and only the hard ones stir the dead', () => {
  const at = arena(), hit = (push?: number) => at.life.hear({ type: 'hit', who: 0, dirX: 0, dirY: 0 }, at.duel, push ? { push } : undefined);
  const stirred = () => at.heard.filter(([name]) => name === 'stir').length;
  hit();
  hit(.5);
  at.pass(.25);
  assert.deepEqual([stirred(), ...flares(at.life)], [0, 0, 0]);
  hit(.93);
  at.pass(.25);
  assert.deepEqual([stirred(), ...flares(at.life)], [1, 0, 0]);
  hit(1.6);
  at.pass(.25);
  assert.ok(stirred() === 2 && flares(at.life).every(power => power > .2));
  at.life.hear({ type: 'swing', who: 0, shape: 'arc', angle: 0, reach: 2 }, at.duel);
  at.life.hear({ type: 'block', who: 0 }, at.duel);
  const alone = arena({ crowd: false });
  alone.life.hear({ type: 'hit', who: 0, dirX: 0, dirY: 0 }, alone.duel, { push: 1.6 });
  alone.life.hear({ type: 'death', who: 0 }, alone.duel);
  alone.pass(.2);
  assert.ok(flares(alone.life)[0]! > .5, 'and without a crowd nothing is missing');
});

test('GIVEN a man beside a grate WHEN his blood falls on it THEN it hisses once in pale steam behind him and glows', () => {
  const at = arena();
  at.life.hear({ type: 'hit', who: 0, dirX: 0, dirY: 1 }, at.duel);
  at.pass(.2);
  assert.deepEqual(at.steam(), [], 'in the middle there is none');
  at.life.hear({ type: 'hit', who: 1, damage: 3 }, at.duel);
  at.pass(.2);
  assert.deepEqual(at.steam(), [], 'and a wound with no direction spills nothing');
  for (let i = 0; i < 3; i++) at.life.hear({ type: 'hit', who: 1, dirX: 0, dirY: 1 }, at.duel);
  assert.ok(at.life.pieces.every(({ depth }) => depth > 4 && depth < 5.72));
  at.pass(.3);
  const steam = at.steam();
  assert.ok(steam.length >= 4 && steam.length <= 6 && steam.every(({ from, alpha }) => from === 96 && alpha < .56));
  assert.ok(flares(at.life)[0]! > .2);
  at.life.airy = false;
  assert.deepEqual([at.steam(), at.embers(), at.smoke()].flat(), []);
  at.life.airy = true;
  at.pass(1);
  assert.deepEqual(at.steam(), []);
});

test('GIVEN a death WHEN the lava surges THEN it is hotter and faster for about two seconds, never jumps, and the dead leap or, at the end, cheer', () => {
  const at = arena(), { mood } = at.life;
  at.life.hear({ type: 'death', who: 1 }, at.duel);
  let before = mood.clock, fastest = 0, hot = 0;
  at.pass(3, () => {
    fastest = Math.max(fastest, mood.clock - before);
    before = mood.clock;
    if (mood.heat > .1) hot += 1 / 60;
  });
  assert.ok(hot > 1.5 && hot < 2.5, `hot for ${hot}`);
  assert.ok(fastest > 2 / 60 && fastest < 3.1 / 60);
  assert.equal(mood.heat, 0);
  at.duel.winner = 1;
  at.life.hear({ type: 'death', who: 0 }, at.duel);
  assert.deepEqual(at.heard.filter(([name]) => name !== 'step'), [['leap', 1, 3.2], ['cheer', 0, 0]]);
  at.life.lively = false;
  const steps = at.heard.length;
  at.pass(.1);
  assert.equal(at.heard.length, steps, 'at a lower step they keep still');
});

test('GIVEN a pause or a hidden tab WHEN the clock stands or leaps THEN nothing moves or flies off', () => {
  const at = arena(), before = at.embers();
  at.life.step(at.view);
  assert.deepEqual(at.embers(), before);
  at.view.clock += 60;
  at.life.step(at.view);
  assert.ok(at.embers().length > 30);
  at.view.clock = 0;
  at.life.step(at.view);
  assert.ok(at.life.mood.clock >= 0);
});
