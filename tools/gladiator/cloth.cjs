// Cloaks, braids, skirts and sashes that move by themselves, as the flail's chain does (chain.cjs): a few points hang from the
// keyed body and are carried through the whole clip, late to start and late to stop. Python shapes the cloth round them.
const { STEP, GRAVITY, cloth: kilos } = require('./weights.cjs');
const { tipped } = require('./lying.cjs');

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const size = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const far = size(a) || 1; return [a[0] / far, a[1] / far, a[2] / far]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => add(a, sub(b, a), t);
const FINE = 1, ROUNDS = 7;

// The trunk's own axes in the rig's world: ahead, toward the weapon side, up; and the same for the hips.
function framed(j) {
  const side = unit(sub(j.shoulderR, j.shoulderL)), up = unit(sub(j.neck, j.waist)), flat = unit(sub(j.hipR, j.hipL));
  return { ahead: unit(cross(side, up)), side, up, middle: mix(j.shoulderL, j.shoulderR, .5), hips: mix(j.hipL, j.hipR, .5), flat, front: unit(cross(flat, [0, 0, 1])) };
}

// What cloth may not pass: capsules round trunk, arms and legs, in the dressed fighter's own thickness.
function solids(j) {
  const { side, middle, hips } = framed(j), beside = (spot, by) => add(spot, side, by);
  return [
    ...[-.13, .13].map(by => ({ a: beside(hips, by), b: beside(middle, by * 1.3), r: .25 })), { upper: true, a: j.neck, b: j.head, r: .15 },
    ...['L', 'R'].flatMap(tag => [{ upper: true, a: j['shoulder' + tag], b: j['elbow' + tag], r: .13 }, { a: j['hip' + tag], b: j['knee' + tag], r: .17 }, { a: j['knee' + tag], b: j['foot' + tag], r: .13 }])
  ];
}

// The things that can hang, each a net of `rows` (the first is held) by `columns`. `root(frame, joints, u)` says where a column
// begins, u from -1 to 1 across; `wide(row)` how far neighbors may be apart; `air` how much of it the air holds and `heavy` how fast it falls; `ahead`
// keeps it on the front of the trunk, past the arm, `behind` on her back, `tops` no higher than that over its root, and `free` lets it pass the body (Python presses it off the legs instead).
const things = {
  cloak: {
    columns: 9, rows: 10, gap: .134, air: 5, heavy: 1.6, wide: row => .105 * (1 + .115 * row), least: .94, behind: true, start: [-.30, .55, -1],
    root: ({ middle, side, up, ahead }, j, u) => add(add(add(middle, side, u * .37), ahead, -.17 - .08 * (1 - u * u)), up, .10 - .05 * u * u)
  },
  braid: { columns: 1, rows: 8, gap: .080, air: 1.4, heavy: 1.7, ahead: true, tops: .02, start: [.75, .1, -1], root: ({ ahead, side }, j) => add(add(add(j.head, ahead, .02), side, .17), [0, 0, -.17]) },
  skirt: {
    columns: 14, rows: 4, gap: .16, air: .9, ring: true, free: true, start: [0, 0, -1],
    root: ({ hips, flat, front }, j, u) => add(add(hips, front, Math.cos(u * Math.PI) * .26), flat, -Math.sin(u * Math.PI) * .28)
  }
};

/** Hangs `names` (of `things`, or things of your own) behind a clip. `track` has a step's joints `j`, and `turn` and `pivot`
 * where he falls. `wind(time, row, u)` is how the air moves past him. Returns for each step { name: rows of points }. */
function hang(track, names, { wind = () => [0, 0, 0], settle = .8 } = {}) {
  const dt = STEP / FINE;
  const placed = track.map(({ j, turn = 0, pivot = 0 }) => {
    const { to, from } = tipped(j, turn, pivot), world = turn ? Object.fromEntries(Object.entries(j).map(([name, spot]) => [name, Array.isArray(spot) ? to(spot) : spot])) : j;
    const { middle, ahead, up } = framed(j), spot = to(middle), aimed = way => sub(to(add(middle, way)), spot);
    // How far ahead of the shoulders, and above them, a cloak may get.
    const bounds = [{ spot, way: aimed(ahead), most: -.06 }, { spot, way: aimed(up), most: 0 }];
    return { j, from: turn ? from : p => p, to: turn ? to : p => p, solids: solids(world), ahead: aimed(ahead), bounds };
  });
  const out = track.map(() => ({}));
  for (const [name, thing] of Object.entries(names).map(([key, value]) => Array.isArray(names) ? [value, things[value]] : [key, value])) {
    const { columns, rows, gap, root, wide, ring, start } = thing, us = Array.from({ length: columns }, (_, c) => columns === 1 ? 0 : ring ? c / columns * 2 - 1 : c / (columns - 1) * 2 - 1);
    const drag = thing.air / (thing.kilos ?? kilos[name] ?? 1), roots = placed.map(({ j, to }) => us.map(u => to(root(framed(j), j, u))));
    // All points in one row of numbers, three to a point: a clip takes millions of these steps.
    const at = (r, c) => (r * columns + c) * 3, now = new Float64Array(rows * columns * 3), was = new Float64Array(now.length);
    const spotOf = i => [now[i], now[i + 1], now[i + 2]];
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) now.set(add(roots[0][c], unit([start[0], start[1] * (wide ? us[c] : 1), start[2]]), gap * r), at(r, c));
    was.set(now);
    // Draws two points together, or apart, by a share of what is between them: `toA` of it for the first, `toB` for the second.
    const pull = (a, b, share, toA, toB) => {
      for (let k = 0; k < 3; k++) { const by = (now[b + k] - now[a + k]) * share; now[a + k] += by * toA; now[b + k] -= by * toB; }
    };
    const apartOf = (a, b) => Math.hypot(now[b] - now[a], now[b + 1] - now[a + 1], now[b + 2] - now[a + 2]) || 1;
    const fall = GRAVITY * (thing.heavy ?? 1) * dt * dt, skin = thing.skin ?? .04;
    // Puts a point elsewhere without giving it speed; rubbing takes some.
    const press = (i, x, y, z) => {
      const to = [x, y, z];
      for (let k = 0; k < 3; k++) { const before = was[i + k] + to[k] - now[i + k]; was[i + k] = before + (to[k] - before) * .06; now[i + k] = to[k]; }
    };
    const step = (i, share, calm, time) => {
      const from = roots[Math.max(0, i - 1)], { solids: hard, ahead, bounds } = placed[i], hold = Math.exp(-(drag + calm) * dt);
      us.forEach((_, c) => now.set(mix(from[c], roots[i][c], share), at(0, c)));
      for (let r = 1; r < rows; r++) for (let c = 0; c < columns; c++) {
        const p = at(r, c), blown = wind(time, r / (rows - 1), us[c]);
        for (let k = 0; k < 3; k++) {
          const v = now[p + k], speed = (v - was[p + k]) / dt;
          was[p + k] = v;
          now[p + k] = v + (blown[k] + (speed - blown[k]) * hold) * dt - (k === 2 ? fall : 0);
        }
      }
      for (let round = 0; round < ROUNDS; round++) {
        for (let r = 1; r < rows; r++) for (let c = 0; c < columns; c++) {
          const above = at(r - 1, c), p = at(r, c), far = apartOf(above, p), held = r === 1 ? 0 : .5;
          pull(above, p, (far - gap) / far, held, 1 - held);
          if (wide && c) {
            // Neighbors fold together easily, but the weave does not stretch.
            const apart = apartOf(p - 3, p), most = wide(r), least = most * (thing.least ?? .72);
            pull(p - 3, p, apart > most ? (apart - most) / apart : apart < least ? (apart - least) / apart * .8 : 0, .5, .5);
          }
          if (wide && c > 1) {
            // Nor does it fold like paper.
            const apart = apartOf(p - 6, p), least = wide(r) * 1.80;
            if (apart < least) pull(p - 6, p, (apart - least) / apart * .6, .5, .5);
          }
        }
        for (let r = 1; r < rows; r++) for (let c = 0; c < columns; c++) {
          const p = at(r, c);
          if (!thing.free && round % 3 === 0) for (const { a, b, r: thick, upper } of hard) {
            if (upper && thing.ahead) continue;
            const x = now[p] - a[0], y = now[p + 1] - a[1], z = now[p + 2] - a[2], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
            const t = Math.min(1, Math.max(0, (x * u + y * v + z * w) / (u * u + v * v + w * w || 1))), dx = x - u * t, dy = y - v * t, dz = z - w * t;
            const far = Math.hypot(dx, dy, dz), wall = thick + skin;
            if (far >= wall) continue;
            const [ox, oy, oz] = unit(thing.ahead ? add([dx, dy, dz], ahead, .12 * wall) : [dx, dy, dz]);
            press(p, a[0] + u * t + ox * wall, a[1] + v * t + oy * wall, a[2] + w * t + oz * wall);
          }
          // Thrown forward by a sudden stop it is caught by her shoulders, and never flies over the head or round to the front.
          if (thing.behind && round % 3 === 0) for (const { spot, way, most } of bounds) {
            const over = (now[p] - spot[0]) * way[0] + (now[p + 1] - spot[1]) * way[1] + (now[p + 2] - spot[2]) * way[2] - most;
            if (over > 0) press(p, now[p] - way[0] * over, now[p + 1] - way[1] * over, now[p + 2] - way[2] * over);
          }
          // Hair may be flung out level, but not stand on end.
          if (now[p + 2] > now[2] + thing.tops) press(p, now[p], now[p + 1], now[2] + thing.tops);
          if (now[p + 2] < .03) { now[p + 2] = .03; for (let k = 0; k < 3; k++) was[p + k] = now[p + k] + (was[p + k] - now[p + k]) * .3; }
        }
      }
    };
    for (let i = 0; i < settle / STEP; i++) for (let n = 0; n < FINE; n++) step(0, 1, 5, 0);
    track.forEach((_, i) => {
      for (let n = 1; n <= FINE; n++) step(i, n / FINE, 0, i * STEP);
      const { from } = placed[i];
      // A skirt is told as how far each point is from where it would hang if nothing moved.
      out[i][name] = Array.from({ length: rows }, (_, r) => us.map((_, c) => {
        const spot = from(spotOf(at(r, c))), rest = thing.free ? add(from(roots[i][c]), [0, 0, -gap * r]) : [0, 0, 0];
        return sub(spot, rest).map(v => Math.round(v * 1000) / 1000 + 0);
      }));
    });
  }
  return out;
}

/** The air past someone who runs at `speed`, or a breath of wind. It pulses `beats` times in `seconds`, so a loop closes. */
const breeze = (speed, seconds, beats = 2, aside = .12) => (time, row, u) => {
  const pulse = Math.sin((time / seconds * beats - row * .55 + u * .22) * 2 * Math.PI);
  return [-speed * (1 + .28 * pulse), speed * aside * Math.sin((time / seconds * beats - row * .4) * 2 * Math.PI + 1), speed * .10 * pulse];
};

module.exports = { hang, breeze, things, framed };
