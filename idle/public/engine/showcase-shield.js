// What a shield is worth in the showcase: whether it is there when a blow comes, where the blade meets it, and how the weight on
// either side decides who gives way. The bout (showcase-bout.js) and the moves (showcase-moves.js) ask here; nothing is drawn.
(function () {
  const { angleDiff, shieldUp } = window.HadesSimCore, { shields } = window.HadesData, { carried } = window.HadesLiveModel;
  // Seconds before the touch in which it is settled, once and for all, whether the shield is there. So long it is on its way.
  // Whoever is still busy then may free himself until `LAST`.
  const LEAD = .14, LAST = .09;
  // For so long after a hit nobody has his guard together again.
  const FLINCH = .25;
  // The one table of weights, in kilograms, as the moves are made with them (tools/gladiator/weights.cjs). Behind a shield is an arm.
  const KILOS = { gladius: 1.4, scutum: 11, maul: 13, flail: 1.6, ball: 4.2, round: 4.5, arbalest: 12, axe: 3, sword: 1.5, longsword: 2.4, dagger: .6, staff: 2.8, greatsword: 3, bow: 1.2, fist: .7 }, ARM = 3;
  // What stands behind a shield he strikes with, besides the kilograms above (`behind` in weights.cjs), and how long any hit holds the picture at least.
  const BEHIND = { scutum: 12, round: 9 }, HANGS = .03;
  // What a fighter strikes with, if the blow does not say `with`.
  const HOLDS = { skeleton: 'gladius', gladius: 'gladius', lone: 'gladius', maul: 'maul', flail: 'ball', arbalest: 'dagger', bow: 'dagger', fists: 'fist', axe: 'axe', blades: 'sword', knight: 'longsword', wizard: 'staff', demon: 'greatsword' };

  // Who strikes with more behind it than a man has: how much more his blow counts for whoever stops it.
  const FORCE = { demon: 1.5 };

  /** Whether his shield is up and between him and the other, and he has his hands and his breath free to hold it there. */
  function ready(duel, f, by) {
    const { action: a, kit } = f, busy = a && (a.t < a.windup + a.active || !['attack', 'alt'].includes(a.kind));
    return !f.dead && shieldUp(f) && !busy && f.stunnedUntil <= duel.time && f.guardDownUntil <= duel.time && f.lastHurt < duel.time - FLINCH
      && f.energy >= shields[kit.shield].energy && Math.abs(angleDiff(f.facing, Math.atan2(by.y - f.y, by.x - f.x))) < 1.2;
  }

  const isShield = thing => Object.hasOwn(BEHIND, thing);
  /** A blow as it is with the shield he really holds: the lists say what it was made with. */
  const armed = (blow, shield) => isShield(blow.with) && blow.with !== shield ? { ...blow, with: shield } : blow;
  /** The same of what it does to whoever it hits (`impact` in weights.cjs): all of that grows with the kilograms behind it. */
  function impactOf(impact, { with: made }, shield) {
    if (!isShield(made) || made === shield) return impact;
    const more = (KILOS[shield] + BEHIND[shield]) / (KILOS[made] + BEHIND[made]);
    return { ...impact, push: impact.push * more, stagger: impact.stagger * more, freeze: HANGS + (impact.freeze - HANGS) * more };
  }

  /** What becomes of both when a blow is stopped: seconds the picture holds, how far shield and bearer give, how far the attacker is
   * thrown (`back` on the sand, `bounce` his weapon), for how much longer he is open, and how much
   * breath (`eased`) the bearer keeps of what the game asks for it. */
  function weigh({ with: things, rides = 0 }, fighter, shield, perfect) {
    const kilos = [things ?? HOLDS[fighter]].flat().reduce((sum, thing) => sum + KILOS[thing], rides), load = kilos / (KILOS[shield] + ARM) * (FORCE[fighter] ?? 1);
    return {
      load, perfect, hold: Math.min(.11, .035 + .075 * load) + (perfect ? .03 : 0),
      give: perfect ? -.08 : Math.min(.25, .01 + .19 * load), slide: perfect ? 0 : Math.min(.5, .4 * load ** 2),
      back: rides * .12, bounce: 1 / (1 + load * .9), late: .15 + (perfect ? .35 : 0),
      eased: shields[shield].energy * Math.max(0, 1 - load)
    };
  }

  // The shields as the models have them in their hands: the bone each hangs on, its middle, the way it looks, how far it reaches
  // (round, or half its width and height) and how far its face stands out at each distance from the middle. Boss and rim are of iron.
  const boards = {
    skeleton: { bone: 26, at: [.579, 1.004, 1.662], way: [.967, .252, .021], round: .54, boss: .15, face: [[0, .143], [.09, .128], [.15, .082], [.16, .05], [.47, .05], [.48, .07], [.54, .07]] },
    axe: { bone: 26, at: [.734, .998, 1.603], way: [.963, .267, .024], round: .62, boss: .17, face: [[0, .154], [.11, .15], [.2, .062], [.3, .024], [.4, .007], [.5, -.019], [.62, -.075]] },
    flail: { bone: 26, at: [.750, .987, 1.509], way: [.965, .262, .006], round: .62, boss: .15, face: [[0, .338], [.1, .10], [.2, .029], [.3, .006], [.4, -.027], [.5, -.036], [.62, -.08]] },
    gladius: { bone: 26, at: [.714, 1.041, 1.690], way: [.967, .254, .015], half: [.44, .80], boss: .17, face: [[0, .17], [.11, .14], [.2, .07], [.3, .049], [2, .049]] }
  };
  /** The shield a fighter holds: his own, or the one live-shield.js has put into his hand, carried there as its model was. */
  function boardOf(fighter, model) {
    if (!model?.shield) return boards[fighter];
    const { from, bone, by } = model.shield, board = boards[from], step = [by[3], by[7], by[11]];
    return { ...board, bone, at: carried(by, 0, board.at), way: carried(by, 0, board.way).map((v, i) => v - step[i]) };
  }

  const RIM = .08;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function heightOf(face, r) {
    const i = Math.max(1, face.findIndex(([far]) => far >= r)), [[near, low], [far, high]] = [face[i - 1], face[i]];
    return low + (high - low) * (r - near) / (far - near);
  }

  /** Where a point is on the shield: `deep` behind its face (in front of it below 0), `u` across and `v` up from its middle, and
   * whether it is within its rim at all. `matrix` is what the pose did to the bone the shield hangs on. */
  function against(board, matrix, spot) {
    const moved = [0, 1, 2].map(i => spot[i] - matrix[i * 4 + 3]), p = [0, 1, 2].map(c => matrix[c] * moved[0] + matrix[4 + c] * moved[1] + matrix[8 + c] * moved[2] - board.at[c]);
    const [x, y, z] = board.way, flat = Math.hypot(x, y), u = (p[1] * x - p[0] * y) / flat, v = (p[2] * flat ** 2 - z * (p[0] * x + p[1] * y)) / flat, r = Math.hypot(u, v);
    const within = board.round ? r < board.round : Math.abs(u) < board.half[0] && Math.abs(v) < board.half[1];
    return { deep: within ? heightOf(board.face, r) - dot(p, board.way) : -Infinity, u, v };
  }
  /** Whether iron is hit there, or wood. */
  const iron = ({ round, half, boss }, u, v) => Math.hypot(u, v) < boss || (round ? Math.hypot(u, v) > round - RIM : Math.abs(u) > half[0] - RIM || Math.abs(v) > half[1] - RIM);

  // From a man's own space, x ahead of him and y to his left, to the arena's, whose y runs down the screen, and back.
  const outOf = ({ x, y, angle }, [ahead, left, up]) => [x + ahead * Math.cos(angle) + left * Math.sin(angle), y + ahead * Math.sin(angle) - left * Math.cos(angle), up];
  const into = ({ x, y, angle }, [a, b, up]) => [(a - x) * Math.cos(angle) + (b - y) * Math.sin(angle), (a - x) * Math.sin(angle) - (b - y) * Math.cos(angle), up];

  const ALONG = 24, HILT = .12, FINE = .0005, COARSE = .003, matrix = new Float32Array(12);
  /** The point of his blades that is deepest in a shield, at a moment of a clip. `his` and `hers` are the places of the two. */
  function deepest(man, name, time, his, board, held, hers) {
    let most = { deep: -Infinity };
    for (const [hand, edge] of man.edges.entries()) {
      if (!edge) continue;
      man.bone(name, time, man.hands[hand], matrix);
      const [grip, point] = edge.map(spot => into(hers, outOf(his, carried(matrix, 0, spot))));
      for (let i = 0; i <= ALONG; i++) {
        const t = HILT + (1 - HILT) * i / ALONG, spot = grip.map((v, axis) => v + (point[axis] - v) * t), on = against(board, held, spot);
        if (on.deep > most.deep) most = { ...on, hand, spot };
      }
    }
    return most;
  }

  /** Where the boss of a shield is in the arena. */
  const middle = (board, held, hers) => outOf(hers, carried(held, 0, board.at.map((v, i) => v + board.way[i] * board.face[0][1])));

  /** The first moment between `from` and `to` in which a blade touches the shield, and where that is in the arena. If none
   * does, `usual`, and the middle of the shield. `his` is where he is at each moment of his clip. */
  function touch(man, name, his, board, held, hers, { from, to, usual }) {
    const at = time => deepest(man, name, time, his(time), board, held, hers);
    let rough = from;
    while (rough <= to && at(rough).deep < 0) rough += COARSE;
    // Then in small steps over the last stretch.
    for (let time = Math.max(from, rough - COARSE); rough <= to; time += FINE) {
      const { deep, u, v, spot } = at(time);
      // The moment before, so that it lies on the wood and not in it.
      if (deep >= 0) return { time: Math.max(from, time - FINE), u, v, spot: outOf(hers, spot), iron: iron(board, u, v) };
    }
    return { time: usual, u: 0, v: 0, spot: middle(board, held, hers), iron: true };
  }

  window.HadesShowcaseShield = { LEAD, LAST, FLINCH, KILOS, HOLDS, FORCE, boards, boardOf, armed, impactOf, ready, weigh, against, iron, deepest, middle, touch, outOf, into };
})();
