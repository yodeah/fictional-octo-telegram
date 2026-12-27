// The hand-animated blows, their baked pictures and the page that shows them against today's.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, folder, type Rect } from './compare-harness.ts';

type Point = [number, number, number];
interface Moment { joints: Record<string, Point>; loose: Record<string, Point>; sway: number; wake: [Point, Point][] | null }
interface Impact { push: number; stagger: number; lift: number; freeze: number }
interface Blow { name: string; loop: boolean; times: number[]; contact: number; seconds: number; impact: Impact; poses: Moment[] }
const require = createRequire(import.meta.url);
const { samples, animate, blows } = require('../../tools/gladiator/blows.cjs') as {
  samples: () => Blow[]; animate: (name: string) => (time: number) => Moment; blows: Record<string, { contact: number; seconds: number }>;
};
const { impact } = require('../../tools/gladiator/weights.cjs') as { impact: (striker: string, speed: number, victim?: string[]) => Impact };
const struck = samples().filter(blow => !blow.loop);
const set = new URL('sprites/weighty-varro/', folder);
const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const tipOf = ({ joints: { handR, aim } }: Moment): Point => [0, 1, 2].map(i => handR![i]! + aim![i]! * .9) as Point;
/** The moment something moves fastest. */
const peak = (at: (time: number) => Point, seconds: number) => {
  const speeds = Array.from({ length: Math.floor(seconds * 200) }, (_, i) => apart(at(i / 200), at((i + 1) / 200)));
  return speeds.indexOf(Math.max(...speeds)) / 200;
};

test('GIVEN a hand-animated blow WHEN it plays THEN no limb stretches, no foot sinks and it ends in the guard it began in', () => {
  for (const [name, { seconds }] of Object.entries(blows)) {
    const at = animate(name);
    for (let t = 0; t <= seconds; t += .01) {
      const { joints: j } = at(t);
      for (const [a, b, length] of [['shoulderR', 'elbowR', .51], ['elbowR', 'handR', .48], ['shoulderL', 'elbowL', .51], ['elbowL', 'handL', .48], ['hipL', 'kneeL', .7], ['hipR', 'kneeR', .7]] as const) {
        assert.ok(Math.abs(apart(j[a]!, j[b]!) - length) < .01, `${name} ${t.toFixed(2)} ${a}`);
      }
      assert.ok(j['footL']![2] > -.001 && j['footR']![2] > -.001, `${name} ${t.toFixed(2)} feet`);
    }
    // To a third of a pixel.
    for (const joint of ['handR', 'handL', 'head', 'footL', 'aim']) assert.ok(apart(at(0).joints[joint]!, at(seconds).joints[joint]!) < .003, `${name} ${joint}`);
  }
});

test('GIVEN the slash WHEN it comes down THEN the hips lead, the blade is last, and it is fastest as it lands', () => {
  const at = animate('slash'), { contact, seconds } = blows['slash']!;
  const hips = peak(t => at(t).joints['hipR']!, seconds), blade = peak(t => tipOf(at(t)), seconds);
  assert.ok(hips < blade, `${hips} ${blade}`);
  assert.ok(Math.abs(blade - contact) < .03, String(blade));
  assert.ok(at(contact).wake, 'it leaves a smear');
  assert.equal(at(0).wake, null);
  assert.ok(at(contact).sway > 1, 'crest and cloth drag behind the lunge');
});

test('GIVEN the shield slam WHEN it lands THEN the body goes in behind the shield and the sword arm is thrown back', () => {
  const at = animate('slam'), { contact } = blows['slam']!;
  const coiled = at(.11).joints, driven = at(contact).joints, through = at(.32).joints;
  assert.ok(driven['handL']![0] - coiled['handL']![0] > 1.2, 'the shield is driven out');
  assert.ok(driven['hipL']![0] - coiled['hipL']![0] > .6, 'with the hips behind it');
  assert.ok(through['handR']![0] < through['chest']![0], 'the sword arm goes the other way');
});

test('GIVEN the hammer WHEN it is swung THEN the legs heave it, it goes once over his head and both hands keep hold', () => {
  const at = animate('hammer'), { contact, seconds } = blows['hammer']!;
  const hips = (time: number) => at(time).joints['hipR']![2], head = (time: number) => at(time).joints['handR']![2] + at(time).joints['aim']![2] * 1.14;
  assert.ok(hips(.24) < hips(0) - .2, 'he sinks under it');
  assert.ok(hips(.5) > hips(.24) + .4, 'and stands up into it');
  assert.ok(head(.55) > 3.4 && head(contact) < head(.55) - 1.5, 'it falls from over his head');
  assert.ok(hips(.71) < hips(.5) - .5, 'and his weight goes down with it');
  for (let t = 0; t <= seconds; t += .02) {
    const { handL, handR, aim } = at(t).joints, along = apart(handL!, handR!) / Math.hypot(...aim!);
    assert.ok(apart(handL!, [0, 1, 2].map(i => handR![i]! + aim![i]! * along) as Point) < .03, `${t.toFixed(2)} both hands are on the haft`);
  }
});

test('GIVEN what he wears WHEN a blow throws him about THEN every piece gives on its strap and hangs still in the guard', () => {
  for (const name of Object.keys(blows)) {
    const at = animate(name), { contact } = blows[name]!;
    for (const piece of ['helmet', 'pauldron', 'manica', 'baldric', 'belt', 'greave']) {
      const give = Math.max(...Array.from({ length: 20 }, (_, i) => Math.hypot(...at(contact - .05 + i * .01).loose[piece]!)));
      assert.ok(give > .004 && give < .08, `${name} ${piece} ${give}`);
      assert.ok(Math.hypot(...at(0).loose[piece]!) < .004, `${name} ${piece} at rest`);
    }
  }
});

test('GIVEN a hit WHEN its weight is worked out THEN heavier and faster blows throw him further, and his own weight holds him', () => {
  const [slash, slam, hammer] = struck.map(blow => blow.impact) as [Impact, Impact, Impact];
  for (const key of ['push', 'stagger', 'freeze'] as const) assert.ok(slash[key] < slam[key] && slam[key] < hammer[key], key);
  assert.ok(Math.abs(slash.push - .45) < .05, 'a gladius pushes as it does in the game today');
  assert.ok(hammer.lift > .1 && slash.lift === 0, 'only real weight takes him off his feet');
  assert.ok(impact('maul', 50).push > impact('maul', 30).push);
  assert.ok(impact('maul', 50, ['gladius']).push > impact('maul', 50).push, 'without his shield he goes further');
});

test('GIVEN the baked blows WHEN they are held against the animation THEN every facing has every picture and its time', async () => {
  const { blows: baked, step } = JSON.parse(readFileSync(new URL('manifest.json', set), 'utf8'));
  assert.equal(step, 2);
  for (const { name, times, contact, seconds, impact: hit, poses } of struck) {
    assert.deepEqual(baked[name], { times, contact, seconds, impact: hit });
    assert.ok(times.includes(contact), `${name} has a picture of the hit`);
    for (let facing = 0; facing < 16; facing += step) {
      const sheet = JSON.parse(readFileSync(new URL(`${facing}-scutum.json`, set), 'utf8')) as Record<string, Rect[]>;
      assert.equal(sheet[name]!.length, poses.length);
      assert.ok(existsSync(new URL(`${facing}-scutum.webp`, set)));
    }
  }
  const frames = await browser().load('weighty-varro');
  assert.equal(frames.blow(0, 'slash', 0), undefined, 'nothing before its sheet is there');
  await frames.prepare(0);
  const { slash } = JSON.parse(readFileSync(new URL('0-scutum.json', set), 'utf8')) as Record<string, Rect[]>;
  const wide = (time: number) => Math.round(frames.blow(0, 'slash', time)!.w * 100);
  const times = samples()[0]!.times;
  assert.equal(wide(-1), slash![0]![2]);
  assert.equal(wide(.29), slash![times.indexOf(.29)]![2]);
  assert.equal(wide(9), slash!.at(-1)![2]);
});

function open(missing = '') {
  const at = browser(missing);
  at.elements['facing']!.value = '0';
  at.run('blow-compare');
  const compare = (at.page.scope as any).HadesBlowCompare;
  const press = (id: string, value: string) => at.elements[id]!.children.find(b => b.dataset.value === value)!.fire('click');
  const events: { type: string; heavy?: boolean; damage?: number }[] = [];
  const render = (at.page.scope as any).HadesRender, tell = render.onEvent;
  render.onEvent = (e: { type: string }, duel: unknown) => { events.push(e); tell(e, duel); };
  return { ...at, compare, press, events, title: () => at.elements['showing']!.textContent };
}

test('GIVEN the blow comparison WHEN it plays in turn THEN today and new follow each other with one hit each', async () => {
  const { compare, press, events, play, title, elements } = open();
  assert.match(title(), /Loading/);
  play(3);
  assert.equal(compare.showing.fresh, false, 'today’s is shown while the new one loads');
  await compare.ready;
  assert.equal(title(), 'Slash · New');
  events.length = 0;
  assert.ok(play(2.4).some(call => call.includes('drawImage')));
  assert.deepEqual(events.map(e => [e.type, e.heavy]), [['hit', false]], 'the new one draws its own smear, and a gladius is light');
  assert.equal(title(), 'Slash · Today');
  play(1.5);
  assert.deepEqual(events.slice(1).map(e => [e.type, e.heavy, e.damage]), [['swing', false, undefined], ['hit', false, 15]]);
  press('blows', 'slam');
  assert.equal(title(), 'Shield slam · Today');
  assert.equal(elements['blows']!.children[1]!.attributes.get('aria-pressed'), 'true');
  events.length = 0;
  play(1);
  assert.deepEqual(events.map(e => e.type), ['hit'], 'a shield leaves no blade trail');
  press('blows', 'hammer');
  events.length = 0;
  play(1.7);
  assert.deepEqual(events.map(e => [e.type, e.heavy]), [['swing', true], ['hit', true]]);
  press('versions', 'new');
  assert.ok(play(2.4).some(call => call.includes('"stun"')), 'the hammer throws him off his feet');
  press('blows', 'slam');
  press('versions', 'new');
  play(6);
  assert.equal(title(), 'Shield slam · New');
  press('versions', 'today');
  play(6);
  assert.equal(title(), 'Shield slam · Today');
});

test('GIVEN a new blow WHEN it lands THEN time stops for longer than today and the victim is thrown further', async () => {
  const { compare, press, play } = open();
  await compare.ready;
  const freeze = (version: string) => {
    press('versions', version);
    let longest = 0;
    for (let i = 0; i < 40; i++) { play(.04); longest = Math.max(longest, compare.showing.frozen); }
    return longest;
  };
  assert.ok(freeze('new') > freeze('today'));
});

test('GIVEN missing pictures WHEN the blow comparison opens THEN it says so and keeps showing today', async () => {
  const { compare, play, title } = open('weighty-varro/manifest.json');
  await compare.ready;
  assert.match(title(), /could not load/);
  play(4);
  assert.equal(compare.showing.fresh, false);
});

test('GIVEN the blow comparison page WHEN its scripts are read THEN they are Sprite Preview’s, with the two of its own', () => {
  const scripts = (name: string) => [...readFileSync(new URL(name, folder), 'utf8').matchAll(/engine\/([\w-]+)\.js"/g)].map(m => m[1]!);
  assert.deepEqual(scripts('blow-compare.html'), [...scripts('sprite-preview.html').filter(n => !['sprite-preview', 'varro-frames'].includes(n)), 'sculpted-frames', 'blow-compare']);
});
