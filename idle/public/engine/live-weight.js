// What a blow does to a 3D fighter's shield, on top of his clip: it is driven back and turned about its grip, springs home, and
// takes hand and arm along, the trunk a moment later. A guard that is down hangs low and aside. Bones only; it draws nothing.
(function () {
  const { carried, follow, move, about } = window.HadesLiveLimbs;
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

  /** Leans the trunk from the hips up until the shoulders are `ahead` and `aside` (to his left) of where they were: every bone by its height, so that
   * cloak, hair and mail go with what they hang on. */
  function bend(model, m, ahead, aside) {
    const far = Math.hypot(ahead, aside);
    if (far <= 1e-4) return;
    const hips = carried(m, 1, [0, 0, HIPS]), axis = [-aside / far, ahead / far, 0];
    for (let b = 0; b < model.bones; b++) {
      const share = ARMS.includes(b) ? 1 : Math.min(1, Math.max(0, (carried(m, b, model.spheres[b])[2] - HIPS) / (SHOULDERS - HIPS)));
      if (share && !(b > 14 && b < 18) && !(b > 21 && b < 25)) move(m, b, about(axis, far / (SHOULDERS - HIPS) * share), hips, [0, 0, 0]);
    }
  }
  /** The back answers a blow that drove what he holds `give` back `age` seconds ago. */
  const lean = (model, m, give, age) => bend(model, m, -BACK * (SHOULDERS - HIPS) * give * swing(age - LATER, SLOWER), 0);

  /** Changes a pose by what the shield has to take. `give` is how far it is driven back `age` seconds ago, by a blow `u` across and `v` up
   * from its middle; `low` and `high`, 0 to 1, how far the guard is down, or up over the head. */
  function bear(model, m, { board, age = 9, give = 0, u = 0, v = 0, low = 0, high = 0 }) {
    const still = [0, 0, 0];
    lean(model, m, give, age);
    const sprung = swing(give < 0 ? age - AFTER : age, SPRING), push = give * sprung, arm = [UPPER, LOWER, HAND].map(model.limbs.spotOf), grip = carried(m, HAND, arm[2]);
    // The face looks at the blow; what is hit off the middle goes back on that side.
    const [x, y, z] = board.way, flat = Math.hypot(x, y), at = HELD * PART, turned = way => [0, 4, 8].map(r => m[at + r] * way[0] + m[at + r + 1] * way[1] + m[at + r + 2] * way[2]);
    const across = [-y / flat, x / flat, 0], up = cross(board.way, across), side = turned(plus(across.map(n => n * u), up, v)), face = turned([x, y, z]);
    const axis = cross(face, side), far = Math.hypot(...axis), tilt = far > .02 ? Math.min(TWIST, Math.abs(give) * far * 6) * Math.sign(give) * sprung : 0;
    const twist = far > .02 ? about(axis.map(n => n / far), tilt) : about([0, 0, 1], 0), hang = about([0, 0, 1], ASIDE * low), roof = about([0, 1, 0], ROOF * high);
    const on = plus(plus([-push, 0, 0], LOW, low), HIGH, high), short = follow(m, [UPPER, LOWER], arm, plus(grip, on));
    for (const bone of [HAND, HELD]) {
      move(m, bone, twist, grip, still);
      move(m, bone, roof, grip, still);
      move(m, bone, hang, grip, plus(on, short));
    }
    return m;
  }

  /** Takes what he holds on his left straight `up`, or down below 0, and the hand with it as far as the arm goes. */
  function lift(model, m, up) {
    const arm = [UPPER, LOWER, HAND].map(model.limbs.spotOf), on = [0, 0, up], short = follow(m, [UPPER, LOWER], arm, plus(carried(m, HAND, arm[2]), on));
    for (let row = 0; row < 3; row++) m[HAND * PART + row * 4 + 3] += on[row] + short[row];
    m[HELD * PART + 11] += up;
    return m;
  }

  window.HadesLiveWeight = { bear, bend, lean, lift, swing };
})();
