// Fighting without a shield in the showcase: who wards a blow off with his own weapon, when he is quick enough for it, where the two weapons touch and
// what it does to both (docs/sword-handling.md). Only this page knows of it. A fighter joins with a line in `men` and the clips it speaks of.
// The bout (showcase-bout.js), the attacks (showcase-attacks.js) and the moves (showcase-moves.js) ask here; nothing is drawn.
(function () {
  const { angleDiff, emit, unit } = window.HadesSimCore, { LEAD, LAST, FLINCH, KILOS, HOLDS, FORCE, outOf, into } = window.HadesShowcaseShield, { carried } = window.HadesLiveModel;
  const STEP = 1 / 60;

  // ward     how often he tries to turn a blow off that he can (0 to 1), and how often of those he is too late
  // quick    how much oftener that is with a blow that is wound up in less than `QUICK` seconds
  // breath   what he needs left to try, and what every ward costs him besides the weight of the blow
  // spare    his shield does this for him: the blade only turns what weighs less than so much, and only while the shield is not there
  // hands    how many hold the weapon, two if it does not say; `arms` is what they weigh behind it, in kilograms
  // holds    from which load on a blow drives him back, `HEAVY` if it does not say
  // most     the load of a blow that is too much for his blade: he does not even try. shows: the one guard he has, whichever way a blow comes
  // bars     he also turns off shields, shoulders and pommels; calm: from any side, just after he was hurt himself, and with a sword a shield has thrown back
  // yields   how often he gives up a blow he is winding up himself for one that would land sooner
  // flings   how far whoever he has turned off is thrown back, and by how much longer he is open for it
  const men = {
    knight: { ward: .95, tardy: .16, quick: .6, breath: 5 },
    gladius: { ward: .15, spare: .5, breath: 4, hands: 1, arms: 3.5 },
    // The same man with an empty left hand: now the blade is all he has.
    lone: { ward: .7, tardy: .2, quick: .35, breath: 5, hands: 1, arms: 3.5, most: 1.3, shows: 'blade' },
    wizard: { ward: .9, tardy: .1, quick: .3, breath: 5 },
    // One arm, but not a man's: nothing about it costs him any effort.
    demon: { ward: .97, tardy: .04, quick: .12, breath: 1, hands: 1, arms: 16, holds: 9, bars: true, calm: true, yields: .95, flings: .35 }
  };
  // Hands and forearms behind a sword that two hands hold, in kilograms, and how much more a blow counts that is dealt with the whole body.
  const ARMS = 6, WHOLE = 1.6;
  // From this load on a blow is not only turned aside: it drives him back and still costs him some of what it would have.
  const HEAVY = .45, COSTS = .45;
  // The strong of a blade, from the cross to its middle, in shares of the way from grip to point. The weak half can hold nothing.
  const STRONG = [.12, .50];
  // How far off his way whoever struck is turned with his weapon, and how much a touch at another moment than the usual is worth avoiding.
  const ASIDE = { light: .50, heavy: .22 }, UNUSUAL = 1.2, FINE = .004;
  // How long the blow has left to come when a man is seen to raise his sword too late.
  const TOO_LATE = .05, QUICK = .3;
  // For how long whoever has reeled is seen getting up, and has no sword to spare.
  const RISES = .16;
  // And how long he is seen leading the blow off before he thinks of his own.
  const LEADS = .15, STUNG = .2, FLUNG = .45;

  /** Whether a blade can turn this blow off at all: no kick, hook or chain, no shield or shoulder thrown at him unless he `bars` those, and no bolt. */
  const wardable = ({ room, unblockable, kind, with: thing }, { bars = false } = {}) => room !== null && !unblockable && (bars || !(kind === 'blunt' && room < 2) && !['scutum', 'round', 'arbalest'].includes(thing));

  /** Whether he sees it coming and has hands, feet and breath free. The end of a blow of his own can be given up, and all of it if he `yields`. */
  function ready(duel, f, by, breath, { calm, yields } = {}) {
    // A sword that a shield has just thrown back is nowhere near where he needs it.
    const { action: a } = f, busy = a && (a.t < a.windup + a.active && !yields || !a.blow || !calm && a.fate === 'caught' && a.t < a.windup + FLUNG);
    if (f.dead || busy || f.stunnedUntil > duel.time - (calm ? 0 : RISES) || f.energy < breath) return false;
    return !!calm || f.lastHurt < duel.time - FLINCH && Math.abs(angleDiff(f.facing, Math.atan2(by.y - f.y, by.x - f.x))) < 1.2;
  }

  /** What becomes of both when a blow is turned off: seconds the picture holds, how far blade and bearer give, by how much the weapon is turned
   * aside, for how much longer its owner is open, and what it costs in breath and life. The weights are those of showcase-shield.js. */
  function weigh({ with: things, rides = 0, heavy, damage }, fighter, own) {
    const kilos = [things ?? HOLDS[fighter]].flat().reduce((sum, thing) => sum + KILOS[thing], rides), load = kilos / (KILOS[HOLDS[own]] + (men[own].arms ?? ARMS)) * (heavy ? WHOLE : 1) * (FORCE[fighter] ?? 1), hard = load > (men[own].holds ?? HEAVY), { flings = 0 } = men[own];
    return {
      load, blade: true, iron: true, perfect: false, hold: Math.min(.12, .045 + .06 * load), give: Math.min(.36, .03 + .17 * load), slide: Math.min(.5, .30 * load ** 1.5),
      back: flings, bounce: 1 / (1 + load), aside: hard ? ASIDE.heavy : ASIDE.light, late: (hard ? .08 : .22) + flings,
      breath: men[own].breath + Math.min(12, 8 * load), costs: hard ? Math.round(damage * COSTS) : 0
    };
  }

  const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], on = (a, way, t) => a.map((v, i) => v + way[i] * t);
  const within = (v, low, high) => Math.min(high, Math.max(low, v));

  /** The nearest two points of two stretches, each a pair of ends: [one, other]. */
  function nearest([a, b], [c, d]) {
    const u = less(b, a), v = less(d, c), w = less(a, c), uu = dot(u, u), vv = dot(v, v), uv = dot(u, v), uw = dot(u, w), vw = dot(v, w), flat = uu * vv - uv * uv;
    let s = flat > 1e-9 ? within((uv * vw - vv * uw) / flat, 0, 1) : 0;
    const t = within((uv * s + vw) / vv, 0, 1);
    s = within((uv * t - uw) / uu, 0, 1);
    return [on(a, u, s), on(c, v, t)];
  }

  const matrix = new Float32Array(12);
  /** The strong of what a man holds in a pose, in his own space. */
  function strong(model, pose) {
    const [grip, point] = model.edges[0].map(spot => carried(pose, model.hands[0], spot)), way = less(point, grip);
    return STRONG.map(share => on(grip, way, share));
  }

  /** The moment between `from` and `to` in which a weapon passes nearest to the strong of the blade held out against it in `pose`, and `on`: how far that has
   * to go so that they touch. `his` is where the attacker is at each moment of his clip, `hers` the place of the other. */
  function touch(man, name, his, hers, pose, place, { from, to, usual }) {
    const held = strong(hers, pose);
    let best = { cost: Infinity };
    for (let time = from; time <= to; time += FINE) for (const [hand, edge] of man.edges.entries()) {
      if (!edge) continue;
      man.bone(name, time, man.hands[hand], matrix);
      const [there, here] = nearest(edge.map(spot => into(place, outOf(his(time), carried(matrix, 0, spot)))), held), go = less(there, here), cost = Math.hypot(...go) + Math.abs(time - usual) * UNUSUAL;
      if (cost < best.cost) best = { cost, time, on: go, spot: outOf(place, there), iron: true, u: 0, v: 0 };
    }
    return best;
  }

  /** Those of one bout who fight like that. `lineOf` tells of a fighter's blow, `foesOf` who is against him, `met` keeps whom he waits for, and `beats`
   * says of a man whether his blow is one that nobody's guard is quick enough for. */
  function fence(duel, { dice, fighterOf, lineOf, foesOf, met, beats = () => false }) {
    const own = f => men[fighterOf(f)];

    // His own blow is still far from its man, and he has not begun one he would not give up for anything. Settled once for each that comes.
    function gives({ action: own }, a, left, { yields }) {
      if (!own?.blow || own.t >= own.windup || own.windup - own.t < left || own.around) return false;
      return a.gives ??= dice() < yields;
    }

    /** Whoever has no shield sees a blow coming. It is settled `LEAD` before the touch whether his sword is there in time. */
    function meet(by, rival) {
      const { action: a } = by, line = own(rival);
      if (!line || line.spare) return;
      const blow = lineOf(by), { meets = a.windup, guard } = blow;
      if (!wardable(blow, line) || a.t < meets - LEAD || weigh(blow, fighterOf(by), fighterOf(rival)).load > (line.most ?? Infinity)) return;
      const there = ready(duel, rival, by, line.breath, { calm: line.calm, yields: line.yields && gives(rival, a, meets - a.t, line) });
      // For a moment he may still make it.
      if (!there && a.t < meets - LAST) return;
      const lands = duel.time + meets - a.t, tries = there && dice() < line.ward;
      a.fate = tries && !beats(by) && dice() >= line.tardy + (a.windup < QUICK ? line.quick : 0) ? 'turned' : 'late';
      if (!tries) return;
      const seen = { who: rival.index, how: line.shows ?? guard ?? 'wall', by: by.index };
      rival.action = null;
      // The sword comes up, but the blow is quicker.
      if (a.fate === 'late') {
        rival.readyAt = Math.max(rival.readyAt, lands + STUNG);
        return { ...seen, at: lands + TOO_LATE };
      }
      return turn(by, rival, meets, seen.how);
    }

    /** Whoever has a shield, but not where the blow comes, now and then has his blade there: asked once for every blow. */
    function spare(by, rival) {
      const { action: a } = by, line = own(rival), blow = lineOf(by);
      if (!line?.spare || a.asked) return;
      a.asked = true;
      if (!wardable(blow) || blow.heavy || weigh(blow, fighterOf(by), fighterOf(rival)).load > line.spare || !ready(duel, rival, by, line.breath) || dice() >= line.ward) return;
      a.fate = 'turned';
      rival.action = null;
      return turn(by, rival, blow.meets ?? a.windup, 'blade');
    }

    // The two weapons will touch: whoever struck gets no farther, and the other looks at him until then.
    function turn(by, rival, meets, how) {
      const { action: a } = by;
      a.windup = Math.max(meets, a.t + STEP);
      // It ends on his blade, so whoever stands beside him gets nothing either.
      a.spared = new Set(foesOf(by).filter(o => o !== rival).map(o => o.index));
      a.struck = new Set([...a.spared, rival.index]);
      met[rival.index] = { by, action: a };
      return { who: rival.index, how, by: by.index, at: duel.time + Math.ceil((a.windup - a.t) / STEP - 1e-6) * STEP };
    }

    /** Tells of the blow in the step in which the two touch, and whether that is now. */
    function land(by) {
      const { action: a } = by;
      if (a?.fate !== 'turned' || a.t < a.windup) return;
      a.fate = 'done';
      const rival = duel.fighters[a.rival];
      if (rival.dead) return;
      rival.readyAt = Math.max(rival.readyAt, duel.time + LEADS);
      const [dirX, dirY] = unit(rival.x - by.x, rival.y - by.y);
      emit(duel, 'parry', { who: rival.index, by: by.index, blade: true, x: rival.x - dirX * .7, y: rival.y - dirY * .7, dirX, dirY });
      return true;
    }

    return { meet, spare, land };
  }

  window.HadesShowcaseWard = { men, STRONG, wardable, ready, weigh, nearest, strong, touch, fence };
})();
