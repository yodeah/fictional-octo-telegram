// How a fighter who has fallen lies on the sand. A pose is made as if he stood; figure.py then tips the whole of him by `turn`
// about a line across him at `pivot`, and lays him on the ground. These say beforehand where that puts a joint.
const UPPER = .51, FORE = .48, THIGH = .70, SHIN = .70, ANKLE = .11;
// How high the middle of a trunk lies over the sand, and a heel, a knee and a hand.
const BED = .21, HEEL = .10, HAND = .08;
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), unit = a => { const far = Math.hypot(...a); return a.map(v => v / far); };
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Into the world and back out of it, for one moment of a fall.
function tipped(j, turn, pivot = 0) {
  const c = Math.cos(turn), s = Math.sin(turn);
  const roll = ([x, y, z]) => [(x - pivot) * c - z * s + pivot, y, (x - pivot) * s + z * c];
  const low = Math.min(...['hipL', 'hipR', 'chest', 'shoulderL', 'shoulderR'].map(name => roll(j[name])[2]));
  const lift = Math.max(0, BED - low) * Math.min(1, Math.abs(turn) / .5);
  return {
    to: p => { const [x, y, z] = roll(p); return [x, y, z + lift]; },
    from: ([x, y, z]) => { const [u, w] = [x - pivot, z - lift]; return [u * c + w * s + pivot, y, w * c - u * s]; }
  };
}

// Two bones from a toward b, the joint between them on the hint's side.
function bent(a, b, upper, lower, hint) {
  const span = sub(b, a), far = Math.min(Math.hypot(...span), (upper + lower) * .985), dir = unit(span);
  const t = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far), out = unit(hint.map((v, i) => v - dir[i] * dot(hint, dir)));
  const h = Math.sqrt(Math.max(0, upper ** 2 - t ** 2));
  return [a.map((v, i) => v + dir[i] * t + out[i] * h), a.map((v, i) => v + dir[i] * far)];
}

/** The same joints with every limb come down on the sand, as far as he has: legs out along it, one straight and one bent
 * outward, hands beside him. Also how limp he is, for his feet and his shield. */
function laid(j, turn, pivot) {
  const limp = ease(.85, 1.45, Math.abs(turn));
  if (!limp) return { joints: j, limp: 0 };
  const { to, from } = tipped(j, turn, pivot), back = turn > 0 ? 1 : -1, out = { ...j };
  for (const [tag, side, long, wide] of [['L', -1, 1.02, .34], ['R', 1, 1.30, .14]]) {
    const hip = to(j['hip' + tag]), ankle = to(j['foot' + tag].map((v, i) => i === 2 ? v + ANKLE : v)), knee = to(j['knee' + tag]);
    const rests = [hip[0] + back * long, hip[1] + side * wide, HEEL];
    const [k, a] = bent(hip, mix(ankle, rests, limp), THIGH, SHIN, mix(sub(knee, mix(hip, ankle, .5)), [0, side, .22], limp));
    out['knee' + tag] = from(k);
    out['foot' + tag] = from(a).map((v, i) => i === 2 ? v - ANKLE : v);
    const shoulder = to(j['shoulder' + tag]), hand = to(j['hand' + tag]), elbow = to(j['elbow' + tag]);
    const [e, h] = bent(shoulder, mix(hand, [hand[0], hand[1], HAND], limp), UPPER, FORE, mix(sub(elbow, mix(shoulder, hand, .5)), [back * .6, side * .6, -.1], limp));
    // An elbow does not go through the sand either.
    out['elbow' + tag] = from([e[0], e[1], Math.max(e[2], HAND)]);
    out['hand' + tag] = from(h);
  }
  return { joints: out, limp: Math.round(limp * 1000) / 1000 };
}

module.exports = { tipped, laid };
