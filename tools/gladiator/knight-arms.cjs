// Where Corvin's arms go so that they stay outside of him. His poses (knight.cjs) say where hilt and hands are and know nothing of the plate he
// wears, which is wider than a man: reaching across it the left forearm went through his chest and the hand on the grip was gone. Here every pose
// is looked at once more: elbows swing to the outside, and what is still in the way goes out in front of him, by as little as will do.
// It comes after everything that is told of a blow (when it lands, how fast), so none of that changes.
const { UPPER, FORE, add, sub, unit, size } = require('./blows.cjs');

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = v => Math.min(1, Math.max(0, v)), smooth = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };

// His outline in plate, measured on the model: by height over the belt, how far it reaches ahead, back and to either side of the middle.
const OUTLINE = [[-.42, .40, .34, .38], [-.05, .38, .25, .38], [.06, .36, .23, .37], [.20, .29, .19, .35], [.34, .33, .22, .41], [.46, .38, .23, .42], [.58, .41, .22, .42], [.70, .37, .22, .41], [.82, .27, .20, .30], [.92, .22, .20, .22]];
// The corners of it are a little fuller than an ellipse's, and hair and beard fill this much round the middle of his head.
const FULL = 2.3, HEAD = .27;
// How thick an arm is in its plate from above the elbow to the fist, by how far along it. The first half of the upper arm belongs to the shoulder.
const ALONG = [['upper', .72, .10], ['fore', 0, .115], ['fore', .22, .115], ['fore', .45, .115], ['fore', .70, .12], ['fore', 1, .10]];
// What it costs to move a hand by one unit ahead, aside and up, and to swing an elbow by one radian.
const COST = { hand: [.16, .30, .30], swing: .035, together: 12, reach: 6 };
// Whoever lies on the sand has his arms on it: they only move along it.
const LIES = 20;
const LONGEST = (UPPER + FORE) * .985;

function outline(high) {
  const i = Math.min(OUTLINE.length - 2, Math.max(0, OUTLINE.findLastIndex(([h]) => h <= high))), [a, b] = [OUTLINE[i], OUTLINE[i + 1]];
  return mix(a, b, clamp((high - a[0]) / (b[0] - a[0]))).slice(1);
}

/** His trunk in a pose: how far a spot is outside of it (less than nothing: inside). */
function trunk({ waist, neck, head, shoulderL, shoulderR, hipL, hipR }) {
  const up = unit(sub(neck, waist)), square = way => unit(add(way, up, -dot(way, up))), chest = square(sub(shoulderR, shoulderL)), hips = square(sub(hipR, hipL));
  const across = high => unit(mix(hips, chest, smooth(-.05, .45, high)));
  return {
    up, across: chest, ahead: cross(chest, up),
    outside(spot) {
      const from = sub(spot, waist), high = dot(from, up), aside = across(high), x = dot(from, cross(aside, up)), y = dot(from, aside), [front, back, wide] = outline(high);
      const far = Math.hypot(x, y), full = ((Math.abs(x) / (x > 0 ? front : back)) ** FULL + (Math.abs(y) / wide) ** FULL) ** (1 / FULL), edge = far ? far / full : Math.min(front, back, wide), ends = Math.max(high - .96, -.42 - high, 0);
      // Over his shoulders and under the skirt there is nothing of it.
      return ends ? Math.max(far - edge, ends) : far - edge;
    },
    beside: spot => size(sub(spot, head)) - HEAD
  };
}

// An arm from shoulder to hand with its elbow `swung` round the line between them, counted from where `out` pulls it.
function bend(shoulder, hand, out, swung) {
  const span = sub(hand, shoulder), far = Math.min(size(span), LONGEST), dir = unit(span), t = (UPPER ** 2 - FORE ** 2 + far ** 2) / (2 * far), side = unit(add(out, dir, -dot(out, dir))), other = cross(dir, side);
  return add(add(add(shoulder, dir, t), side, Math.cos(swung) * Math.sqrt(Math.max(0, UPPER ** 2 - t ** 2))), other, Math.sin(swung) * Math.sqrt(Math.max(0, UPPER ** 2 - t ** 2)));
}

// Least squares over a few numbers, by small safe steps from nothing: poses that are alike end up alike.
function settle(count, errors, rounds = 24) {
  let at = Array(count).fill(0), now = errors(at), sum = dot2(now), safe = .02;
  for (let round = 0; round < rounds; round++) {
    const slopes = at.map((_, k) => { const next = at.slice(); next[k] += 1e-4; return errors(next).map((v, i) => (v - now[i]) / 1e-4); });
    const rows = slopes.map((one, k) => [...slopes.map((other, n) => one.reduce((s, v, i) => s + v * other[i], 0) + (k === n ? safe : 0)), -one.reduce((s, v, i) => s + v * now[i], 0)]);
    const step = solve(rows), long = Math.max(...step.map(Math.abs)), next = at.map((v, k) => v + step[k] * Math.min(1, .25 / Math.max(long, 1e-9))), then = errors(next), less = dot2(then);
    if (less < sum) { [at, now, sum, safe] = [next, then, less, Math.max(1e-4, safe / 3)]; if (long < 1e-5) break; } else safe *= 5;
  }
  return at;
}
const dot2 = list => list.reduce((s, v) => s + v * v, 0);
function solve(rows) {
  const n = rows.length;
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) { const f = rows[k][i] / rows[i][i]; for (let c = i; c <= n; c++) rows[k][c] -= f * rows[i][c]; }
  const out = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) out[i] = (rows[i][n] - rows[i].reduce((s, v, c) => c > i && c < n ? s + v * out[c] : s, 0)) / rows[i][i];
  return out;
}

/** The joints of a pose with both arms outside of him. A hilt in both hands goes as one. `limp` is how far he has come to rest on the sand, 0 to 1. */
function clear(j, limp = 0) {
  const body = trunk(j), { up, across, ahead } = body, blade = unit(j.aim), way = sub(j.handL, j.handR), beside = size(add(way, blade, -dot(way, blade)));
  const tied = 1 - smooth(.03, .30, beside), aside = dot(sub(j.handL, mix(j.shoulderL, j.shoulderR, .5)), across);
  // The left elbow of an arm that reaches across him is ahead of his chest and off to the side. An arm on its own side keeps the one it has.
  const over = add(add(add([0, 0, 0], ahead, .80), across, -.55), up, -.40), own = (elbow, shoulder, hand) => { const dir = unit(sub(hand, shoulder)), off = sub(elbow, shoulder); return unit(add(off, dir, -dot(off, dir))); };
  const outs = { L: unit(mix(own(j.elbowL, j.shoulderL, j.handL), over, Math.max(tied, smooth(-.45, -.10, aside)) * (1 - limp))), R: own(j.elbowR, j.shoulderR, j.handR) };
  const shifted = (spot, [x, y, z]) => add(add(add(spot, ahead, x), across, y), up, z);
  const put = at => {
    const handR = shifted(j.handR, at.slice(0, 3)), handL = shifted(j.handL, at.slice(3, 6));
    return { handR, handL, elbowR: bend(j.shoulderR, handR, outs.R, at[6]), elbowL: bend(j.shoulderL, handL, outs.L, at[7]) };
  };
  const at = settle(8, at => {
    const now = put(at), out = [];
    for (const tag of 'RL') {
      const [shoulder, elbow, hand] = [j[`shoulder${tag}`], now[`elbow${tag}`], now[`hand${tag}`]];
      for (const [part, t, thick] of ALONG) {
        const spot = part === 'upper' ? mix(shoulder, elbow, t) : mix(elbow, hand, t);
        out.push(Math.max(0, thick - body.outside(spot)), Math.max(0, thick - body.beside(spot)));
      }
      out.push(COST.reach * Math.max(0, size(sub(hand, shoulder)) - LONGEST));
    }
    for (let k = 0; k < 6; k++) out.push(at[k] * (COST.hand[k % 3] + (k % 3 ? 0 : LIES * limp)));
    for (let k = 0; k < 3; k++) out.push((at[k] - at[k + 3]) * COST.together * tied);
    return [...out, ...at.slice(6).map(swung => swung * (COST.swing + LIES * limp))];
  });
  if (tied === 1) for (let k = 0; k < 3; k++) at[k] = at[k + 3] = (at[k] + at[k + 3]) / 2;
  return { ...j, ...put(at) };
}

/** How deep the arms of a pose are in him where they are deepest. */
function deepest(j) {
  const body = trunk(j);
  return Math.max(...['R', 'L'].flatMap(tag => ALONG.map(([part, t]) => -body.outside(part === 'upper' ? mix(j[`shoulder${tag}`], j[`elbow${tag}`], t) : mix(j[`elbow${tag}`], j[`hand${tag}`], t)))));
}

// How long a sword that is let go of takes to be where it would have fallen from the old place of his hand.
const FALLS = .15;
/** A clip with his arms outside of him in every pose. */
function cleared(clip) {
  let held;
  return { ...clip, poses: clip.poses.map((pose, i) => {
    const joints = clear(pose.joints, pose.tumble?.limp), { placed } = pose;
    if (!placed) { held = { on: sub(joints.handR, pose.joints.handR), at: clip.times?.[i] }; return { ...pose, joints }; }
    return { ...pose, joints, placed: { ...placed, at: add(placed.at, held.on, 1 - smooth(0, FALLS, clip.times[i] - held.at)) } };
  }) };
}

module.exports = { cleared, clear, deepest, trunk };
