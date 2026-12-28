// Isidor, the wizard of the showcase: the staff in his hands, the crossbow man's dagger in the other one, his fire and how he is suddenly
// somewhere else. On the shipped model and the real bout; only the graphics chip is left out.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';
import { chip, fetchedAll, open } from './showcase-harness.ts';

type Spot = [number, number, number];
interface Pose { joints: { handR: Spot; handL: Spot; aim: Spot; off: Spot }; feed: number; knife?: boolean; placed?: object; tumble?: object }
interface Clip { name: string; times?: number[]; contact?: number; seconds: number; poses: Pose[] }
const { of, solid } = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[]; solid: string[] };
const own = of('wizard'), clip = (name: string, clips = own) => clips.find(one => one.name === name)!;
const { HadesShowcaseSpells: Spells, HadesShowcaseAttacks: Attacks, HadesSimCore: Core } = scope;
const unit = (a: number[]) => a.map(v => v / Math.hypot(...a)), at = ({ times, contact, poses }: Clip) => poses[times!.findIndex(t => t >= contact!)]!;

test('GIVEN a staff WHEN he strikes, wards, casts or vanishes THEN its foot stays out of the sand, both hands are on it for strokes and wards, and it runs out through them for reach', () => {
  assert.ok(solid.includes('wizard'));
  for (const { name, poses } of own) for (const [i, { joints: { handR, aim }, feed, placed, tumble }] of poses.entries()) {
    if (placed || tumble) continue;
    const up = unit(aim)[2]!;
    assert.ok(Number.isFinite(feed) && feed < .9, `${name} ${i}: ${feed}`);
    if (up > .2) assert.ok(handR[2] + up * (feed - 1.28) > .029, `${name} ${i}: the foot is in the sand`);
  }
  for (const name of ['smash', 'sweep', 'jab', 'brace', 'brace:right', 'brace:deflect', 'brace:high']) {
    const { joints: { handR, handL, aim }, feed } = at(clip(name)), way = unit(aim), off = handL.map((v, i) => v - handR[i]!), along = off.reduce((sum, v, i) => sum + v * way[i]!, 0);
    assert.ok(Math.abs(along + .42) < .06 && Math.hypot(...off.map((v, i) => v - way[i]! * along)) < .03, `${name}: ${along}`);
    assert.ok(name.startsWith('brace') || feed > .3, `${name} reaches ${feed} farther`);
  }
});

test('GIVEN the crossbow man\'s dagger WHEN the wizard uses it THEN it is the same thrust seen in a mirror, from his belt and back', () => {
  const mine = clip('dagger'), his = clip('dagger', of('arbalest'));
  assert.deepEqual([mine.times, mine.contact, mine.seconds], [his.times, his.contact, his.seconds]);
  const [x, y, z] = at(mine).joints.handL, [a, b, c] = at(his).joints.handR;
  assert.ok(Math.hypot(x - a, y + b, z - c) < .15, `${[x, y, z]} against ${[a, -b, c]}`);
  assert.deepEqual([mine.poses[0]!.knife, at(mine).knife, mine.poses.at(-1)!.knife], [undefined, true, undefined]);
});

test('GIVEN the wizard against everyone WHEN they fight THEN he throws fire, draws the dagger on whoever is close and strikes with the staff a little farther off, wards with it, and vanishes from under a blow to free sand', async () => {
  const used: Record<string, number> = {}, blinks: number[] = [], from: number[] = [], begun: number[] = [], close: Record<string, number> = {};
  let burned = 0, warded = 0, dodged = 0;
  for (const other of ['sword', 'hammer', 'flail', 'crossbow', 'axe', 'blades', 'knight']) for (const seed of [1, 2]) {
    const { duel, men, step, wits } = await bout(`wizard-${other}`, seed), [he, rival] = men;
    while (duel.winner === null && duel.time < 120) {
      const before = he.hp, last = he.action;
      step((e: any, blow: any) => {
        const { flame } = duel.projectiles.at(-1) ?? {};
        if (e.type === 'shoot' && e.who === 0 && flame) from.push(Math.hypot(flame.x - he.x, flame.y - he.y));
        if (e.type === 'hit' && e.by === 0 && blow?.line.magic === 'flame') burned++;
        if (e.type === 'parry' && e.who === 0 && e.blade) warded++;
        if (e.type !== 'blink') return;
        blinks.push(Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y));
        assert.ok(Math.hypot(rival.x - e.to.x, rival.y - e.to.y) > 2.8, 'far from whoever was at him');
        assert.equal(Core.constrain(duel.arena, { ...e.to, size: 1 }), false, 'on the sand');
        assert.equal(he.hp, before, 'unhurt');
        if (rival.action?.fate === 'slipped') dodged++;
      });
      if (!he.action?.blow || he.action === last || he.action.room === null) continue;
      const away = Math.hypot(rival.x - he.x, rival.y - he.y);
      begun.push(away);
      if (away < 2.6) close[he.action.blow] = (close[he.action.blow] ?? 0) + 1;
    }
    assert.notEqual(duel.winner, null, `${other} ${seed} ends`);
    for (const name of wits.past[0]) used[name] = (used[name] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(used).sort(), Object.keys(Attacks.lists.wizard).sort(), 'he does all he can');
  const { dagger = 0, ...others } = close;
  assert.ok(dagger > 2 * Object.values(others).reduce((sum, count) => sum + count, 0), JSON.stringify(close));
  assert.ok(used['smash']! + used['sweep']! + used['jab']! > 40, JSON.stringify(used));
  assert.ok(burned > 10 && warded > 5 && dodged > 0, `${burned} burned, ${warded} warded, ${dodged} dodged`);
  assert.ok(blinks.length > 10 && blinks.every(far => far > 3.5), `${blinks}`);
  assert.ok(Math.max(...from) > 1.5, 'the fire begins at the lantern');
  assert.ok(begun.length > 50 && Math.max(...begun) < 5.5, `he strikes at nobody who is far away: ${Math.max(...begun)}`);
});

test('GIVEN somebody crowds him WHEN he is stunned before he is gone, has no breath or no room THEN he stays where he is', () => {
  const make = (more: object = {}, arena: object = { a: 12, b: 9, obstacles: [] }) => {
    const he = { index: 0, x: 0, y: 0, vx: 1, vy: 1, team: 0, dead: false, action: null, stunnedUntil: 0, energy: 100, readyAt: 0, safeUntil: 0, facing: 0, ...more }, rival = { index: 1, x: 1.5, y: 0, team: 1, dead: false, action: null };
    const duel = { time: 5, arena, fighters: [he, rival], events: [] as { type: string }[], projectiles: [] };
    const own = Spells.spells(duel, { dice: () => 0, shoots: () => false, fighterOf: (f: object) => f === he ? 'wizard' : 'maul', foesOf: (f: object) => f === he ? [rival] : [he] });
    return { he, rival, duel, step: (f: object = he) => own.step(f, 1 / 60) };
  };
  const free = make();
  assert.equal(free.step(free.rival), undefined, 'nobody else can');
  assert.deepEqual({ ...free.step() }, { who: 0, how: 'blink', at: 5 + Spells.GONE });
  assert.equal(free.step(), undefined);
  assert.equal(free.he.x, 0, 'not yet');
  free.duel.time += Spells.GONE;
  free.step();
  assert.ok(Math.hypot(free.he.x, free.he.y) > 3.9 && free.duel.events[0]!.type === 'blink');
  free.duel.time += 1;
  assert.equal(free.step(), undefined, 'he has to rest first');

  const stunned = make();
  stunned.step();
  Object.assign(stunned.he, { stunnedUntil: 9 });
  stunned.duel.time += Spells.GONE;
  stunned.step();
  assert.deepEqual([stunned.he.x, stunned.duel.events.length], [0, 0]);
  assert.equal(make({ energy: 5 }).step(), undefined, 'no breath');
  assert.equal(make({}, { a: 3, b: 3, obstacles: [] }).step(), undefined, 'no room');
  // Nor where a friend stands.
  const { he, rival, duel } = make(), all = { ...duel, fighters: [he, rival, { index: 2, x: -5.2, y: 0, dead: false }] }, spot = Spells.refuge(all, he, [rival]);
  assert.ok(Math.hypot(spot.x + 5.2, spot.y) >= 1.6);
});

test('GIVEN the page WHEN the wizard fights on it THEN fire and vanishing are drawn, and the shot is put back as it was', async () => {
  const page = await open({ search: '?bout=wizard-axe&view=3d', gl: chip().gl }), { show } = page;
  await fetchedAll(page);
  let flames = 0, cold = 0;
  const heard = show.arena.hear;
  show.arena.hear = (e: any, ...rest: unknown[]) => { if (e.magic === 'flame') flames++; if (e.type === 'blink') cold++; heard(e, ...rest); };
  const clean: boolean[] = [];
  await page.play(60, () => { for (const p of show.duel.projectiles) if (p.flame) clean.push(p.cast === undefined && p.weapon === 'wizard:fire'); });
  assert.ok(flames > 0 && cold > 0 && clean.length > 10 && clean.every(Boolean), `${flames} fires, ${cold} vanished, ${clean.length} pictures`);
});
