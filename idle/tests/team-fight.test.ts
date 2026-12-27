// Two against two with the hand-animated blows: the page, the moves it needs and the blue team's colors.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser, folder, type Rect } from './compare-harness.ts';

type Point = [number, number, number];
interface Clip { name: string; loop: boolean; poses: { joints: Record<string, Point> }[] }
const require = createRequire(import.meta.url);
const { samples, run } = require('../../tools/gladiator/moves.cjs') as { samples: () => Clip[]; run: (heavy: boolean, count?: number) => Clip['poses'] };
const set = new URL('sprites/weighty-moves/', folder);

test('GIVEN a run under a load WHEN its stride is measured THEN the planted foot goes back evenly and the maul rides on his shoulder', () => {
  for (const heavy of [false, true]) {
    const poses = run(heavy, 24);
    // The left foot is down for the second half of the stride.
    const steps = poses.slice(12).map(({ joints: { footL } }, i, all) => i ? all[i - 1]!.joints['footL']![0] - footL![0] : 0).slice(1);
    assert.ok(steps.every(step => step > 0 && Math.abs(step - steps[0]!) < .02), steps.map(s => s.toFixed(3)).join());
    assert.ok(poses.slice(13).every(({ joints: { footL } }) => footL![2] < .001));
    const hips = poses.map(pose => pose.joints['hipL']![2]);
    assert.ok(Math.max(...hips) - Math.min(...hips) > (heavy ? .1 : .07), 'the body drops at each landing');
  }
  for (const { joints: { handR, aim, shoulderR } } of run(true)) {
    const along = (shoulderR![0] - handR![0]) / aim![0], over = handR![2] + aim![2] * along - shoulderR![2];
    assert.ok(over > -.05 && over < .3, `the haft lies on the shoulder: ${over.toFixed(2)}`);
  }
});

test('GIVEN the baked moves WHEN they are held against the animation THEN every facing has every clip a bout can ask for', () => {
  const counts = Object.fromEntries(samples().map(clip => [clip.name, clip.poses.length]));
  for (let facing = 0; facing < 16; facing += 2) {
    const baked = JSON.parse(readFileSync(new URL(`${facing}-scutum.json`, set), 'utf8')) as Record<string, Rect[]>;
    assert.deepEqual(Object.entries(baked).map(([name, frames]) => [name, frames.length]).sort(), Object.entries(counts).sort());
  }
  for (const held of ['', 'hammer:']) for (const name of ['run', 'dash', 'hurt', 'stun', 'brace', 'dead', 'active:kick']) assert.ok(counts[held + name], held + name);
});

test('GIVEN the red team’s sheets WHEN they are dyed for the blue team THEN cloth turns blue and skin, gold and clear pixels stay', () => {
  const { dyeBlue } = (browser().page.scope as any).HadesSculptedFrames;
  const pixels = new Uint8ClampedArray([190, 30, 48, 255, 236, 178, 140, 255, 140, 72, 69, 255, 222, 170, 60, 255, 0, 0, 0, 0]);
  const before = [...pixels];
  dyeBlue(pixels);
  assert.ok(pixels[2]! > pixels[0]! * 2, 'crimson is blue');
  assert.deepEqual([...pixels.slice(4)], before.slice(4));
});

test('GIVEN a phone WHEN the sheets load smaller THEN a picture still covers the same ground', async () => {
  const full = await browser().load('weighty-moves'), small = await browser().load('weighty-moves', { scale: .5 });
  await Promise.all([full.prepare(0), small.prepare(0)]);
  const a = full.clip(0, 'hammer:run', .5)!, b = small.clip(0, 'hammer:run', .5)!;
  assert.deepEqual([a.x, a.y, a.w, a.h], [b.x, b.y, b.w, b.h]);
  assert.equal(b.image.width, Math.round(a.image.width / 2));
  assert.equal(full.clip(0, 'no such clip', 0), undefined);
});

function open(missing = '', width = 1200) {
  const at = browser(missing);
  (at.page.scope as any).innerWidth = width;
  at.run('team-fight');
  const fight = (at.page.scope as any).HadesTeamFight;
  const choose = (value: string) => at.elements['looks']!.children.find(b => b.dataset.value === value)!.fire('click');
  const painted = (calls: string[]) => calls.filter(call => call.startsWith('sprites.get('));
  return { ...at, fight, choose, painted, says: (id: string) => at.elements[id]!.textContent };
}

test('GIVEN two against two WHEN it opens THEN a sword and a maul stand on each side and red moves the new way', async () => {
  const { fight, play, painted, says } = open();
  assert.match(says('status'), /Loading/);
  assert.equal(says('red'), 'Red · today');
  assert.equal(painted(play(.4)).length, 80, 'all four are painted, with a shadow each, until the pictures are there');
  await fight.ready;
  assert.deepEqual([says('red'), says('blue')], ['Red · new', 'Blue · today']);
  assert.deepEqual([...fight.duel.fighters].map(f => `${f.team} ${f.weapon}`), ['0 gladius', '0 maul', '1 gladius', '1 maul']);
  assert.equal(painted(play(.4)).length, 40, 'only the blue pair is painted by code');
});

test('GIVEN two against two WHEN everyone moves the new way THEN whole bouts play with a picture for every moment', async () => {
  const { fight, play, painted, choose, elements } = open('', 390);
  await fight.ready;
  choose('new');
  const first = fight.duel, asked = new Set<string>();
  for (let i = 0; i < 100 && fight.duel === first; i++) for (const call of painted(play(1.2))) asked.add(call);
  assert.deepEqual([...asked], [], 'none falls back to the painted fighter');
  assert.notEqual(first.winner, null);
  assert.notEqual(fight.duel, first, 'the next bout begins by itself');
  choose('today');
  assert.equal(painted(play(.4)).length, 80);
  const second = fight.duel;
  elements['again']!.fire('click');
  assert.notEqual(fight.duel, second);
});

test('GIVEN a new hammer blow WHEN it lands THEN the victim is thrown and reels, and a painted one follows the game', async () => {
  const { fight, choose, play } = open();
  await fight.ready;
  const reeling = (look: string) => {
    choose(look);
    let most = 0;
    for (let i = 0; i < 300; i++) {
      play(.08);
      for (const f of fight.duel.fighters) if (!f.dead) most = Math.max(most, Math.hypot(f.vx, f.vy));
    }
    return most;
  };
  assert.ok(reeling('new') > 6);
  assert.ok(reeling('today') > 3);
});

test('GIVEN missing moves WHEN two against two opens THEN it says so and everyone fights as today', async () => {
  const { fight, says, play, painted } = open('weighty-moves/manifest.json');
  await fight.ready;
  assert.match(says('status'), /could not load/);
  assert.equal(painted(play(.4)).length, 80);
});

test('GIVEN the two against two page WHEN its scripts are read THEN they are the blow comparison’s, with its own', () => {
  const scripts = (name: string) => [...readFileSync(new URL(name, folder), 'utf8').matchAll(/engine\/([\w-]+)\.js"/g)].map(m => m[1]!);
  assert.deepEqual(scripts('team-fight.html'), scripts('blow-compare.html').map(name => name === 'blow-compare' ? 'team-fight' : name));
});
