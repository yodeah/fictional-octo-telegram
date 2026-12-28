// Shields in the showcase: who catches a blow, where the blade stops, what the weight on either side does, and how the 3D models
// show it. Everything here runs on the shipped models and the real bout; only the graphics chip is left out.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { browser } from './showcase-harness.ts';

interface Drawn { matrices: Float32Array; angle: number; paths: unknown[]; x: number; y: number }
interface Bears { give?: number; age: number; low: number; high: number }
interface Shown { name: string; at: number; part?: string; bears?: Bears }
const FRAME = 1 / 60, K = .64;
const { scope } = browser({ drawn: false }), { HadesShowcaseShield: Shield, HadesShowcaseBout: Bout, HadesShowcaseLineup: Lineup, HadesShowcaseAttacks: Attacks, HadesLiveWeight: Weight, HadesLiveModel: Model } = scope;
const require = createRequire(import.meta.url);
let clock = 0;
scope.performance.now = () => clock * 1000;

/** A fighter as the page has him in 3D, on a chip that only writes down what it is to draw. */
async function sculpted(fighter: string) {
  const model = await Model.load(fighter), drawn: Drawn = { matrices: new Float32Array(model.size), angle: 0, paths: [], x: 0, y: 0 };
  const paint = { canvas: { height: 900 }, draw(_: object, matrices: Float32Array, { angle, paths }: Drawn) { drawn.matrices.set(matrices); Object.assign(drawn, { angle, paths }); return { x: 0, y: 0, w: 1, h: 1, wide: 64, high: 64 }; } };
  const live = scope.HadesLiveCast.sculpt(model, paint, { blue: false, density: () => 60, shadows: () => false, finer: () => 1 });
  const { clips } = model, shown: Shown[] = [];
  const picture = (view: number, name: string, frame: number, at: number, how: object) => { shown.push({ name, at, ...how }); return live.picture(view, name, frame, at, how); };
  return { shown, turns: true, model, drawn, markAt: live.markAt, blows: live.blows, marks: live.marks, has: (name: string) => name in clips, loaded: (name: string) => name in clips, viewOf: () => 0, frameOf: () => 0, expect() {}, picture };
}

/** A bout in 3D without a page: it holds the picture as the page does and draws every frame. */
async function bout(sides: string, seed: number) {
  const line = Lineup.lineOf(Lineup.sidesOf(sides)), cast = await Promise.all(line.map(({ fighter }: { fighter: string }) => sculpted(fighter)));
  const { duel, stage, step, wits } = Bout.start(line, cast, seed);
  const men = duel.fighters;
  let hold = 0;
  function draw() {
    clock += FRAME;
    const home = men.map(({ x, y }: Drawn) => [x, y]);
    for (const f of men) { const [x, y] = stage.shift(f.index); f.x += x; f.y += y; }
    for (const f of men) {
      const image = stage.picture(f, f.facing, f.gait > .5 ? 'run' : 'idle', '', 0), { drawn } = cast[f.index];
      Object.assign(drawn, { x: f.x + image.x, y: f.y + (image.y + image.air) / K });
    }
    for (const [i, f] of men.entries()) [f.x, f.y] = home[i];
  }
  return {
    duel, stage, wits, men, cast, line, step, draw,
    /** One picture on. `told` hears what happened in it. */
    frame(told: (e: any, parted: any) => void = () => {}) {
      if (hold > 1e-6) hold -= FRAME;
      else step((e: any, blow: any, thrown: boolean, parted: any) => { hold = Math.max(hold, thrown ? blow?.impact.freeze ?? .02 : 0, parted?.hold ?? 0); told(e, parted); });
      draw();
    }
  };
}
// How deep a blade is in a shield, in the picture just drawn. Below 0 it is in front of it.
function depth(striker: any, bearer: any, fighter: string) {
  const board = Shield.boards[fighter], at = ({ drawn: { x, y, angle } }: any) => ({ x, y, angle });
  const still = { ...striker.model, bone: (_: string, __: number, bone: number, out: Float32Array) => out.set(striker.drawn.matrices.subarray(bone * 12, bone * 12 + 12)) };
  return Shield.deepest(still, '', 0, at(striker), board, bearer.drawn.matrices.subarray(board.bone * 12), at(bearer));
}

test('GIVEN Kalypso against Astrid WHEN the shield catches a blow THEN no blade gets past its face, from the touch to the end of the recoil, and the sparks are where they touch', async () => {
  const seen: Record<string, number> = {}, bad: string[] = [];
  for (let seed = 1; seed <= 14; seed++) {
    const fight = await bout('axe-blades', seed), [bearer, striker] = fight.cast;
    let caught: { blow: string; action: object } | undefined;
    while (fight.duel.winner === null && fight.duel.time < 40) {
      fight.frame((e, parted) => {
        if (e.type !== 'block') return;
        const { action } = fight.men[1];
        caught = { blow: action.blow, action };
        seen[action.blow] = (seen[action.blow] ?? 0) + 1;
        // The spot lies on the blade and on the wood.
        const { x, y, angle } = { ...fight.men[0], angle: Math.atan2(fight.men[1].y - fight.men[0].y, fight.men[1].x - fight.men[0].x) }, [ahead, , up] = Shield.into({ x, y, angle }, parted.spot);
        if (!(ahead > .3 && ahead < 1.6 && up > 1.6 && up < 3)) bad.push(`${seed} ${action.blow} sparks at ${parted.spot}`);
      });
      if (caught && fight.men[1].action !== caught.action) caught = undefined;
      // Once she strikes or is struck herself, it is another matter.
      if (!caught || fight.men[0].action || !fight.stage.showing(0).startsWith('brace')) continue;
      const { deep } = depth(striker, bearer, 'axe');
      if (deep > .1) bad.push(`${seed} at ${fight.duel.time.toFixed(2)} ${caught.blow} ${fight.stage.showing(1)}: ${deep.toFixed(2)}`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(['lunge', 'cross', 'leap'].every(blow => seen[blow]! >= 3), JSON.stringify(seen));
});

test('GIVEN every shield against every weapon WHEN many bouts play THEN no blow that can be blocked hits through a shield that is up, ready and in front, and what is stopped neither hurts nor bleeds', async () => {
  const bearers: Record<string, string[]> = { axe: ['sword', 'hammer', 'flail', 'blades'], flail: ['sword', 'hammer', 'axe', 'blades'], sword: ['hammer', 'flail', 'axe', 'blades'] };
  const bad: string[] = [], line = { hits: 0, stopped: 0 };
  let kalypsos = 0, caught = 0;
  const sides = [...Object.entries(bearers).flatMap(([own, others]) => others.map(other => `${own}-${other}`)), 'axe,flail-blades,hammer', 'sword,axe-blades,flail'];
  for (const pairing of sides) for (let seed = 1; seed <= (pairing === 'axe-blades' ? 30 : 5); seed++) {
    const { duel, wits, step, men } = await bout(pairing, seed), up = men.map(() => men.map(() => 0)), stopped = new Set<object>();
    while (duel.winner === null && duel.time < 90) {
      // Written out here once more, by hand, so that the rule is not measured with itself.
      for (const f of men) for (const by of men) {
        const free = !f.action && !f.dead && f.kit.shield !== 'none' && f.stunnedUntil <= duel.time && f.guardDownUntil <= duel.time && f.lastHurt < duel.time - .25 && f.energy > 25;
        const turned = Math.abs(Math.atan2(Math.sin(Math.atan2(by.y - f.y, by.x - f.x) - f.facing), Math.cos(Math.atan2(by.y - f.y, by.x - f.x) - f.facing)));
        up[f.index]![by.index] = free && turned < 1.1 ? up[f.index]![by.index]! + 1 : 0;
      }
      step((e: any, blow: any, _: boolean, parted: any) => {
        if (parted) { stopped.add(men[parted.by].action); line.stopped++; }
        if (e.type !== 'hit' || !blow || e.style !== 'melee') return;
        const by = men[e.by], where = `${pairing} ${seed} at ${duel.time.toFixed(2)}: ${blow.name}`;
        line.hits++;
        if (stopped.has(by.action)) bad.push(`${where} hits after it was stopped`);
        // As long as it takes to settle it, and that it lands: a shield that was there all the time is never passed.
        if (!blow.line.unblockable && up[e.who]![e.by]! >= 20) bad.push(`${where} goes through a shield`);
      });
    }
    if (pairing === 'axe-blades') { kalypsos += wits.past[1].length; caught += stopped.size; }
  }
  assert.deepEqual(bad, []);
  assert.ok(line.stopped > 300 && line.hits > 1000, JSON.stringify(line));
  assert.ok(caught / kalypsos > .15 && caught / kalypsos < .3, `${caught} of ${kalypsos} of Kalypso's blows stopped`);
});

test('GIVEN the table of weights the moves are made with WHEN shields weigh blows THEN they use the same kilograms, and the heavier a blow the more shield and bearer give and the less its weapon is thrown back', () => {
  const { held } = require('../../tools/gladiator/weights.cjs');
  for (const [thing, kilos] of Object.entries(Shield.KILOS)) assert.equal(kilos, held[thing], thing);
  const weighed = (fighter: string, blow: string, shield = 'round', perfect = false) => Shield.weigh(Attacks.lists[fighter][blow], fighter, shield, perfect);
  const rising = [weighed('blades', 'lunge'), weighed('axe', 'cleave'), weighed('blades', 'leap'), weighed('maul', 'slam')];
  for (const [i, one] of rising.entries()) {
    const less = rising[i - 1];
    if (less) assert.ok(one.load > less.load && one.hold >= less.hold && one.give >= less.give && one.slide >= less.slide && one.bounce < less.bounce, `${i}`);
  }
  const [sword, , leap, hammer] = rising;
  assert.ok(sword.slide < .02 && sword.back === 0 && leap.back > .2 && hammer.slide > .4, 'a sword moves nobody, a leap comes back, a hammer shoves her');
  assert.ok(weighed('blades', 'lunge', 'scutum').give < sword.give, 'the tall shield gives less');
  assert.ok(sword.eased > 9 && hammer.eased === 0, 'and only a heavy one takes her breath');
  const perfect = weighed('blades', 'lunge', 'round', true);
  assert.ok(perfect.give < 0 && perfect.hold > sword.hold && perfect.late > sword.late && perfect.slide === 0, 'well timed, the shield goes at the blade');
});

test('GIVEN the shields of the shipped models WHEN they are measured THEN their faces are where the rules think they are, with iron in the middle and on the rim', async () => {
  const still = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  for (const [fighter, board] of Object.entries<any>(Shield.boards)) {
    const { mesh, vertices, spread } = await Model.load(fighter), bytes = new DataView(mesh.buffer, mesh.byteOffset), rings = new Map<number, number>();
    for (let i = 0; i < vertices; i++) {
      const at = i * 28;
      if (bytes.getUint8(at + 20) !== board.bone || bytes.getUint8(at + 24) < 250) continue;
      const { deep, u, v } = Shield.against(board, still, [0, 2, 4].map(k => bytes.getInt16(at + k, true) / 32767 * spread));
      const ring = Math.floor(Math.hypot(u, v) * 10);
      // The corners of the tall one are rounded off.
      if (deep === -Infinity || ring > 8) continue;
      rings.set(ring, Math.min(rings.get(ring) ?? Infinity, deep));
    }
    for (const [ring, deep] of rings) assert.ok(Math.abs(deep) < .07, `${fighter}, ${ring * 10} cm out: ${deep.toFixed(3)}`);
    assert.ok(rings.size >= 5, fighter);
  }
  const { boards: { axe, gladius }, iron } = Shield;
  assert.deepEqual([iron(axe, 0, .1), iron(axe, .3, .1), iron(axe, 0, .6), iron(gladius, .4, 0), iron(gladius, 0, .75), iron(gladius, .2, .4)], [true, false, true, true, true, false]);
});

test('GIVEN nothing that touches WHEN the moment of a blow is looked for THEN it is the usual one, in the middle of the shield', async () => {
  const kalypso = await Model.load('blades'), astrid = await Model.load('axe'), { axe: board } = Shield.boards;
  const held = astrid.pose('brace', .14, new Float32Array(astrid.size)).subarray(board.bone * 12), hers = { x: 0, y: 0, angle: 0 };
  const near = (x: number) => Shield.touch(kalypso, 'lunge', () => ({ x, y: 0, angle: Math.PI }), board, held, hers, { from: .2, to: .28, usual: .268 });
  const { time, u, v, spot, iron } = near(9);
  assert.deepEqual([time, u, v, iron], [.268, 0, 0, true]);
  assert.ok(spot[0] > .5 && spot[0] < 1.5 && spot[2] > 1.5 && spot[2] < 3, `${spot}`);
  assert.ok(near(2.9).time <= .28 && near(1.5).time === .2, 'and who is there already touches at once');
});

test('GIVEN a pose with a shield WHEN it has to bear something THEN shoulder, elbow and wrist stay whole, the shield goes back or forward with it, and in the end all is as before', async () => {
  for (const fighter of ['axe', 'flail', 'gladius']) {
    const model = await Model.load(fighter), board = Shield.boards[fighter], { shoulder, elbow, wrist } = Weight.jointsOf(model), { carried } = Model;
    const shield = (m: Float32Array) => carried(m, board.bone, board.at), apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
    assert.equal(Weight.jointsOf(model), Weight.jointsOf(model), 'found once');
    for (const [name, at] of [['brace', .14], ['idle', .3], ['run', .6]] as const) {
      const was = model.pose(name, at, new Float32Array(model.size)), changed = (bears: object) => Weight.bear(model, was.slice(), { board, ...bears });
      for (const bears of [{ age: .05, give: .2, u: .3, v: .2 }, { age: .05, give: -.08, u: -.2 }, { age: .1, give: .25, v: -.5 }, { low: 1 }, { high: 1 }, { age: .06, give: .1, low: .5 }]) {
        const m = changed(bears), gaps = [[11, 12, shoulder], [12, 13, elbow], [13, 14, wrist]].map(([a, b, spot]: any) => apart(carried(m, a, spot), carried(m, b, spot)));
        const before = [[11, 12, shoulder], [12, 13, elbow], [13, 14, wrist]].map(([a, b, spot]: any) => apart(carried(was, a, spot), carried(was, b, spot)));
        assert.ok(gaps.every((gap, i) => gap < before[i]! + .03), `${fighter} ${name} ${JSON.stringify(bears)}: ${gaps}`);
      }
      const home = shield(was)[0]!;
      assert.ok(shield(changed({ age: .05, give: .2 }))[0]! < home - .1 && shield(changed({ age: .07, give: -.08 }))[0]! > home + .02, `${fighter} ${name}`);
      assert.ok(shield(changed({ low: 1 }))[2]! < shield(was)[2]! - .3 && shield(changed({ high: 1 }))[2]! > shield(was)[2]!, `${fighter} ${name}`);
      assert.ok(apart(shield(changed({ age: 3, give: .2 })), shield(was)) < 1e-3);
    }
  }
  assert.deepEqual([Weight.swing(0, { fast: 26, damp: 11 }), Weight.swing(-1, { fast: 26, damp: 11 })], [0, 0]);
});

test('GIVEN weapons without a recoil of their own WHEN a shield stops them THEN they go back the way they came, without a smear, and are home as the blow is over', async () => {
  for (const pairing of ['axe-hammer', 'axe-sword', 'sword-axe', 'sword-flail']) {
    const parts = new Set<string>();
    let stops = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const fight = await bout(pairing, seed), [, striker] = fight.cast;
      let from: { at: number; action: object } | undefined;
      while (fight.duel.winner === null && fight.duel.time < 25) {
        const { action } = fight.men[1];
        fight.frame((e, parted) => { if (e.type === 'block' && parted?.by === 1) { from = undefined; stops++; } });
        const { name, at, part } = striker.shown.at(-1)!;
        if (!part) continue;
        parts.add(part);
        assert.equal(striker.drawn.paths.length, 0);
        if (part === ':back') {
          if (from?.action === action) assert.ok(at <= from!.at + 1e-9, `${pairing} ${name} goes on to ${at}`);
          from = { at, action };
        } else assert.ok(at <= striker.blows[name].seconds + .02);
      }
    }
    assert.ok(stops > 3 && parts.has(':back') && parts.has(':home'), `${pairing}: ${stops} stopped, ${[...parts]}`);
  }
});

test('GIVEN a guard that can not hold WHEN a blow comes all the same THEN the shield hangs low as it lands, and one without a guard for overhead blows lifts his shield over his head', async () => {
  const low: number[] = [], roofs: number[] = [];
  for (const pairing of ['flail-blades', 'axe-hammer', 'axe-sword']) for (let seed = 1; seed <= 8; seed++) {
    const fight = await bout(pairing, seed), [bearer] = fight.cast;
    while (fight.duel.winner === null && fight.duel.time < 30) {
      const busy = fight.men[0].action;
      let late = false, roof = false;
      fight.frame((e, parted) => {
        const { action } = fight.men[1];
        late ||= e.type === 'hit' && e.who === 0 && action?.fate === 'late' && !action.second && !busy && !fight.men[0].dead;
        roof ||= pairing === 'flail-blades' && e.type === 'block' && parted?.by === 1 && Attacks.lists.blades[action.blow].guard === 'high';
      });
      const { bears } = bearer.shown.at(-1)!;
      if (late) low.push(bears?.low ?? 0);
      if (roof) roofs.push(bears?.high ?? 0);
    }
  }
  assert.ok(low.length > 5 && low.filter(down => down > .5).length > low.length * .7, `${low.map(down => down.toFixed(1))}`);
  assert.ok(roofs.length > 1 && roofs.every(up => up > .9), `${roofs}`);
});

test('GIVEN a bearer who has just turned a bolt away WHEN a sword comes right after THEN it still meets the shield where that is', async () => {
  let met = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const fight = await bout('axe-blades', seed), [bearer, striker] = fight.men;
    while (fight.duel.winner === null && fight.duel.time < 25) {
      const { action } = striker;
      if (action?.fate === 'caught' && action.t > action.windup - FRAME * 1.5) fight.stage.guard(0, 'deflect');
      fight.frame((e, parted) => {
        if (e.type !== 'block' || parted?.by !== 1) return;
        const [ahead, aside, up] = Shield.into({ x: bearer.x, y: bearer.y, angle: bearer.facing }, parted.spot);
        // Its middle is 1.24 from hers, and it reaches .62 round that.
        assert.ok(ahead > .3 && Math.hypot(ahead, aside) < 1.9 && up > 1.4 && up < 3.2, `${parted.spot}`);
        met++;
      });
    }
  }
  assert.ok(met > 4, `${met}`);
});
