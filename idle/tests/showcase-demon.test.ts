// Azramel, the demon lord of the showcase, who is made to stand alone against several: bats, wings, a ring of fire, and a blow from behind out of
// nowhere. The rules on the shipped model and the real bout, the drawing on a canvas that only writes down what is asked of it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';
import { chip, fetchedAll, open } from './showcase-harness.ts';

interface Clip { name: string; contact?: number; seconds: number; travel?: number[][]; poses: { wings?: { open: number } }[] }
const { of } = createRequire(import.meta.url)('../../tools/gladiator/clips.cjs') as { of: (fighter: string) => Clip[] };
const { HadesShowcaseDemon: Demon, HadesShowcaseAttacks: Attacks, HadesShowcaseLineup: Lineup, HadesShowcaseBats: Bats, HadesShowcaseWard: Ward, HadesSimCore: Core } = scope;
const own = Attacks.lists.demon, away = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y), turned = (a: number) => Math.abs(Core.angleDiff(a, 0)), plain = (value: unknown) => JSON.parse(JSON.stringify(value));

test('GIVEN the demon lord WHEN his clips are keyed THEN every power has one, his wings open wide for the ring of fire and one beat carries him back as far as the rules say', () => {
  const clips = Object.fromEntries(of('demon').map(clip => [clip.name, clip]));
  for (const name of [...Object.keys(own), 'brace:bats', 'brace:wings', 'brace:veil', 'dead', 'dead:knees']) assert.ok(clips[name], name);
  assert.ok(Math.max(...clips['nova']!.poses.map(({ wings }) => wings!.open)) > .85);
  assert.equal(clips['brace:wings']!.travel!.at(-1)![0], -Demon.BACK);
});

test('GIVEN he is more than a man WHEN his moves are keyed THEN he runs with the point before him, strikes sooner than a man with a sword as long, and is as much bigger in his clips as in his model', () => {
  const require = createRequire(import.meta.url), { SIZE } = require('../../tools/gladiator/demon.cjs') as { SIZE: number };
  assert.ok(SIZE >= 1.1 && SIZE <= 1.15);
  assert.ok(readFileSync(new URL('../../tools/gladiator/live_kit.py', import.meta.url), 'utf8').includes(`'hanging': winged, 'size': ${SIZE},`));
  const clips = Object.fromEntries((of('demon') as any[]).map(clip => [clip.name, clip])), man = require('../../tools/gladiator/knight.cjs').blows as Record<string, { contact: number }>;
  for (const { joints } of clips['run'].poses) assert.ok(joints.aim[0] > .5 && joints.handR[0] > .3 && joints.aim[2] > 0, `${joints.handR} ${joints.aim}`);
  assert.ok(clips['cleave'].contact < man['cleave']!.contact * .9 && clips['pierce'].contact < .3 && clips['reap'].contact < .4);
});

test('GIVEN one against two or three WHEN they fight THEN he uses all he has, falls apart into bats and is unhurt until he stands elsewhere, and leaps back out of reach', async () => {
  const used = new Set<string>(), flown: number[] = [], leaps: number[] = [];
  for (const [sides, seed] of [['demon-knight,axe', 1], ['demon-sword,crossbow', 2], ['demon-hammer,wizard', 3], ['demon-blades,flail,axe', 4], ['demon-sword,wizard,flail', 5], ['demon-knight,crossbow', 6]] as const) {
    const { duel, men, step, draw, wits, stage } = await bout(sides, seed), [he, ...foes] = men;
    let flight: { to: any; until: number; hp: number } | undefined, leap: { x: number; y: number; until: number } | undefined;
    while (duel.winner === null && duel.time < 240) {
      step((e: any) => {
        if (e.type === 'bats') {
          flight = { to: e.to, until: duel.time + e.lasts, hp: he.hp };
          flown.push(away(e.from, e.to));
          assert.equal(Core.constrain(duel.arena, { ...e.to, size: 1 }), false, 'on the sand');
        }
        if (e.type === 'wingbeat') leap = { x: he.x, y: he.y, until: duel.time + Demon.ALOFT - .01 };
      });
      draw();
      if (flight) {
        assert.equal(he.hp, flight.hp, 'nobody hits a swarm of bats');
        assert.ok(wits.demon.hidden(he) || duel.time >= flight.until - .02);
        if (duel.time > flight.until + .03) {
          assert.ok(away(he, flight.to) < .6 || he.dead, `${away(he, flight.to)}`);
          flight = undefined;
        }
      }
      if (leap && duel.time > leap.until) {
        // Only what takes his balance may cut it short, never a blow or a ward of his own.
        if (!(he.stunnedUntil > duel.time) && !he.dead) {
          assert.equal(stage.showing(0), 'brace:wings');
          leaps.push(away(he, leap));
        }
        leap = undefined;
      }
    }
    assert.notEqual(duel.winner, null, `${sides} ends`);
    assert.ok(foes.some((f: any) => f.hp < f.maxHP));
    for (const name of wits.past[0]) used.add(name);
  }
  assert.deepEqual([...used].sort(), Object.keys(own).sort(), 'he does all he can');
  assert.ok(flown.length > 12 && Math.max(...flown) > 4, `${flown}`);
  assert.ok(leaps.length > 2 && leaps.filter(far => far > 3).length > leaps.length * .8, `${leaps}`);
});

test('GIVEN he goes out of sight WHEN he comes at somebody THEN nobody goes for him, that man looks about without knowing, and is hit in the back harder than by anything else', async () => {
  const backs: number[] = [], others: number[] = [];
  let hidden = 0, looked = 0, faint = 1;
  for (let seed = 1; seed < 9; seed++) {
    const { duel, men, step, draw, wits } = await bout(['demon-sword', 'demon-axe,knight', 'demon-hammer,blades'][seed % 3]!, seed), [he, ...foes] = men;
    while (duel.winner === null && duel.time < 90) {
      const facing = foes.map((f: any) => f.facing);
      step((e: any, blow: any) => {
        if (e.type !== 'hit' || e.by !== 0 || !blow) return;
        if (he.action?.blow === 'ambush') backs.push(e.damage);
        else if (e.style === 'melee' && !e.critical) others.push(e.damage);
      });
      draw();
      if (!wits.demon.hidden(he) || he.seen === 0) continue;
      hidden++;
      faint = Math.min(faint, he.seen);
      for (const [i, f] of foes.entries()) {
        assert.ok(f.dead || !f.action?.blow || f.action.t > 0 && f.action.rival === 0, 'nobody else to strike at');
        if (!f.dead && f.facing !== facing[i] && !f.action) looked++;
      }
    }
  }
  assert.ok(hidden > 200 && looked > 100, `${hidden} steps out of sight, ${looked} looking about`);
  assert.ok(Math.abs(faint - Demon.FAINT) < 1e-9);
  const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
  assert.ok(backs.length > 3 && mean(backs) > 2 * mean(others), `${backs} against ${mean(others)}`);
});

test('GIVEN a shot he cuts out of the air WHEN whoever loosed it stands idle by then THEN the picture is drawn all the same', async () => {
  const { duel, men, stage, draw } = await bout('demon-crossbow,sword', 1);
  men[1].action = null;
  stage.guard(0, 'deflect', { by: 1, at: duel.time + .1, over: true });
  draw();
  draw();
  assert.equal(stage.showing(0), 'brace:deflect');
});

test('GIVEN the ring of fire WHEN it goes out THEN whoever stands farther off is burned later, and nobody beyond its rim', async () => {
  const { duel, men, step } = await bout('demon-sword,axe,hammer', 3), [he, near, far, out] = men, burned: Record<number, number> = {};
  const spots = [[1.6, 0], [0, 3.4], [-6.5, 0]];
  he.action = null;
  Object.assign(he, { x: 0, y: 0, action: { id: 1, kind: 'attack', blow: 'nova', name: 'nova', weapon: 'demon:nova', alt: true, shape: 'nova', magic: 'flame', around: own.nova.around, rival: 1, room: 0, t: 0, windup: .2, active: .3, recover: .3, reach: 0, angle: 0, fatigue: 1, lunge: 0, lunged: 0, leap: 0, back: 0, hit: false } });
  while (he.action?.blow === 'nova') {
    for (const [i, f] of [near, far, out].entries()) Object.assign(f, { x: spots[i]![0], y: spots[i]![1], action: null, readyAt: 99, vx: 0, vy: 0 });
    step((e: any) => { if (e.type === 'hit' && e.by === 0) burned[e.who] ??= duel.time; });
  }
  assert.ok(burned[1]! > 0 && burned[2]! > burned[1]! + .05, JSON.stringify(burned));
  assert.equal(burned[3], undefined);
});

// One spell of his among people who stand where they are put, told step by step.
async function casts(name: string, spots: number[][], { sides = 'demon-sword,axe,hammer', rival = 1, windup = .5, at = [0, 0], during = (_t: number, _men: any[]) => {} } = {}) {
  const { duel, men, step } = await bout(sides, 3), [he, ...foes] = men, told: any[] = [];
  he.action = null;
  for (const [i, f] of foes.entries()) Object.assign(f, { x: spots[i]![0], y: spots[i]![1], action: null, readyAt: 99, vx: 0, vy: 0 });
  Object.assign(he, { x: at[0], y: at[1], action: { id: 1, kind: 'attack', blow: name, name, weapon: `demon:${name}`, alt: true, shape: 'nova', magic: own[name].magic, around: own[name].around, rival, room: 0, t: 0, windup, active: .3, recover: .3, angle: 0, reach: 0, fatigue: 1, lunge: 0, leap: 0, back: 0 } });
  const { action } = he;
  while (he.action === action) {
    during(action.t, men);
    step((e: any) => { if (e.by === 0 || ['freeze', 'erupt'].includes(e.type)) told.push({ ...e, at: action.t }); });
  }
  return { duel, he, foes, told, action, struck: [...new Set(told.filter(e => e.type === 'hit').map(e => e.who))].sort() };
}

test('GIVEN several near him WHEN he drives his sword into the sand THEN all stand in ice but the one he has chosen, whom he goes for, nobody runs to break it, and a lone man is not spared', async () => {
  const { duel, he, foes, told, struck } = await casts('rime', [[1.8, 0], [0, 2.4], [-7.5, 0]]), [chosen, iced, far] = foes;
  assert.deepEqual(struck, [2]);
  assert.ok(iced.frozenUntil > duel.time + 1 && !(chosen.frozenUntil > duel.time) && !(far.frozenUntil > duel.time));
  assert.deepEqual(told.filter(e => e.type === 'freeze').map(({ who, aside }) => [who, aside]), [[2, true]]);
  assert.equal(he.target, chosen);
  const alone = await casts('rime', [[1.8, 0]], { sides: 'demon-sword' });
  assert.deepEqual(alone.struck, [1]);
});

test('GIVEN fire is called up under them WHEN it comes THEN it burns whoever still stands on his mark at once, however far away, and not the one who has left it', async () => {
  const leaves = (t: number, men: any[]) => { if (t > .3) men[2].y = 5.5; }, { told, struck, action } = await casts('pillars', [[3, 0], [0, 3], [-7, 0]], { windup: .6, during: leaves });
  assert.deepEqual(struck, [1, 3]);
  assert.equal(action.marks.length, 3);
  assert.deepEqual(told.filter(e => e.type === 'erupt').map(({ x, y }) => [x, y]), plain(action.marks).map(({ x, y }: any) => [x, y]), 'where they stood');
  const hits = told.filter(e => e.type === 'hit').map(e => e.at);
  assert.ok(Math.max(...hits) - Math.min(...hits) < .02);
});

test('GIVEN they keep away from him WHEN he draws them in THEN they slide up to him, no nearer than his sword needs, cannot move yet, and he strikes at once', async () => {
  const { duel, he, foes, struck } = await casts('gather', [[-1.6, 0], [3, 3.4], [-5.5, 0]], { windup: .3, at: [3, 0] }), [first, second, out] = foes;
  assert.deepEqual(struck, [1, 2]);
  for (const f of [first, second]) assert.ok(away(he, f) > 1.9 && away(he, f) < 2.7 && f.stunnedUntil > duel.time, `${away(he, f)}`);
  assert.ok(!(out.stunnedUntil > duel.time), 'too far off');
});

test('GIVEN his strength WHEN a guard is up against him THEN nearly half his blows are too quick for it, settled once for each, and what is stopped weighs more than a man\'s', () => {
  const { he, rivals: [foe], powers } = staged([{ x: 2 }], { dice: () => .3 });
  he.action = blow({ blow: 'cleave' });
  foe!.action = blow();
  assert.deepEqual([powers.beats(he), he.action.beats, powers.beats(foe)], [true, true, false]);
  he.action.beats = false;
  assert.equal(powers.beats(he), false, 'asked again he does not think again');
  const { HadesShowcaseShield: Shield } = scope, line = own.pierce, load = (fighter: string) => [Shield.weigh({ ...line, with: 'greatsword' }, fighter, 'round').load, Ward.weigh({ ...line, with: 'greatsword' }, fighter, 'knight').load];
  for (const [i, his] of load('demon').entries()) assert.ok(Math.abs(his / load('knight')[i]! - Shield.FORCE.demon) < 1e-9);
  const by = { index: 0, x: 0, y: 0, action: blow({ t: .25, windup: .35, rival: 1 }) as any }, man = { index: 1, x: 2, y: 0, facing: Math.PI, dead: false, action: null, stunnedUntil: 0, lastHurt: -9, energy: 50, readyAt: 0 };
  const meets = (beats: boolean) => { const a = by.action = blow({ t: .25, windup: .35, rival: 1 }) as any; Ward.fence({ time: 1, events: [], fighters: [by, man] }, { dice: () => .5, fighterOf: () => 'knight', lineOf: () => Attacks.lists.gladius.slash, foesOf: () => [man], met: [], beats: () => beats }).meet(by, man); return a.fate; };
  assert.deepEqual([meets(false), meets(true)], ['turned', 'late']);
});

test('GIVEN where they stand WHEN he has time for a spell THEN two close by call for ice, two farther off are drawn in, and everybody away gets fire from below, each only after a rest', () => {
  const wants = (foes: object[], spent: string[]) => {
    const { he, step, powers } = staged(foes, { spent });
    step();
    return powers.wish(he);
  };
  const still = ['bats', 'wings', 'veil', 'fire'];
  assert.equal(wants([{ x: 2 }, { y: 3 }], still), 'rime');
  assert.equal(wants([{ x: 2 }, { y: 4.5 }], still), 'gather');
  assert.equal(wants([{ x: 3.4 }, { y: 4.5 }], [...still, 'gather']), 'pillars');
  assert.equal(wants([{ x: 5 }], still), 'pillars');
  assert.equal(wants([{ x: 2 }], still), undefined);
  assert.equal(wants([{ x: 2 }, { y: 3 }], [...still, 'rime', 'gather']), undefined);
});

// Him and others as the rules see them, without anything that fights. What is `spent` he cannot do.
const spells = ['rime', 'gather', 'pillars'];
function staged(foes: object[], { dice = () => 0, shoots = () => false, arena = { a: 14, b: 9, obstacles: [] }, spent = spells }: { dice?: () => number; shoots?: (f: any) => boolean; arena?: object; spent?: string[] } = {}) {
  const make = (index: number, more: object) => ({ index, team: 1, x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI, hp: 100, stance: 0, dead: false, action: null as any, stunnedUntil: 0, readyAt: 0, safeUntil: 0, lastHurt: -9, lastStanceHit: -9, size: 1, target: null as any, retargetAt: 0, weapon: 'gladius', shots: 0, energy: 100, kit: { armor: 'plate', shield: 'none', weapon: 'gladius' }, seen: undefined as number | undefined, ...more });
  const he = make(0, { team: 0, facing: 0, weapon: 'demonsword', kit: { armor: 'plate', shield: 'none', weapon: 'demonsword' } }), rivals = foes.map((more, i) => make(i + 1, more)), all = [he, ...rivals];
  const duel = { time: 20, arena, fighters: all, events: [] as any[], projectiles: [], nextId: 1, random: () => .5, winner: null };
  const { first } = Demon.men.demon, had = { ...first };
  for (const what of spent) first[what] = 1e3;
  const powers = Demon.powers(duel, { dice, shoots, fighterOf: (f: object) => f === he ? 'demon' : 'gladius', foesOf: (f: any) => all.filter(o => o.team !== f.team && !o.dead) });
  Object.assign(first, had);
  const step = (f: any = he) => powers.step(f, 1 / 60);
  const until = (done: () => unknown, most = 400) => { for (let i = 0; i < most && !done(); i++) { powers.blind(); duel.time += 1 / 60; powers.look(); step(); he.x += he.vx / 60; he.y += he.vy / 60; } assert.ok(done()); };
  return { he, rivals, duel, powers, step, until };
}
const blow = (more: object = {}) => ({ blow: 'slash', room: 3, rival: 0, t: .1, windup: .35, active: .1, recover: .4, angle: 0, ...more });

test('GIVEN a blow on its way WHEN he slips out of it THEN it goes where he stood, a second one finds him resting, and in a corner without room he takes it', () => {
  const { he, rivals: [foe], duel, step, powers } = staged([{ x: 2 }]);
  assert.equal(step(foe), undefined, 'nobody else can');
  foe!.action = blow();
  const { how, over } = step();
  assert.ok(['bats', 'wings'].includes(how) && over);
  assert.deepEqual([foe!.action.fate, foe!.action.at.x], ['slipped', 0]);
  assert.equal(powers.firm(foe), false);
  // The other way out next time, and then none is left.
  Object.assign(he, { readyAt: 0, safeUntil: 0 });
  const corner = staged([{ x: 1.2 }], { arena: { a: 2.2, b: 2.2, obstacles: [] } });
  corner.rivals[0]!.action = blow();
  corner.duel.time = 20;
  assert.equal(corner.step(), undefined, 'nowhere to go');
  assert.equal(corner.rivals[0]!.action.fate, undefined);
  const stunned = staged([{ x: 2 }], { dice: () => .1 });
  stunned.rivals[0]!.action = blow();
  assert.equal(stunned.step().how, 'bats');
  stunned.he.stunnedUntil = 99;
  stunned.step();
  stunned.duel.time += 1;
  stunned.step();
  assert.deepEqual([stunned.he.x, stunned.duel.events.length], [0, 0], 'who is stunned before he is gone stays');
  assert.ok(duel.time === 20);
});

test('GIVEN several against him WHEN they fight THEN he turns off more than lands of all a sword can stop, out of blows of his own, shields too, flings them back and answers', async () => {
  let turned = 0, landed = 0, cut = 0, answered = 0, flung = 0;
  const barred = new Set<string>();
  for (const [sides, seed] of [['demon-sword,crossbow', 1], ['demon-axe,knight', 2], ['demon-hammer,blades', 3], ['demon-sword,flail,axe', 4]] as const) {
    const { duel, men, step } = await bout(sides, seed), [he] = men;
    let parried: { by: number; at: number } | undefined;
    while (duel.winner === null && duel.time < 120) {
      step((e: any, hit: any) => {
        if (e.type === 'hit' && e.who === 0 && (!hit?.line || hit.line.room === null || Ward.wardable(hit.line, Ward.men.demon))) landed++;
        if (e.type !== 'parry' || e.who !== 0) return;
        if (e.shot) return void cut++;
        const by = men[e.by];
        turned++;
        if (by.vx * e.dirX + by.vy * e.dirY < -1) flung++;
        const { with: thing, kind, room } = Attacks.lists[Attacks.fighterOf(by)][by.action.blow];
        if (thing === 'scutum' || thing === 'round' || kind === 'blunt' && room < 2) barred.add(by.action.blow);
        parried = { by: e.by, at: duel.time };
      });
      if (parried && he.action?.blow && he.action.rival === parried.by && duel.time - parried.at < .4) [answered, parried] = [answered + 1, undefined];
    }
  }
  assert.ok(turned + cut > landed, `${turned} turned off and ${cut} shots cut, ${landed} landed`);
  assert.ok(cut > 5 && answered > turned * .3 && barred.size > 2, JSON.stringify({ cut, answered, turned, barred: [...barred] }));
  assert.ok(flung > turned * .5, `${flung} of ${turned} flung back`);
});

test('GIVEN a blow of his own under way WHEN another comes sooner THEN he gives it up to turn that off, but not the ring of fire, nor what lands before it, and is asked once', () => {
  let asked = 0;
  const comes = (own: object | null, { luck = 0, more = {} }: { luck?: number; more?: object } = {}) => {
    const by = { index: 1, x: 2, y: 0, action: blow({ t: .22 }) as any }, he = { index: 0, x: 0, y: 0, facing: Math.PI, dead: false, action: own, stunnedUntil: 0, lastHurt: 0, energy: 50, readyAt: 0, ...more } as any;
    const duel = { time: 1, events: [], fighters: [he, by] };
    const fence = Ward.fence(duel, { dice: () => { asked++; return luck; }, fighterOf: () => 'demon', lineOf: () => Attacks.lists.gladius.slash, foesOf: () => [he], met: [] });
    return [fence.meet(by, he), fence.meet(by, he)].some(Boolean) || by.action.fate;
  };
  const early = { blow: 'cleave', t: .1, windup: .54, active: .1 };
  assert.equal(comes(null), true, 'though he looks the other way');
  assert.equal(comes(null, { more: { lastHurt: .95 } }), true, 'and has just been hurt');
  assert.equal(comes({ ...early }), true);
  asked = 0;
  assert.notEqual(comes({ ...early }, { luck: .96 }), true, 'not every time');
  assert.equal(asked, 1);
  assert.notEqual(comes({ ...early, around: 3.8 }), true);
  assert.notEqual(comes({ ...early, t: .5 }), true, 'his own is there first');
  assert.notEqual(comes({ ...early, t: .6 }), true);
  assert.notEqual(comes(null, { more: { stunnedUntil: 2 } }), true);
});

test('GIVEN a shot on its way to him WHEN he sees it THEN he cuts it out of the air once, unless fire gathers in his wings, luck is against him, it goes past or he is stunned by then', () => {
  const shoot = ({ y = 0, dice = (): number => 0, own = null as object | null, stuns = false, gone = false } = {}) => {
    const { he, duel, step } = staged([{ x: 8 }], { dice });
    he.action = own;
    duel.projectiles = [{ owner: 1, x: 3, y, vx: -20, vy: 0 }, { owner: 0, x: 1, y: 0, vx: -20, vy: 0 }] as never[];
    const shots = duel.projectiles as any[], turn = step();
    if (stuns) he.stunnedUntil = 99;
    if (gone) duel.projectiles = [];
    for (let i = 0; i < 12; i++) {
      duel.time += 1 / 60;
      shots[0].x -= 20 / 60;
      step();
    }
    return [turn?.how, duel.events.filter(e => e.shot).length, duel.projectiles.length];
  };
  assert.deepEqual(shoot(), ['deflect', 1, 1], 'only that of a foe');
  assert.deepEqual(shoot({ own: blow({ blow: 'cleave' }) }), ['deflect', 1, 1]);
  assert.deepEqual(shoot({ own: blow({ blow: 'nova', around: 3.8, windup: .9 }) }), [undefined, 0, 2]);
  assert.deepEqual(shoot({ y: 2, dice: () => .5 }), [undefined, 0, 2]);
  assert.deepEqual(shoot({ dice: () => .99 }), [undefined, 0, 2]);
  assert.deepEqual(shoot({ stuns: true }), ['deflect', 0, 2]);
  assert.deepEqual(shoot({ gone: true }), ['deflect', 0, 0]);
});

test('GIVEN he has turned somebody off WHEN that man stands open THEN he answers at once, near with a sweep and farther with a thrust, and lets it be if he is dead, away or luck says no', () => {
  const answers = (x: number, { dice = (): number => 0, dies = false, dazed = false } = {}) => {
    const { he, rivals: [foe], duel, step, powers } = staged([{ x }], { dice });
    // Nothing else he might think of just now.
    Object.assign(he, { readyAt: 99 });
    powers.answer(he, foe);
    powers.answer(foe, he);
    step();
    if (dies) foe!.dead = true;
    if (dazed) he.stunnedUntil = duel.time + .05;
    step();
    he.stunnedUntil = 0;
    duel.time += .2;
    step();
    return powers.wish(he);
  };
  assert.equal(answers(2), 'reap');
  assert.equal(answers(3), 'pierce');
  assert.equal(answers(6), undefined);
  assert.equal(answers(3, { dice: () => .95 }), undefined);
  assert.equal(answers(3, { dies: true }), undefined);
  assert.equal(answers(3, { dazed: true }), undefined);
});

test('GIVEN he was staggered among them WHEN he is himself again THEN he gets away at once, and nobody takes his balance for a while', () => {
  const { he, duel, step, powers } = staged([{ x: 1.5 }, { x: -1.5 }]);
  he.stunnedUntil = 21;
  step();
  duel.time = 21.1;
  assert.ok(step());
  assert.equal(powers.firm(he), true);
  assert.ok(he.stance < 0);
  duel.time = 40;
  assert.equal(powers.firm(he), false);
});

test('GIVEN somebody who shoots from afar or calls a storm WHEN his bats fly THEN they come down beside that man, who becomes his next', () => {
  const far = staged([{ x: 9, weapon: 'wizardstaff' }], { shoots: f => f.index === 1 });
  // Fire or the veil would come first.
  far.step();
  const { he, rivals: [foe], until, duel } = staged([{ x: 9 }, { x: 1.5, y: 3 }], { shoots: f => f.index === 1 });
  foe!.action = blow({ magic: 'storm', room: null, t: 1, windup: 1.4 });
  until(() => duel.events.some(e => e.type === 'bats'));
  assert.equal(he.seen, 0);
  until(() => he.seen! > .9);
  assert.ok(away(he, foe) < 3.2, `${away(he, foe)}`);
  assert.equal(he.target, foe);
  assert.ok(turned(Math.atan2(foe!.y - he.y, foe!.x - he.x) - he.facing) < .1);
  // Wherever there is no room beside him it is anywhere else; and one who dies meanwhile is nobody's next.
  const gone = staged([{ x: 9 }, { x: -6, y: 3 }], { shoots: f => f.index === 1 });
  gone.rivals[0]!.action = blow({ magic: 'storm', room: null, t: 1, windup: 1.4 });
  gone.until(() => gone.duel.events.some(e => e.type === 'bats'));
  gone.rivals[0]!.dead = true;
  gone.until(() => gone.he.seen! > .9);
  assert.equal(gone.he.target, gone.rivals[1]);
  // Of two who shoot it is the weaker one, and if he is hemmed in on every side the bats go wherever there is room.
  const storm = () => blow({ magic: 'storm', room: null, t: 1, windup: 1.4 });
  const pair = staged([{ x: 9 }, { x: -9, hp: 40 }], { shoots: () => true });
  pair.rivals[0]!.action = storm();
  pair.until(() => pair.duel.events.some(e => e.type === 'bats'));
  assert.ok(away(pair.duel.events[0].to, pair.rivals[1]) < 3);
  const round = [0, 2.2, -2.2, 1.5, -1.5].map(turn => ({ x: 8 + Math.cos(Math.PI + (turn || Math.PI)) * 2.7, y: Math.sin(Math.PI + (turn || Math.PI)) * 2.7 }));
  const hemmed = staged([{ x: 8 }, ...round], { shoots: f => f.index === 1 });
  hemmed.rivals[0]!.action = storm();
  hemmed.until(() => hemmed.duel.events.some(e => e.type === 'bats'));
  assert.ok(away(hemmed.duel.events[0].to, hemmed.rivals[0]) > 4.2);
});

test('GIVEN nobody is near WHEN he vanishes THEN he goes round them to the back of one, gives it up when he is hurt, and is seen again after a while or when they are all dead', () => {
  const { he, rivals: [one, two], duel, until, powers } = staged([{ x: 5, facing: Math.PI }, { x: 3.4, y: -.4, facing: Math.PI }]);
  until(() => powers.hidden(he));
  assert.deepEqual(powers.seenBy(one), []);
  assert.deepEqual(duel.events.map(e => e.type), ['veil'], 'in a cloud of smoke');
  until(() => powers.wish(he) === 'ambush' || he.action);
  assert.ok(turned(Math.atan2(he.target.y - he.y, he.target.x - he.x) - he.target.facing) < 1.6, 'from behind');
  assert.ok(away(he, one) > 1 && away(he, two) > 1);

  const hurt = staged([{ x: 7 }]);
  hurt.until(() => hurt.powers.hidden(hurt.he));
  hurt.until(() => hurt.he.vx, 5);
  hurt.he.lastHurt = hurt.duel.time + 1;
  hurt.step();
  assert.equal(hurt.powers.hidden(hurt.he), false);

  const over = staged([{ x: 7 }]);
  over.until(() => over.powers.hidden(over.he));
  over.rivals[0]!.dead = true;
  over.step();
  assert.equal(over.powers.hidden(over.he), false);
  over.he.dead = true;
  over.step();
  assert.equal(over.he.seen! > 0, true, 'a dead one can be seen');
});

test('GIVEN he is out of sight WHEN he has a friend there THEN their foes go for the friend, and drop a blow that was meant for nobody', () => {
  const { he, rivals: [foe, friend, other], powers, until } = staged([{ x: 7 }, { x: -6, y: 4, team: 0 }, { x: -9, y: 4, team: 0 }]);
  until(() => powers.hidden(he));
  foe!.target = he;
  powers.blind();
  assert.equal(foe!.target, friend);
  friend!.dead = other!.dead = true;
  foe!.action = blow();
  powers.blind();
  assert.equal(foe!.action, null);
});

test('GIVEN lightning or a stranger\'s fire WHEN it hits him THEN it does less than to others, and a storm finds nobody in a swarm of bats', async () => {
  const { duel, men } = await bout('demon-wizard', 1), [he, wizard] = men, { HadesShowcaseSpells: Spells } = scope;
  const struck = (seen: number, foe: any = he) => {
    foe.seen = seen;
    const { hp } = foe;
    duel.projectiles = [{ owner: 1, weapon: 'wizard:storm', x: 0, y: 0, vx: 1, vy: 0, target: 0 }];
    Spells.kindle(duel, wizard, () => 'storm');
    return hp - foe.hp;
  };
  assert.equal(struck(0), 0);
  const took = struck(1);
  assert.ok(took > 20 && took < 75, `${took}`);
  duel.projectiles = [{ owner: 1, weapon: 'wizard:fire', x: wizard.x, y: wizard.y, vx: -9, vy: 0, target: 0 }];
  Spells.kindle(duel, wizard, () => 'flame');
  assert.equal(duel.projectiles[0].crowded, true);
});

test('GIVEN he is made to be outnumbered WHEN bouts are drawn by lot THEN he comes only where he is, is always the lone one there, and has the more health the more there are', () => {
  const all = Object.fromEntries(Object.values<any>(Lineup.men).map(({ fighter }) => [fighter, ['red', 'blue']]));
  for (const even of [[1, 1], [2, 2]]) assert.ok(Lineup.roster(all, undefined, even).pairings.every((sides: string[][]) => !sides.flat().includes('demon')));
  for (const [sizes, lone] of [[[1, 3], 0], [[2, 1], 1]] as const) {
    const turns = Lineup.roster(all, undefined, sizes), met = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const sides = plain(turns.next()) as string[][];
      assert.deepEqual(sides[lone], ['demon']);
      met.add(sides[1 - lone]!.join());
    }
    assert.equal(met.size, 10, 'and always meets others');
  }
  const crowd = Lineup.roster(all, undefined, [4, 4]);
  for (let i = 0; i < 4; i++) assert.ok(!crowd.next().flat().includes('demon'));
  const health = (text: string) => Lineup.lineOf(Lineup.sidesOf(text)).find((one: any) => one.man === 'demon').hp;
  const [one, two, three, four] = ['demon-axe', 'demon-axe,sword', 'axe,sword,flail-demon', 'demon-axe,sword,flail,knight'].map(health);
  assert.ok(one === two && two! < three! && three! < four!);
  assert.equal(health('demon,axe-sword,flail'), one, 'a friend counts');
});

test('GIVEN what he does WHEN it is drawn THEN bats leave smoke at both ends, the ring lies under and over the fighters, and a new bout has none of it', () => {
  const calls: string[] = [], tools = Object.fromEntries(['spit', 'puff', 'chip', 'flash'].map(name => [name, () => { calls.push(name); }]));
  const dark = Bats.dark({ ...tools, particles: () => [] });
  const painted: Record<string, number> = {}, ctx = new Proxy({}, { get: (_, name: string) => (...args: unknown[]) => { painted[name] = (painted[name] ?? 0) + 1; return name.startsWith('create') ? { addColorStop() {} } : args; }, set: () => true });
  const count = (paint: (...args: unknown[]) => void) => { for (const key of Object.keys(painted)) delete painted[key]; paint(ctx, (x: number) => x * 40, (y: number, z = 0) => (y * .64 - z * .8) * 40, 40); return { ...painted }; };
  const he = { x: 0, y: 0, facing: 0, seen: 1, dead: false, action: { blow: 'nova', magic: 'flame', shape: 'nova', t: .1, windup: .8, around: 3.8 } as any }, duel = { fighters: [he] };
  assert.equal(dark.hear({ type: 'hit', who: 0 }, duel), false);
  assert.equal(dark.hear({ type: 'swing', who: 0 }, { fighters: [{ action: { blow: 'cleave' } }] }), false, 'a stroke is none of its business');
  assert.deepEqual(count(dark.high), { save: 1, restore: 1 });

  assert.equal(dark.hear({ type: 'bats', who: 0, from: { x: 0, y: 0 }, to: { x: 5, y: 2 }, lasts: .5 }, duel), true);
  dark.step(duel, .1);
  const { stroke, fillRect = 0 } = count(dark.high);
  assert.ok(stroke! > 15 && fillRect > 6, `${stroke} bats, ${fillRect} smoke`);
  assert.ok(calls.includes('spit'), 'fire gathers');
  for (let i = 0; i < 27; i++) dark.step(duel, 1 / 60);
  assert.ok(count(dark.high)['fillRect']! > 6, 'smoke where they come down');
  for (let i = 0; i < 90; i++) dark.step(duel, 1 / 60);
  assert.deepEqual(count(dark.high), { save: 1, restore: 1 });

  Object.assign(he.action, { shape: 'bolt' });
  for (let i = 0; i < 40; i++) dark.step(duel, 1 / 60);
  assert.ok(calls.includes('flash'));
  assert.equal(dark.hear({ type: 'swing', who: 0, shape: 'nova' }, duel), true);
  assert.equal(count(dark.low)['quadraticCurveTo'], undefined, 'nothing to see in its first instant');
  Object.assign(he, { action: null });
  dark.step(duel, .1);
  assert.ok(count(dark.low)['quadraticCurveTo']! > 40 && count(dark.high)['quadraticCurveTo']! > 40, 'half behind them, half before');
  for (let i = 0; i < 34; i++) dark.step(duel, 1 / 60);
  count(dark.low);
  assert.ok(dark.hear({ type: 'veil', who: 0, x: 0, y: 0 }, duel) && dark.hear({ type: 'wingbeat', who: 0, x: 0, y: 0 }, duel));
  dark.clear();
  assert.deepEqual([count(dark.low), count(dark.high)], [{}, { save: 1, restore: 1 }]);
});

test('GIVEN ice, the dark and fire from below WHEN they are drawn THEN each lies under and over the fighters where it is, leaves out the man he spares, and is gone after its time', () => {
  const calls: unknown[][] = [], tools = Object.fromEntries(['spit', 'puff', 'chip', 'flash'].map(name => [name, (...args: unknown[]) => { calls.push([name, ...args]); }]));
  const dark = Bats.dark({ ...tools, particles: () => [] }), paths: number[][] = [];
  const painted: Record<string, number> = {}, ctx = new Proxy({}, { get: (_, name: string) => (...args: number[]) => { painted[name] = (painted[name] ?? 0) + 1; if (name === 'moveTo') paths.push(args); return name.startsWith('create') ? { addColorStop() {} } : args; }, set: () => true });
  const count = (paint: (...args: unknown[]) => void) => { for (const key of Object.keys(painted)) delete painted[key]; paths.length = 0; paint(ctx, (x: number) => x, (y: number, z = 0) => y - z * 1e-3, 1); return { ...painted }; };
  const foe = { x: 2, y: 0, team: 1, dead: false, action: null }, he = { x: 0, y: 0, team: 0, facing: 0, seen: 1, dead: false, action: null as any }, duel = { fighters: [he, foe] };
  const swing = (name: string, more: object = {}) => { he.action = { blow: name, magic: own[name].magic, shape: 'nova', around: own[name].around, rival: 1, t: .1, windup: .5, ...more }; dark.step(duel, 1 / 60); assert.equal(dark.hear({ type: 'swing', who: 0, shape: 'nova' }, duel), true); he.action = null; };

  swing('rime', { spared: new Set([1]) });
  assert.ok(calls.some(([name, , , , , , how]) => name === 'spit' && (how as any)?.cold), 'cold gathers');
  dark.step(duel, .5);
  const under = count(dark.low), spots = paths.map(([x, y]) => [x!, y!]);
  assert.ok(under['arc'] === 1 && under['lineTo']! > 40, JSON.stringify(under));
  const over = count(dark.high)['lineTo'] ?? 0;
  assert.ok(over > 10, 'those before everybody are drawn over them');
  assert.ok(spots.every(([x, y]) => Math.abs(Math.atan2(y!, x!)) > .2), 'none on the way to him');
  dark.step(duel, 1);
  assert.deepEqual([count(dark.low), count(dark.high)], [{}, { save: 1, restore: 1 }]);
  swing('rime');
  dark.step(duel, .5);
  assert.ok(count(dark.low)['lineTo']! + (count(dark.high)['lineTo'] ?? 0) > under['lineTo']! + over, 'nobody is spared, so it is closed');
  dark.clear();

  swing('gather');
  dark.step(duel, .25);
  assert.equal(count(dark.low)['arc'], 1);
  assert.ok(count(dark.high)['stroke']! > 100);
  dark.clear();

  he.action = { blow: 'pillars', magic: 'flame', t: .3, windup: .6 };
  assert.deepEqual(plain(dark.marks(duel)), [{ x: 2, y: 0, part: .5, fire: Demon.BURNS }]);
  he.action.marks = [{ x: 7, y: 1 }];
  assert.equal(dark.marks(duel)[0].x, 7);
  he.action.t = .6;
  assert.deepEqual(plain(dark.marks(duel)), []);
  swing('pillars');
  assert.deepEqual(count(dark.low), {}, 'nothing goes out from him');
  assert.equal(dark.hear({ type: 'erupt', who: 0, x: 7, y: 1 }, duel), true);
  dark.step(duel, .2);
  assert.ok(count(dark.high)['fill']! >= 27);
  assert.ok(paths.every(([x]) => Math.abs(x! - 7) < 1.5));
  dark.step(duel, .5);
  assert.deepEqual(count(dark.high), { save: 1, restore: 1 });
});

test('GIVEN the page WHEN he fights two on it THEN his bats, fire and veil are drawn with the others, and he is fainter while he is out of sight', async () => {
  const page = await open({ search: '?bout=demon-axe,knight&view=3d', gl: chip().gl }), { show } = page, heard = new Set<string>(), seen: number[] = [];
  await fetchedAll(page);
  const hear = show.arena.hear;
  show.arena.hear = (e: any, ...rest: unknown[]) => { heard.add(e.type); return hear(e, ...rest); };
  await page.play(70, () => { seen.push(show.duel.fighters[0].seen ?? 1); });
  assert.ok(['bats', 'wingbeat', 'swing'].every(type => heard.has(type)), [...heard].join());
  assert.ok(seen.includes(0) && seen.includes(1));
});
