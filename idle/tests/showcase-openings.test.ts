// What a stagger is worth in the showcase: the nearest rival with his hands free goes for the dazed man, and that one blow is critical.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';

const { HadesShowcaseOpenings: Openings, HadesData: { armors }, HadesShowcaseAttacks: Attacks } = scope;

interface Man { index: number; team: number; x: number; y: number; dead: boolean; stunnedUntil: number; readyAt: number; energy: number; action: any; kit: { armor: string }; target?: unknown }
function scene(...spots: [x: number, team: number][]) {
  const fighters: Man[] = spots.map(([x, team], index) => ({ index, team, x, y: 0, dead: false, stunnedUntil: 0, readyAt: 9, energy: 5, action: null, kit: { armor: 'leather' } }));
  const duel = { time: 1, fighters }, openings = Openings.watch(duel, (f: Man) => fighters.filter(o => o.team !== f.team && !o.dead));
  return { duel, fighters, openings, daze(who: number) { fighters[who]!.stunnedUntil = duel.time + 1.05; openings.hear({ type: 'stagger', who }); } };
}

test('GIVEN every kind of bout WHEN somebody is staggered THEN far more often than not a rival lands one critical blow on him in that time, he is seen to be hit by it, and nothing else is called critical', async () => {
  for (const sides of ['knight-sword', 'axe-hammer', 'flail-crossbow', 'knight,sword-axe,blades']) {
    let staggers = 0, used = 0, kills = 0;
    const critical: number[] = [], others: number[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const { duel, men, stage, frame } = await bout(sides, seed), since: (number | undefined)[] = [];
      while (duel.winner === null && duel.time < 90) {
        const hit: number[] = [];
        frame(e => {
          if (e.type === 'stagger') { staggers++; since[e.who] = duel.time; }
          if (e.type !== 'hit') return;
          assert.equal(!!e.critical, !!e.opening || !!e.rear);
          (e.opening ? critical : others).push(e.damage);
          if (!e.opening) return;
          used++;
          assert.ok(duel.time - since[e.who]! < 1.1, `${sides} ${seed}: ${duel.time - since[e.who]!} after he was staggered`);
          since[e.who] = undefined;
          if (men[e.who].dead) kills++;
          else hit.push(e.who);
        });
        for (const who of hit) assert.match(stage.showing(who), /^hurt:/, `${sides} ${seed} at ${duel.time}`);
        for (const { kit } of men) assert.equal(kit.armor, 'leather', 'as he was, whenever he is drawn');
      }
    }
    const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
    assert.ok(staggers > 15 && used > staggers * .6, `${sides}: ${used} of ${staggers}`);
    assert.ok(mean(critical) > mean(others) * 1.4, `${sides}: ${mean(critical)} against ${mean(others)}`);
    assert.ok(kills > 0, `${sides}: some end it`);
  }
});

test('GIVEN a staggered man WHEN several stand around him THEN the one who can be there first goes, breaks off only what is over, and finds the breath', () => {
  const { duel, fighters: [victim, far, near], openings, daze } = scene([0, 0], [4, 1], [2.4, 1]);
  openings.press();
  assert.equal(openings.presses(near), false);
  daze(0);
  near!.action = { t: .35, windup: .3, active: .1, blow: 'slash' };
  openings.press();
  assert.ok(near!.action, 'he sees his blow through');
  assert.deepEqual([openings.presses(near), openings.presses(far), openings.left(far, victim)], [true, false, 0]);
  near!.action = { t: .55, windup: .3, active: .1, again: .5 };
  openings.press();
  assert.ok(near!.action, 'its second half too');
  near!.action = { t: .55, windup: .3, active: .1, fate: 'caught' };
  openings.press();
  assert.ok(near!.action, 'a shield has him');
  near!.action = { t: .55, windup: .3, active: .1 };
  openings.press();
  assert.deepEqual([near!.action, near!.readyAt, near!.energy > 20, near!.target === victim], [null, 1, true, true]);
  // Dazed himself he can not, so the other goes.
  near!.stunnedUntil = 9;
  openings.press();
  assert.ok(openings.presses(far) && !openings.presses(near));
  // Too late to begin anything, and then it is over.
  far!.readyAt = 9;
  duel.time = 1.9;
  openings.press();
  assert.equal(far!.readyAt, 9);
  duel.time = 2.1;
  openings.press();
  assert.equal(openings.presses(far), false);
  assert.equal(openings.left(far, victim), 0);
});

test('GIVEN nobody near, or a man already dead WHEN he is staggered THEN nobody comes', () => {
  const { fighters: [victim, other], openings, daze } = scene([0, 0], [8, 1]);
  daze(0);
  openings.press();
  assert.equal(openings.presses(other), false);
  other!.x = 2;
  victim!.dead = true;
  openings.press();
  assert.equal(openings.presses(other), false);
});

test('GIVEN a staggered man WHEN he is hit THEN the first blow takes more and is the critical one, the next is not, and before and after he is armored as ever', () => {
  const { fighters: [victim], openings, daze } = scene([0, 0], [2, 1]), hit = (more = {}) => { const e: Record<string, unknown> = { type: 'hit', who: 0, damage: 20, critical: true, ...more }; openings.hear(e); return [e['opening'], e['critical']]; };
  openings.expose(true);
  assert.deepEqual([victim!.kit.armor, hit()], ['leather', [false, false]], 'the dice of the game are not told of');
  assert.deepEqual(hit({ rear: true }), [false, true]);
  daze(0);
  assert.deepEqual(hit(), [false, false], 'not in the step he was staggered in');
  openings.expose(true);
  assert.equal(armors[victim!.kit.armor].taken.melee, armors.leather.taken.melee * Openings.HARDER);
  openings.expose(false);
  assert.equal(victim!.kit.armor, 'leather');
  assert.deepEqual(hit({ damage: 0 }), [false, false]);
  assert.deepEqual([hit(), hit()], [[true, true], [false, false]]);
  openings.expose(true);
  assert.equal(victim!.kit.armor, 'leather');
});

test('GIVEN the attacks of everyone WHEN a man is staggered for as long as ever THEN each has at least two that are there in time', async () => {
  for (const [name, fighter] of Object.entries({ sword: 'gladius', hammer: 'maul', flail: 'flail', crossbow: 'arbalest', axe: 'axe', blades: 'blades', knight: 'knight' })) {
    const { cast } = await bout(`${name}-sword`, 1), quick = Object.keys(Attacks.lists[fighter]).filter(blow => cast[0].blows[blow]?.contact < .6);
    assert.ok(quick.length >= 2, `${fighter}: ${quick}`);
  }
});

test('GIVEN a shield knocked out of the way WHEN its bearer is open THEN whoever did it goes for him until the first blow, which is no critical one, and a stagger counts for more', () => {
  const { duel, fighters: [victim, near, far], openings, daze } = scene([0, 0], [2, 1], [3, 1]), hit = () => { const e: Record<string, unknown> = { type: 'hit', who: 0, damage: 20 }; openings.hear(e); return e['opening']; };
  openings.gap(far, victim, duel.time + 1);
  assert.deepEqual([openings.presses(near), openings.presses(far), openings.left(far, victim)], [false, true, 1]);
  openings.expose(true);
  assert.deepEqual([victim!.kit.armor, hit(), openings.presses(far)], ['leather', false, false]);
  daze(0);
  openings.gap(far, victim, duel.time + .5);
  openings.press();
  assert.ok(openings.left(near, victim) > 1, 'the nearest, and for as long as he is dazed');
  victim!.dead = true;
  openings.gap(far, victim, duel.time + 9);
  assert.ok(!openings.presses(far));
});
