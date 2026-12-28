// How a 3D fighter's arms, legs and weapons get from one pose to another: they turn about their joints and keep their size. Mixed number
// by number, as cloth and trunk are, a bone gets thinner the farther it turns, and half way round there is nothing left of it.
(function () {
  const PART = 12;
  // What is kept of a bone in a pose: its turn (4 numbers), what stretches it (9), where its joint is (3), and how far that is from the
  // place the bone before it has for it (3).
  const FORM = 19, STRETCH = 4, SPOT = 13, GAP = 16;

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  const less = (a, b) => plus(a, b, -1);

  /** Where a bone has carried a point of the model. */
  function carried(matrices, bone, [x, y, z]) {
    return [0, 4, 8].map(row => { const i = bone * PART + row; return matrices[i] * x + matrices[i + 1] * y + matrices[i + 2] * z + matrices[i + 3]; });
  }

  /** A turn about an axis as three rows of three. */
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

  /** Bends a limb of two bones so that its end comes to `goal`: the joint between them stays on the side it is on. Out of reach the end comes
   * no farther. `spots` are its three joints in the model. Answers with how far short of it the end is. */
  function follow(m, [first, second], spots, goal) {
    const S = carried(m, first, spots[0]), E = carried(m, first, spots[1]), W = carried(m, second, spots[2]), upper = Math.hypot(...less(E, S)), lower = Math.hypot(...less(W, E));
    const span = less(goal, S), long = Math.hypot(...span), far = Math.min(long, (upper + lower) * .995), way = span.map(v => v / long), hint = less(E, S);
    const along = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far), side = plus(hint, way, -dot(hint, way)), wide = Math.max(1e-6, Math.hypot(...side));
    const bent = plus(plus(S, way, along), side, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) / wide), end = plus(S, way, far);
    move(m, first, toward(less(E, S), less(bent, S)), S, [0, 0, 0]);
    move(m, second, toward(less(W, E), less(end, bent)), E, less(bent, E));
    return less(end, goal);
  }

  // The turn in a matrix without what stretches it: the mean of it and of its inverse the other way round, again and again.
  function turnOf(m, at) {
    // What is not to be seen is shrunk to nearly nothing.
    const size = Math.hypot(m[at], m[at + 1], m[at + 2]);
    let u = [0, 1, 2].map(r => [m[at + r * 4] / size, m[at + r * 4 + 1] / size, m[at + r * 4 + 2] / size]);
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = u, others = [cross(b, c), cross(c, a), cross(a, b)], whole = dot(a, others[0]);
      u = u.map((row, r) => row.map((v, k) => (v + others[r][k] / whole) / 2));
    }
    return u;
  }
  function quaternion([[a, b, c], [d, e, f], [g, h, i]]) {
    const w = 1 + a + e + i, x = 1 + a - e - i, y = 1 - a + e - i, z = 1 - a - e + i, most = Math.max(w, x, y, z);
    const q = most === w ? [w, h - f, c - g, d - b] : most === x ? [h - f, x, b + d, c + g] : most === y ? [c - g, b + d, y, f + h] : [d - b, c + g, f + h, z], long = Math.hypot(...q);
    return q.map(v => v / long);
  }

  /** The limbs of one model. `joints` is what live.py says of them, those nearer the trunk first: the bone, the one it hangs on or -1, its joint in
   * the model, and whether it stands by itself, as a foot does: then the leg reaches for it. */
  function limbs(joints) {
    const place = new Map(joints.map(([bone], i) => [bone, i])), spots = joints.map(([, , ...rest]) => rest.slice(0, 3));
    const all = joints.map((_, i) => i), before = i => { const up = place.get(joints[i][1]); return up === undefined ? [i] : [...before(up), i]; };
    // A bone and all it takes to know where it is; of a leg always the whole.
    const lines = new Map(joints.map(([bone], i) => { const foot = joints.findIndex(([, up, , , , stands]) => stands && (up === bone || joints[place.get(up)][1] === bone)); return [bone, before(foot < 0 ? i : foot)]; }));

    /** What `join` needs of a pose. */
    function form(matrices, out = new Float32Array(joints.length * FORM)) {
      for (const [i, [bone, up]] of joints.entries()) {
        const at = bone * PART, to = i * FORM, u = turnOf(matrices, at), spot = carried(matrices, bone, spots[i]);
        out.set(quaternion(u), to);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[to + STRETCH + r * 3 + c] = u[0][r] * matrices[at + c] + u[1][r] * matrices[at + 4 + c] + u[2][r] * matrices[at + 8 + c];
        out.set(spot, to + SPOT);
        out.set(up < 0 ? [0, 0, 0] : less(spot, carried(matrices, up, spots[i])), to + GAP);
      }
      return out;
    }

    /** Writes into `out` how the limbs are at `t` between two poses, 0 to 1. Of `bone`, if one is named, only what it takes. */
    function join(out, a, b, t, bone) {
      for (const i of bone === undefined ? all : lines.get(bone)) {
        const [own, up, , , , stands] = joints[i], at = own * PART, from = i * FORM, mix = k => a[from + k] + (b[from + k] - a[from + k]) * t;
        const [w, x, y, z] = between(a, b, from, t);
        const u = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
        for (let c = 0; c < 3; c++) {
          const s = [mix(STRETCH + c), mix(STRETCH + 3 + c), mix(STRETCH + 6 + c)];
          for (let r = 0; r < 3; r++) out[at + r * 4 + c] = dot(u[r], s);
        }
        const gap = [mix(GAP), mix(GAP + 1), mix(GAP + 2)];
        let spot = [mix(SPOT), mix(SPOT + 1), mix(SPOT + 2)];
        if (stands) follow(out, [joints[place.get(up)][1], up], [spots[place.get(joints[place.get(up)][1])], spots[place.get(up)], spots[i]], less(spot, gap));
        else if (up >= 0) spot = plus(carried(out, up, spots[i]), gap);
        for (let r = 0; r < 3; r++) out[at + r * 4 + 3] = spot[r] - (out[at + r * 4] * spots[i][0] + out[at + r * 4 + 1] * spots[i][1] + out[at + r * 4 + 2] * spots[i][2]);
      }
      return out;
    }

    return { form, join, has: bone => place.has(bone), spotOf: bone => spots[place.get(bone)] };
  }

  // The way from one turn to another, the short way round and always as fast.
  function between(a, b, at, t) {
    let same = 0;
    for (let k = 0; k < 4; k++) same += a[at + k] * b[at + k];
    const angle = Math.acos(Math.min(1, Math.abs(same))), sin = Math.sin(angle);
    const [one, other] = sin < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * angle) / sin, Math.sin(t * angle) / sin], sign = same < 0 ? -other : other;
    return [0, 1, 2, 3].map(k => a[at + k] * one + b[at + k] * sign);
  }

  window.HadesLiveLimbs = { limbs, carried, follow, move, about };
})();
