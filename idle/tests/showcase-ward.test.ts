// Warding with a two-handed sword in the showcase: when it is there in time, that blade really meets blade, what that does to both, and that the
// game's own rules know nothing of it. On the shipped models and the real bout; only the graphics chip is left out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';

type Spot = [number, number, number];
const { HadesShowcaseWard: Ward, HadesShowcaseShield: Shield, HadesShowcaseAttacks: Attacks, HadesLiveModel: Model } = scope;
const OTHERS = ['sword', 'axe', 'blades', 'hammer', 'flail', 'crossbow', 'knight'];
const size = (a: number[]) => Math.hypot(...a), less = (a: number[], b: number[]) => a.map((v, i) => v - b[i]!);

/** How far the weapon of one is from the strong of the other's blade in the picture just drawn. */
function apart(striker: any, bearer: any) {
  const place = ({ drawn: { x, y, angle } }: any) => ({ x, y, angle }), held = Ward.strong(bearer.model, bearer.drawn.matrices), { model, drawn } = striker;
  return Math.min(...model.edges.flatMap((edge: Spot[] | null, hand: number) => {
    if (!edge) return [];
    const there = edge.map(spot => Shield.into(place(bearer), Shield.outOf(place(striker), Model.carried(drawn.matrices, model.hands[hand], spot))));
    const [one, other] = Ward.nearest(there, held);
    return [size(less(one, other))];
  }));
}

for (const others of [OTHERS.slice(0, 3), OTHERS.slice(3)]) test(`GIVEN Corvin against ${others.join(', ')} WHEN he wards a blow off THEN the weapon touches the strong half of his blade as drawn, the sparks are there, and nothing that no blade can stop is warded`, async () => {
  const gaps: { gap: number; where: string }[] = [], names = new Set<string>();
  for (const other of others) for (let seed = 1; seed <= 6; seed++) {
    const fight = await bout(`knight-${other}`, seed), { duel, men, cast, line } = fight;
    while (duel.winner === null && duel.time < 45) {
      let met: { by: number; who: number; spot: Spot; blow: string } | undefined;
      const held = men.map((f: any) => f.hp);
      fight.frame((e, parted) => {
        assert.ok(e.type !== 'parry' || e.blade || line[e.who].fighter !== 'knight', 'the game does not parry for him');
        if (e.blade) met = { by: parted.by, who: e.who, spot: parted.spot, blow: men[parted.by].action.blow };
      });
      if (!met) continue;
      const { by, who, spot, blow } = met, fighter = line[by].fighter, rule = Attacks.lists[fighter][blow];
      assert.ok(Ward.wardable(rule), blow);
      assert.ok(held[who] - men[who].hp <= rule.damage * .5, `${blow} costs ${held[who] - men[who].hp}`);
      names.add(`${fighter} ${blow}`);
      gaps.push({ gap: apart(cast[by], cast[who]), where: `${fighter} ${blow} ${seed} at ${duel.time.toFixed(2)}` });
      const at = cast[by].drawn, [ahead, , up] = Shield.into({ x: at.x, y: at.y, angle: Math.atan2(men[who].y - men[by].y, men[who].x - men[by].x) }, spot);
      assert.ok(ahead > .4 && ahead < 3.4 && up > .8 && up < 3.6, `${blow} sparks at ${spot}`);
    }
  }
  const far = gaps.filter(({ gap }) => gap >= .06);
  assert.ok(gaps.length > 40 && far.length <= gaps.length * .05, `${far.length} of ${gaps.length}: ${far.slice(0, 12).map(({ gap, where }) => `${where} ${gap.toFixed(2)}`).join('; ')}`);
  assert.ok(names.size >= 4, [...names].join());
});

test('GIVEN a blow on its way WHEN he is too late for it THEN his sword is seen coming up and he is hit all the same', async () => {
  let late = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const fight = await bout('knight-sword', seed), { duel, men, cast, stage } = fight;
    while (duel.winner === null && duel.time < 40) {
      const { action } = men[1], before = stage.showing(0), up = cast[0].shown.at(-1)?.at;
      fight.frame(e => { if (e.type === 'hit' && e.who === 0 && action?.fate === 'late' && before?.startsWith('brace') && up! > .02) late++; });
    }
  }
  assert.ok(late > 4, `${late}`);
});

test('GIVEN a man with a two-handed sword WHEN a blow comes THEN he is ready for it only if he sees it, has his hands free, is steady and has breath', () => {
  const by = { x: 2, y: 0 }, man = (changes: object = {}) => ({ x: 0, y: 0, facing: 0, dead: false, action: null, stunnedUntil: 0, lastHurt: -9, energy: 50, ...changes }), at = (changes?: object) => Ward.ready({ time: 1 }, man(changes), by, 6);
  assert.deepEqual([at(), at({ action: { blow: 'cleave', t: .8, windup: .5, active: .1 } })], [true, true], 'the end of his own blow is given up');
  for (const changes of [{ dead: true }, { facing: 2 }, { action: { blow: 'cleave', t: .2, windup: .5, active: .1 } }, { action: { t: .8, windup: .5, active: .1 } }, { stunnedUntil: 2 }, { lastHurt: .9 }, { energy: 3 }]) assert.equal(at(changes), false, JSON.stringify(changes));
  const { gladius, arbalest, axe, maul, flail, knight } = Attacks.lists;
  assert.deepEqual([gladius.slash, axe.cleave, maul.slam, flail.smash, knight.thrust].map(Ward.wardable), [true, true, true, true, true]);
  assert.deepEqual([gladius.kick, gladius.slam, gladius.rim, axe.hook, flail.wrap, maul.shove, arbalest.shoot, knight.charge].map(Ward.wardable), Array(8).fill(false));
});

test('GIVEN a blow that is about to be turned off WHEN somebody else has killed him first THEN no weapons clash, and otherwise they do once, in the step they touch', () => {
  const clash = (dead: boolean, t = .3) => {
    const by = { index: 0, x: 0, y: 0, action: { fate: 'turned', t, windup: .3, rival: 1 } }, duel = { time: 1, events: [] as { type: string; blade?: boolean }[], fighters: [by, { index: 1, x: 2, y: 0, dead, readyAt: 0 }] };
    const { land } = Ward.fence(duel, {});
    land(by);
    land(by);
    return duel.events.map(({ type, blade }) => [type, blade]);
  };
  assert.deepEqual([clash(false), clash(true), clash(false, .2)], [[['parry', true]], [], []]);
});

test('GIVEN Corvin against everyone WHEN many bouts are fought THEN he uses each of his fifteen blows, answers only out of a ward or a step, and cuts on the way back really going back', async () => {
  const used: Record<string, number> = {};
  let backs = 0;
  for (const other of ['sword', 'hammer', 'blades']) for (let seed = 21; seed <= 26; seed++) {
    const { duel, men: [he, rival], step } = await bout(`knight-${other}`, seed);
    let last: any, open = -9, from = [0, 0];
    while (duel.winner === null && duel.time < 60) {
      step((e: any) => { if (e.blade && e.who === 0) open = duel.time; });
      if (rival.action?.passed && rival.action.rival === 0) open = duel.time;
      const { action: a } = he;
      if (a?.blow && a !== last) {
        used[a.blow] = (used[a.blow] ?? 0) + 1;
        if (a.blow === 'answer') assert.ok(duel.time - open < 1.6, `an answer to nothing at ${duel.time}`);
        from = [he.x, he.y];
      }
      if (a?.blow === 'withdraw' && a.t >= a.windup && a.t < a.windup + .015) { backs++; assert.ok(Math.hypot(he.x - from[0]!, he.y - from[1]!) > .35, `${duel.time}`); }
      last = a;
    }
  }
  assert.deepEqual(Object.keys(used).sort(), Object.keys(Attacks.lists.knight).sort());
  assert.equal(Object.keys(used).length, 15);
  assert.ok(used['answer']! > 8 && backs > 2, JSON.stringify({ used, backs }));
});

test('GIVEN Varro WHEN he waits, runs or guards THEN his hand is low by his right hip, the point is forward past the edge of his shield, and the blade never leaves him for the back', async () => {
  const model = await Model.load('gladius'), { half } = Shield.boards.gladius, pose = new Float32Array(model.size);
  for (const name of ['idle', 'run', 'brace', 'brace:deflect', 'brace:high']) for (let i = 0; i < 12; i++) {
    const { loop, seconds, contact } = model.clips[name], m = model.pose(name, contact ?? (loop ? i / 12 * (seconds ?? 1) : seconds * i / 12), pose), [grip, point] = model.edges[0].map((spot: Spot) => Model.carried(m, model.hands[0], spot)) as [Spot, Spot];
    const { at, bone } = Shield.boards.gladius, middle = Model.carried(m, bone, at), way = less(point, grip);
    assert.ok(way[0]! / size(way) > .9 && way[2]! > -.1, `${name} ${i}: points ${way.map(v => v.toFixed(2))}`);
    assert.ok(grip[2] < 1.75 && grip[0] > -.7 && grip[1] < -.3, `${name} ${i}: hand at ${grip.map(v => v.toFixed(2))}`);
    assert.ok(name === 'brace:high' || point[1] < middle[1] - half[0] * .6, `${name} ${i}: point ${point[1].toFixed(2)} beside the middle of the board at ${middle[1].toFixed(2)}`);
  }
});

test('GIVEN Varro with his shield hauled out of the way WHEN a light blow comes THEN now and then his blade meets it in one hand, and never a heavy one or one the shield is there for', async () => {
  const rule = Ward.men.gladius, usual = rule.ward, count = async (ward: number) => {
    const gaps: number[] = [];
    rule.ward = ward;
    for (const other of ['blades', 'crossbow', 'knight']) for (let seed = 1; seed <= 5; seed++) {
      const fight = await bout(`${other}-sword`, seed), { duel, men, cast, stage } = fight;
      while (duel.winner === null && duel.time < 45) {
        let by: any;
        fight.frame(e => { if (e.blade && e.who === 1) by = men[0].action; });
        if (!by) continue;
        const line = Attacks.lists[Attacks.fighterOf(men[0])][by.blow];
        assert.ok(!line.heavy && Ward.wardable(line), by.blow);
        assert.equal(stage.showing(1), 'brace:blade');
        assert.equal(cast[1].shown.at(-1)!.bears!.hands, 1);
        gaps.push(apart(cast[0], cast[1]));
      }
    }
    return gaps;
  };
  try {
    assert.equal(usual, .15);
    assert.equal((await count(0)).length, 0);
    const gaps = await count(1);
    assert.ok(gaps.length > 10 && gaps.every(gap => gap < .06), gaps.map(gap => gap.toFixed(2)).join());
  } finally { rule.ward = usual; }
  // Someone with a shield does not ward as Corvin does, and a blow is only asked about once.
  const by = { index: 0, x: 0, y: 0, action: { t: .2, windup: .3, blow: 'slash', rival: 1 } as Record<string, unknown> }, rival = { index: 1, x: 2, y: 0, facing: Math.PI, energy: 90, stunnedUntil: 0, lastHurt: -9, action: null };
  const fence = (fighter: string, dice = 0) => Ward.fence({ time: 1, fighters: [by, rival] }, { dice: () => dice, fighterOf: (f: unknown) => f === by ? 'gladius' : fighter, lineOf: () => Attacks.lists.gladius.slash, foesOf: () => [rival], met: [] });
  assert.equal(fence('gladius').meet(by, rival), undefined);
  assert.equal(fence('axe').spare(by, rival), undefined);
  assert.equal(fence('gladius', .5).spare(by, rival), undefined);
  assert.equal(fence('gladius').spare(by, rival), undefined, 'asked already');
  by.action = { t: .2, windup: .3, blow: 'slash', rival: 1 };
  assert.deepEqual([fence('gladius').spare(by, rival).how, by.action['fate']], ['blade', 'turned']);
});

test('GIVEN light and heavy blows WHEN his blade takes them THEN light ones cost only breath and are thrown far aside, and heavy ones drive him back and still hurt', () => {
  const { gladius, axe, maul } = Attacks.lists, light = Ward.weigh(gladius.slash, 'gladius', 'knight'), axes = Ward.weigh(axe.cleave, 'axe', 'knight'), hammer = Ward.weigh(maul.slam, 'maul', 'knight');
  assert.ok(light.costs === 0 && axes.costs > 0 && hammer.costs > axes.costs && hammer.costs < maul.slam.damage / 2);
  for (const key of ['load', 'hold', 'give', 'slide', 'breath']) assert.ok(light[key] < axes[key] && axes[key] <= hammer[key], key);
  assert.ok(light.aside > hammer.aside && light.late > hammer.late && light.slide < .05 && hammer.slide > .3);
});

test('GIVEN two stretches WHEN their nearest points are looked for THEN they are found inside, at the ends and side by side', () => {
  const at = (one: Spot[], other: Spot[]) => size(less(...Ward.nearest(one, other) as [Spot, Spot]));
  assert.equal(at([[0, 0, 0], [2, 0, 0]], [[1, -1, 1], [1, 1, 1]]), 1);
  assert.equal(at([[0, 0, 0], [1, 0, 0]], [[3, 0, 0], [4, 0, 0]]), 2);
  assert.equal(at([[0, 0, 0], [1, 0, 0]], [[0, 2, 0], [1, 2, 0]]), 2);
});

test('GIVEN the game and the Fight Sim WHEN the showcase brings its own sword THEN the game still has its greatsword as it was, and nobody else loads the rules of this page', async () => {
  const { weapons } = scope.HadesData, { greatsword, longsword } = weapons;
  assert.deepEqual([greatsword.reach, greatsword.alt.name, greatsword.damage, longsword.reach > 3], [2.45, 'Whirlwind', 39, true]);
  const { readFileSync, readdirSync } = await import('node:fs'), pages = new URL('../public/', import.meta.url);
  for (const file of [...readdirSync(pages).filter(name => name.endsWith('.html') && !/^(showcase(-admin)?|hunt-3d)\.html$/.test(name)), '../index.html', '../src/adapters/arena.ts']) assert.doesNotMatch(readFileSync(new URL(file, pages), 'utf8'), /showcase-(ward|attacks|bout|moves)/, file);
});
