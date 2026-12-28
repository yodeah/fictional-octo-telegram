// What a blow does to a 3D fighter's shield, on top of his clip: it is driven back and turned about its grip, springs home, and
// takes hand and arm along, the trunk a moment later. A guard that is down hangs low and aside. Bones only; it draws nothing.
(function () {
  const { carried } = window.HadesLiveModel;
  const PART = 12;
  // The bones of the left arm, as tools/gladiator/live.py numbers them, and those that go with the shoulders whatever their height.
  const UPPER = 12, LOWER = 13, HAND = 14, HELD = 26, ARMS = [11, 12, 13, 14, 18, 19, 20, 21, 25, 26];
  // The shield is there in a blink, swings back a little past its place and is still. The trunk answers later and slower.
  // Pushed forward to throw a blade off, it follows that by `AFTER`.
  const SPRING = { fast: 26, damp: 11 }, AFTER = .02, LATER = .04, SLOWER = { fast: 15, damp: 9 };
  // How far a blow at the rim turns it at most, how far the back goes for each unit the shield gives, and from which height on it does.
  const TWIST = .21, BACK = .55, HIPS = 1.15, SHOULDERS = 2.05;
  // Where a guard that is down has gone: back, to the outside and down, and how far it has turned from him.
  const LOW = [-.10, .16, -.52], ASIDE = .55;
  // And where it goes over his head, for whoever has no clip of that: in, up, and leaned back.
  const HIGH = [-.20, -.12, .62], ROOF = -.85;

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  const less = (a, b) => plus(a, b, -1);

  /** A push that dies away: 1 at its height, then back and once a little beyond. */
  function swing(age, { fast, damp }) {
    if (age <= 0) return 0;
    const top = Math.atan2(fast, damp) / fast;
    return Math.exp(-damp * (age - top)) * Math.sin(fast * age) / Math.sin(fast * top);
  }

  // A turn about an axis as three rows of three.
  function about([x, y, z], angle) {
    const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
    return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  }
  // The shortest turn that brings one way to another.
  function toward(a, b) {
    const axis = cross(a, b), long = Math.hypot(...axis);
    return long < 1e-6 ? about([0, 0, 1], 0) : about(axis.map(v => v / long), Math.atan2(long, dot(a, b)));
  }

  /** Turns a bone about a spot and then moves it on. */
  function move(m, bone, turn, spot, on) {
    const at = bone * PART;
    for (let c = 0; c < 4; c++) {
      const from = [m[at + c], m[at + 4 + c], m[at + 8 + c]], arm = c === 3 ? less(from, spot) : from;
      for (let r = 0; r < 3; r++) m[at + r * 4 + c] = dot(turn[r], arm) + (c === 3 ? spot[r] + on[r] : 0);
    }
  }

  // The spot two bones share in every pose is the joint between them. The files do not name it, so it is found from the poses:
  // least squares over `(A - B) p = b - a`.
  function jointOf(model, one, other) {
    const sums = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], a = new Float32Array(PART), b = new Float32Array(PART);
    for (const [name, { count, loop, times }] of Object.entries(model.clips)) for (let i = 0; i < count; i += 2) {
      const at = loop ? i / count : times[i];
      model.bone(name, at, one, a);
      model.bone(name, at, other, b);
      for (let r = 0; r < 3; r++) {
        const row = [0, 1, 2].map(c => a[r * 4 + c] - b[r * 4 + c]), off = b[r * 4 + 3] - a[r * 4 + 3];
        for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) sums[j][k] += row[j] * (k < 3 ? row[k] : off);
      }
    }
    const columns = [0, 1, 2].map(c => sums.map(row => row[c])), right = sums.map(row => row[3]), whole = dot(columns[0], cross(columns[1], columns[2]));
    return [0, 1, 2].map(i => { const [p, q, r] = columns.map((column, c) => c === i ? right : column); return dot(p, cross(q, r)) / whole; });
  }
  const known = new WeakMap();
  function jointsOf(model) {
    if (!known.has(model)) known.set(model, { shoulder: jointOf(model, 11, UPPER), elbow: jointOf(model, UPPER, LOWER), wrist: jointOf(model, LOWER, HAND) });
    return known.get(model);
  }

  // The arm follows the hand: the elbow stays on the side it is on, and out of reach the hand comes no farther.
  function follow(m, { shoulder, elbow, wrist }, moved) {
    const S = carried(m, UPPER, shoulder), E = carried(m, UPPER, elbow), W = carried(m, LOWER, wrist), upper = Math.hypot(...less(E, S)), lower = Math.hypot(...less(W, E));
    const span = less(moved, S), long = Math.hypot(...span), far = Math.min(long, (upper + lower) * .995), way = span.map(v => v / long), hint = less(E, S);
    const along = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far), side = plus(hint, way, -dot(hint, way)), wide = Math.max(1e-6, Math.hypot(...side));
    const bent = plus(plus(S, way, along), side, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) / wide), hand = plus(S, way, far);
    move(m, UPPER, toward(less(E, S), less(bent, S)), S, [0, 0, 0]);
    move(m, LOWER, toward(less(W, E), less(hand, bent)), E, less(bent, E));
    return less(hand, moved);
  }

  /** Changes a pose by what the shield has to take. `give` is how far it is driven back `age` seconds ago, by a blow `u` across and `v` up
   * from its middle; `low` and `high`, 0 to 1, how far the guard is down, or up over the head. */
  function bear(model, m, { board, age = 9, give = 0, u = 0, v = 0, low = 0, high = 0 }) {
    // First the back, from the hips up: every bone by its height, so that cloak, hair and mail go with what they hang on.
    const lean = BACK * give * swing(age - LATER, SLOWER), still = [0, 0, 0];
    if (Math.abs(lean) > 1e-4) {
      const hips = carried(m, 1, [0, 0, HIPS]);
      for (let b = 0; b < model.bones; b++) {
        const share = ARMS.includes(b) ? 1 : Math.min(1, Math.max(0, (carried(m, b, model.spheres[b])[2] - HIPS) / (SHOULDERS - HIPS)));
        if (share && !(b > 14 && b < 18) && !(b > 21 && b < 25)) move(m, b, about([0, 1, 0], -lean * share), hips, still);
      }
    }
    const sprung = swing(give < 0 ? age - AFTER : age, SPRING), push = give * sprung, joints = jointsOf(model), grip = carried(m, HAND, joints.wrist);
    // The face looks at the blow; what is hit off the middle goes back on that side.
    const [x, y, z] = board.way, flat = Math.hypot(x, y), at = HELD * PART, turned = way => [0, 4, 8].map(r => m[at + r] * way[0] + m[at + r + 1] * way[1] + m[at + r + 2] * way[2]);
    const across = [-y / flat, x / flat, 0], up = cross(board.way, across), arm = turned(plus(across.map(n => n * u), up, v)), face = turned([x, y, z]);
    const axis = cross(face, arm), far = Math.hypot(...axis), tilt = far > .02 ? Math.min(TWIST, Math.abs(give) * far * 6) * Math.sign(give) * sprung : 0;
    const twist = far > .02 ? about(axis.map(n => n / far), tilt) : about([0, 0, 1], 0), hang = about([0, 0, 1], ASIDE * low), roof = about([0, 1, 0], ROOF * high);
    const on = plus(plus([-push, 0, 0], LOW, low), HIGH, high), short = follow(m, joints, plus(grip, on));
    for (const bone of [HAND, HELD]) {
      move(m, bone, twist, grip, still);
      move(m, bone, roof, grip, still);
      move(m, bone, hang, grip, plus(on, short));
    }
    return m;
  }

  window.HadesLiveWeight = { bear, swing, jointsOf };
})();
