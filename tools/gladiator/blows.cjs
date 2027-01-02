// Blows animated by hand for the gladiator, moment by moment instead of three keys for the whole body.
// Every part keeps its own time: the hips go first, the ribs follow, then the arm, and what he carries comes
// last and is last to stop. World units around the feet: x ahead, y to the weapon side, z up; angles in radians.

const { bear, impact, held, worn, STEP } = require('./weights.cjs');
const { falling } = require('./chain.cjs');
const { laid } = require('./lying.cjs');

const UPPER = .51, FORE = .48, THIGH = .70, SHIN = .70, ANKLE = .11;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = a => Math.hypot(...a);
const unit = a => a.map(v => v / size(a));
const way = (turn, lift) => [Math.cos(turn) * Math.cos(lift), Math.sin(turn) * Math.cos(lift), Math.sin(lift)];

// A smooth curve through [time, value] keys that never overshoots them, so a held pose really holds.
function curve(keys) {
  const n = keys.length - 1;
  const rise = keys.slice(1).map(([t, v], i) => (v - keys[i][1]) / (t - keys[i][0]));
  const slope = keys.map((_, i) => i && i < n && rise[i - 1] * rise[i] > 0 ? 2 / (1 / rise[i - 1] + 1 / rise[i]) : 0);
  return time => {
    const at = Math.min(keys[n][0], Math.max(0, time));
    const i = Math.min(n - 1, keys.findLastIndex(([t]) => t <= at)), span = keys[i + 1][0] - keys[i][0], u = (at - keys[i][0]) / span;
    return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * u * u * (3 - 2 * u) + span * u * (1 - u) * (slope[i] * (1 - u) - slope[i + 1] * u);
  };
}

// Two bones from a to b with the joint between them pushed toward the hint. Out of reach, b comes closer.
function limb(a, b, upper, lower, hint) {
  const span = sub(b, a), far = Math.min(size(span), (upper + lower) * .985), dir = unit(span);
  const t = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far), out = unit(add(hint, dir, -dot(hint, dir)));
  return [add(add(a, dir, t), out, Math.sqrt(Math.max(0, upper ** 2 - t ** 2))), add(a, dir, far)];
}

// Where an elbow is while the arm points `along`: `out`. Turned any other way, the arm takes its elbow with it, and `pull` draws it down a
// little. So it doesn't jump to the other side as the hand goes past some spot in the room. Fitted to every clip there is.
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const elbows = { R: { along: unit([.94, .32, -.09]), out: [-.29, .65, -.71], pull: [-.01, .39, -.92] }, L: { along: unit([.34, -.31, -.89]), out: [-.93, -.24, -.27], pull: [.51, -.15, -.32] } };
function elbowOf({ along, out, pull }, a, b) {
  const dir = unit(sub(b, a)), axis = cross(along, dir), once = cross(axis, out);
  return add(add(add(out, pull), once), cross(axis, once), 1 / (1 + Math.max(-.999, dot(along, dir))));
}

// What each channel is in the guard, where every blow starts and ends.
const guard = {
  x: 0, z: 1.15, hips: 0, chest: .28, lean: .05, bank: 0, nod: 0,
  handTurn: -.19, handLift: -.38, reach: .97, bladeTurn: .43, bladeLift: 1.14, edge: 0,
  shieldX: .76, shieldY: -.59, shieldZ: 1.37, shieldTurn: 0, shieldTilt: 0,
  leadX: .50, leadZ: 0, rearX: -.54, rearZ: 0
};

// With the maul: low and wide, the head resting ahead of him, both hands on the haft. `heft` is the haft's angle in
// its own upright circle and only ever goes one way round, `slide` how far up the haft the left hand is.
const hammerGuard = {
  x: -.06, z: 1.02, hips: .18, chest: .42, lean: .22, bank: 0, nod: 0,
  handX: .42, handY: .30, handZ: 1.16, plane: -.12, heft: -.30, slide: .52,
  leadX: .52, leadZ: 0, rearX: -.58, rearZ: 0
};

// The keys between: [seconds, value]. Contact is where the game lands the hit.
const blows = {
  slash: {
    strikes: 'gladius', contact: .29, seconds: .71, shape: 'arc',
    // Dense through the strike, where the eye needs it.
    times: [0, .03, .06, .09, .125, .165, .205, .225, .24, .255, .27, .29, .305, .32, .335, .355, .38, .41, .45, .49, .53, .57, .61, .65, .68],
    keys: {
      x: [[.12, -.24], [.19, -.20], [.29, .40], [.36, .54], [.46, .52]],
      z: [[.12, 1.06], [.20, 1.13], [.31, .84], [.36, .80], [.48, .88], [.62, 1.10]],
      hips: [[.13, .55], [.185, .58], [.275, -.42], [.36, -.60], [.47, -.52]],
      chest: [[.16, 1.10], [.215, 1.16], [.30, -.25], [.37, -.95], [.48, -.88]],
      lean: [[.15, -.20], [.21, -.16], [.30, .36], [.38, .58], [.48, .50], [.62, .10]],
      bank: [[.17, -.16], [.22, -.14], [.32, .12], [.40, .16], [.50, .12]],
      nod: [[.17, -.05], [.28, .02], [.36, .10], [.50, .05]],
      handTurn: [[.17, 2.05], [.225, 2.25], [.29, .42], [.335, -.60], [.40, -1.12], [.48, -1.05]],
      handLift: [[.16, .72], [.215, .78], [.29, .02], [.34, -.55], [.40, -.80], [.48, -.78]],
      reach: [[.10, .72], [.17, .74], [.23, .66], [.29, .96], [.34, .97], [.42, .84], [.50, .82]],
      bladeTurn: [[.16, 2.75], [.235, 3.35], [.262, 2.35], [.29, .75], [.325, -.65], [.385, -1.72], [.47, -1.62]],
      bladeLift: [[.10, 1.25], [.17, .80], [.235, .20], [.29, .02], [.335, -.24], [.40, -.42], [.49, -.36]],
      edge: [[.18, 0], [.25, 1], [.42, 1], [.56, 0]],
      shieldX: [[.15, .98], [.22, .94], [.31, .66], [.42, .16], [.50, .18], [.64, .82]],
      shieldY: [[.15, -.44], [.24, -.50], [.33, -.80], [.43, -1.02], [.51, -.98]],
      shieldZ: [[.15, 1.50], [.23, 1.48], [.33, 1.22], [.43, 1.16], [.52, 1.10], [.62, 1.26]],
      shieldTurn: [[.17, -.22], [.25, -.10], [.42, .95], [.51, .90], [.64, -.10]],
      shieldTilt: [[.17, -.10], [.25, 0], [.36, .24], [.46, -.12], [.56, .10]],
      leadX: [[.10, .50], [.19, .62], [.282, 1.06], [.50, 1.06], [.66, .50]],
      leadZ: [[.10, 0], [.18, .24], [.282, 0], [.51, 0], [.58, .12], [.66, 0]],
      rearX: [[.24, -.54], [.38, -.34], [.52, -.34], [.64, -.54]],
      rearZ: [[.20, 0], [.31, .13], [.42, .16], [.54, 0]]
    }
  },
  slam: {
    strikes: 'scutum', contact: .20, seconds: .66, shape: 'bash',
    times: [0, .025, .05, .08, .11, .135, .15, .165, .18, .20, .215, .23, .245, .265, .29, .32, .36, .40, .44, .48, .52, .56, .60, .63],
    keys: {
      x: [[.09, -.26], [.13, -.24], [.20, .48], [.25, .70], [.36, .68], [.44, .60]],
      z: [[.10, .92], [.14, .90], [.20, 1.00], [.26, .84], [.38, .88], [.52, 1.08]],
      hips: [[.09, -.50], [.13, -.50], [.195, .55], [.28, .66], [.40, .55]],
      chest: [[.10, -.62], [.145, -.62], [.205, .72], [.27, 1.02], [.40, .90]],
      lean: [[.11, .22], [.15, .20], [.205, .40], [.225, .30], [.28, .56], [.40, .44], [.54, .08]],
      bank: [[.12, -.16], [.21, -.04], [.28, -.14], [.42, -.08]],
      nod: [[.12, .10], [.20, .02], [.225, .16], [.32, .06]],
      handTurn: [[.11, -.10], [.15, .10], [.24, 1.95], [.33, 2.30], [.43, 2.15]],
      handLift: [[.12, -.55], [.24, -.50], [.33, -.35], [.45, -.60]],
      reach: [[.11, .80], [.20, .74], [.30, .92], [.44, .88]],
      bladeTurn: [[.12, .55], [.17, .80], [.27, 2.05], [.36, 2.70], [.46, 2.45]],
      bladeLift: [[.12, .95], [.20, .55], [.30, .05], [.38, .25], [.48, .10]],
      shieldX: [[.10, .36], [.15, .36], [.20, 1.10], [.215, 1.02], [.26, 1.14], [.36, 1.02], [.50, .72]],
      shieldY: [[.11, -.58], [.15, -.56], [.21, -.24], [.28, -.16], [.40, -.30]],
      shieldZ: [[.10, 1.16], [.15, 1.16], [.205, 1.42], [.26, 1.50], [.40, 1.14], [.52, 1.24]],
      shieldTurn: [[.11, -.30], [.15, -.26], [.20, .34], [.28, .42], [.42, .25]],
      shieldTilt: [[.11, .30], [.15, .32], [.20, -.16], [.225, .12], [.26, -.14], [.40, .20], [.54, -.05]],
      leadX: [[.06, .50], [.13, .62], [.192, 1.12], [.44, 1.12], [.60, .50]],
      leadZ: [[.06, 0], [.12, .20], [.192, 0], [.45, 0], [.52, .11], [.60, 0]],
      rearX: [[.18, -.54], [.30, -.22], [.46, -.22], [.58, -.54]],
      rearZ: [[.14, 0], [.20, .15], [.32, .12], [.44, 0]]
    }
  },
  // Out from behind the shield: the shield opens, the whole side drives the point through and it is torn back.
  stab: {
    strikes: 'gladius', contact: .22, seconds: .62, shape: 'thrust', set: 'moves',
    times: [0, .04, .08, .115, .145, .17, .19, .205, .22, .235, .255, .28, .32, .37, .42, .47, .52, .57],
    keys: {
      x: [[.10, -.16], [.22, .42], [.28, .60], [.40, .56]],
      z: [[.10, 1.02], [.22, .92], [.30, .82], [.42, .86]],
      hips: [[.11, .45], [.21, -.40], [.30, -.55], [.42, -.48]],
      chest: [[.12, .95], [.145, .98], [.225, -.45], [.30, -.85], [.42, -.80]],
      lean: [[.12, .02], [.23, .42], [.31, .62], [.43, .55]],
      handTurn: [[.11, 2.3], [.14, 2.3], [.19, .90], [.225, .12], [.30, 0], [.42, .05]],
      handLift: [[.11, -.75], [.15, -.72], [.225, -.12], [.30, -.10], [.44, -.30]],
      reach: [[.11, .55], [.15, .52], [.23, .95], [.30, .98], [.42, .93]],
      bladeTurn: [[.11, .05], [.23, 0], [.32, -.02], [.50, .10]],
      bladeLift: [[.11, .10], [.22, 0], [.30, -.04], [.34, .05], [.48, .30]],
      shieldX: [[.12, .95], [.24, .45], [.32, .30], [.44, .34]],
      shieldY: [[.12, -.42], [.24, -.78], [.32, -.92], [.44, -.88]],
      shieldZ: [[.12, 1.42], [.24, 1.25], [.32, 1.20], [.44, 1.16]],
      shieldTurn: [[.12, -.20], [.30, .70], [.44, .65]],
      shieldTilt: [[.12, -.08], [.28, .20], [.38, -.08], [.50, .06]],
      leadX: [[.08, .50], [.15, .62], [.212, 1.12], [.42, 1.12], [.56, .50]],
      leadZ: [[.07, 0], [.14, .20], [.212, 0], [.42, 0], [.49, .10], [.56, 0]],
      rearX: [[.18, -.54], [.30, -.30], [.44, -.30], [.55, -.54]],
      rearZ: [[.16, 0], [.24, .14], [.34, .12], [.44, 0]]
    }
  },
  // Too heavy to lift with the arms. He sinks and lets it fall past his hip, his legs heave it up behind him, it
  // hangs, and then he drops his whole weight after it. Once round, never back the way it came.
  hammer: {
    strikes: 'maul', contact: .66, seconds: 1.38, shape: 'slam', weapon: 'maul', guard: hammerGuard, once: { heft: -.30 - 2 * Math.PI },
    times: [0, .05, .10, .15, .20, .25, .29, .33, .37, .41, .45, .49, .53, .56, .585, .605, .62, .635, .65, .66, .675, .69, .71, .74, .78, .83, .89, .95, 1.01, 1.07, 1.13, 1.19, 1.25, 1.31, 1.35],
    keys: {
      x: [[.16, -.10], [.30, -.30], [.46, -.12], [.55, -.02], [.66, .46], [.74, .56], [.92, .50], [1.10, .06], [1.24, -.10]],
      z: [[.10, .96], [.26, .82], [.46, 1.20], [.55, 1.23], [.66, .84], [.72, .74], [.80, .80], [.96, .78], [1.14, .98]],
      hips: [[.14, .40], [.28, .85], [.40, .55], [.52, .10], [.64, -.35], [.74, -.42], [.94, -.34], [1.12, .30]],
      chest: [[.16, .75], [.32, 1.30], [.46, .70], [.56, .32], [.665, -.12], [.76, -.22], [.96, -.14], [1.16, .55]],
      lean: [[.12, .38], [.26, .46], [.42, -.10], [.54, -.42], [.665, .82], [.73, 1.02], [.80, .94], [.95, .98], [1.16, .30]],
      bank: [[.28, -.22], [.46, -.04], [.60, 0]],
      nod: [[.28, .04], [.54, -.08], [.67, .08], [.90, .10], [1.14, 0]],
      handX: [[.12, .42], [.26, .05], [.34, -.12], [.45, .10], [.56, .02], [.62, .62], [.665, 1.02], [.74, 1.02], [.95, .92], [1.14, .52]],
      handY: [[.14, .46], [.28, .66], [.38, .58], [.50, .20], [.66, .10], [.95, .14], [1.15, .28]],
      handZ: [[.12, 1.24], [.26, 1.36], [.34, 1.60], [.47, 2.22], [.56, 2.36], [.62, 2.04], [.66, 1.52], [.71, .92], [.80, 1.00], [.95, .92], [1.14, 1.12]],
      plane: [[.22, .24], [.36, .22], [.52, .04], [.66, 0], [1.0, 0]],
      heft: [[.10, -.62], [.22, -1.75], [.31, -2.95], [.41, -4.05], [.50, -4.78], [.57, -5.02], [.618, -5.55], [.66, -6.34], [.705, -6.68], [.74, -6.54], [.80, -6.68], [.98, -6.70], [1.18, -6.52]],
      slide: [[.22, .74], [.42, .70], [.62, .30], [.90, .28], [1.12, .60]],
      leadX: [[.10, .52], [.24, .46], [.50, .46], [.632, 1.10], [1.02, 1.10], [1.20, .52]],
      leadZ: [[.50, 0], [.58, .30], [.632, 0], [1.02, 0], [1.11, .10], [1.20, 0]],
      rearX: [[.04, -.58], [.16, -.74], [.64, -.74], [.76, -.52], [.90, -.52], [1.06, -.58]],
      rearZ: [[.04, 0], [.10, .08], [.16, 0], [.42, 0], [.54, .12], [.68, .24], [.80, .05], [.90, 0]]
    }
  }
};
const SHAFT = 1.14 * 1.38;

// The maul's circle stands upright, turned a little so that it clears his leg on the way back.
const circle = (plane, heft) => [Math.cos(heft) * Math.cos(plane), Math.cos(heft) * Math.sin(plane) + Math.max(0, -Math.sin(heft)) * plane * 1.6, Math.sin(heft)];
// Which way the face of a hammer looks that is swung freely (`yaw` for `plane`): `roll` 0 up and down, a right angle across.
const faceOf = ({ yaw, heft, roll }) => {
  const [up, over] = [Math.cos(roll), Math.sin(roll)];
  return [-up * Math.cos(yaw) * Math.sin(heft) - over * Math.sin(yaw), -up * Math.sin(yaw) * Math.sin(heft) + over * Math.cos(yaw), up * Math.cos(heft)];
};
const within = (hand, shoulder) => {
  const span = sub(hand, shoulder), far = size(span), most = (UPPER + FORE) * .98;
  return far > most ? add(shoulder, span, most / far) : hand;
};

// Empty hands (`fist`): each goes where the keys have it, its elbow hanging under it or lifted out to the side by `wingR` and `wingL`.
const tucked = ({ chest, wingR, wingL }, side) => {
  const wing = side > 0 ? wingR : wingL, out = side * (.35 + 1.5 * wing);
  return [-.25 - Math.sin(chest) * out, Math.cos(chest) * out, -1 + 1.15 * wing];
};
// Where the thumb of a fist is: toward the shoulder, as the arm bends, and from there turned inward round the forearm by `roll`.
const thumb = (shoulder, elbow, hand, roll) => {
  const fore = unit(sub(hand, elbow)), up = sub(shoulder, elbow), rest = unit(add(up, fore, -dot(up, fore)));
  return add(rest.map(v => v * Math.cos(roll)), cross(rest, fore), Math.sin(roll));
};

// The skeleton for one set of channels, in the joints the rig would give.
function skeleton(c, y = 0) {
  const hips = [c.x, y, c.z];
  // The spine bows: each stretch leans a little further than the one below.
  const spine = [[.13, .4], [.49, .9], [.40, 1.15], [.33, .85]].reduce((points, [length, share]) => {
    const [, y, z] = way(0, 0), a = c.lean * share, b = c.bank * share;
    return [...points, add(points.at(-1), [Math.sin(a) * length, y + Math.sin(b) * length, z + Math.cos(a) * Math.cos(b) * length])];
  }, [hips]);
  const [, waist, chest, neck, top] = spine, head = add(top, [c.nod, 0, -Math.abs(c.nod) * .4]);
  const pair = (middle, turn, half, tilt) => [-1, 1].map(side => add(middle, [-Math.sin(turn) * half * side, Math.cos(turn) * half * side, -tilt * half * side]));
  const [hipL, hipR] = pair(hips, c.hips, .21, 0);
  const [shoulderL, shoulderR] = pair(add(chest, [0, 0, .11]), c.chest, .48, c.bank);
  const blade = c.heft === undefined ? way(c.bladeTurn, c.bladeLift) : c.yaw === undefined ? circle(c.plane, c.heft) : way(c.yaw, c.heft);
  let right = c.fist ? [c.anchor + c.handX, c.handY, c.handZ] : c.heft === undefined ? add(shoulderR, way(c.handTurn, c.handLift), c.reach) : [c.anchor + c.handX, c.handY, c.handZ];
  let left = [c.anchor + c.shieldX, c.shieldY, c.shieldZ];
  let nock = c.bowX !== undefined && [c.anchor + c.bowX, c.bowY, c.bowZ];
  // Where the hands are given against the ground, a body that is thrown about takes them along.
  if (c.follows) {
    const from = c.follows, a = c.chest - from.turn, middle = shoulderL.map((v, i) => (v + shoulderR[i]) / 2);
    const along = spot => { const [x, y, z] = sub(spot, from.at); return add(middle, [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]); };
    if (c.heft !== undefined || c.fist) right = along(right);
    left = along(left);
    if (nock) nock = along(nock);
  }
  const bow = nock && { at: nock, ...c.stave ? staveAxes(c) : bowAxes(c, nock[2]) }, aim = bow && !((c.stave ? c.stays : c.free) > .5) ? bow.aim : blade;
  if (c.tug) right = add(right, c.tug);
  if (c.stave) {
    // The bow is wherever his left hand can hold it, and everything else is measured from there.
    bow.at = left = within(nock, shoulderL);
    right = within(drawing(c, bow, hips), shoulderR);
  } else if (bow) {
    // `free` is how far his right hand has left the bow, for the dagger.
    const [holds, under] = onBow(c, bow, hips), spot = [c.anchor + c.handX, c.handY, c.handZ];
    [right, left] = [within(c.free ? holds.map((v, i) => v + (spot[i] - v) * c.free) : holds, shoulderR), within(under, shoulderL)];
  }
  else if (c.heft !== undefined) {
    // Both hands stay on the haft: it is drawn in until each arm reaches.
    for (let i = 0; i < 12; i++) {
      right = within(right, shoulderR);
      left = within(add(right, aim, c.slide), shoulderL);
      right = add(left, aim, -c.slide);
    }
  }
  // A hand and a half: `both`, 0 to 1, is how far the left hand has come to the grip, `slide` along it from the right one.
  if (c.both) {
    let [one, other] = [right, left];
    for (let i = 0; i < 12; i++) {
      one = within(one, shoulderR);
      other = within(add(one, aim, c.slide), shoulderL);
      one = add(other, aim, -c.slide);
    }
    [right, left] = [[right, one], [left, other]].map(([free, held]) => free.map((v, i) => v + (held[i] - v) * c.both));
  }
  // Arms nobody holds up any more fall open from the shoulder.
  if (c.sprawl) {
    const { by, right: outR, left: outL } = c.sprawl;
    right = right.map((v, i) => v + (shoulderR[i] + outR[i] - v) * by);
    left = left.map((v, i) => v + (shoulderL[i] + outL[i] - v) * by);
  }
  const [elbowR, handR] = limb(shoulderR, right, UPPER, FORE, c.fist ? tucked(c, 1) : add(elbowOf(elbows.R, shoulderR, right), PERCH, c.perch ?? 0));
  const [elbowL, handL] = limb(shoulderL, left, UPPER, FORE, c.fist ? tucked(c, -1) : elbowOf(elbows.L, shoulderL, left));
  // `open` turns the knees out over the feet, for those who stand wide, and `rearKnee` the back one alone, for a leg that kicks from a turned hip.
  const open = c.open ?? 0;
  const legs = [[hipL, [c.leadX, c.leadY ?? -(c.stance ?? .47), c.leadZ], [.8, -.12 - open, .2]], [hipR, [c.rearX, c.stance ?? .52, c.rearZ], [.8, .28 + open + (c.rearKnee ?? 0), .2]]].map(([hip, foot, hint]) => {
    const [knee, ankle] = limb(hip, add(foot, [0, 0, ANKLE]), THIGH, SHIN, hint);
    return { knee, foot: add(ankle, [0, 0, -ANKLE]) };
  });
  const made = { hipL, hipR, footL: legs[0].foot, footR: legs[1].foot, kneeL: legs[0].knee, kneeR: legs[1].knee, waist, chest, neck, head,
    shoulderL, shoulderR, elbowL, elbowR, handL, handR, aim: (c.fist ? thumb(shoulderR, elbowR, handR, c.rollR) : aim).map(v => v * 1.38), ...c.fist && { off: thumb(shoulderL, elbowL, handL, -c.rollL) }, ...bow && { bow: c.stave ? { ...bow, ...strung(c, bow, handR) } : bow } };
  return c.spin === undefined ? made : twirled(made, c);
}

// For a fighter with a blade in either hand, whose whole body can turn about a spot on the sand (`spin`, `spinX`, `spinY`).
// `off` is where the left blade points and `look` where the head does: it stays on the other man as long as the neck allows.
// A left hand that comes to the grip of the right one (`both`) turns until it lies along it.
function twirled(j, { spin, spinX, spinY, shieldTurn, shieldTilt, both = 0 }) {
  const cos = Math.cos(spin), sin = Math.sin(spin), turn = ([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z];
  const about = ([x, y, z]) => { const [u, v] = turn([x - spinX, y - spinY, 0]); return [u + spinX, v + spinY, z]; };
  const off = unit(add(way(shieldTurn, shieldTilt).map(v => v * (1 - both)), unit(j.aim), both)), looks = spin - 1.1 * Math.sin(spin), flat = [.35, .25, .9];
  return {
    ...Object.fromEntries(Object.entries(j).map(([name, spot]) => [name, (name === 'aim' ? turn : about)(spot)])),
    off: turn(off), offSide: turn(unit(add(flat, off, -dot(flat, off)))), look: [Math.cos(looks), Math.sin(looks), 0]
  };
}

// The crossbow lies along its own aim, `side` its right limb and `top` the groove. From the grip: butt behind, then the nut
// that holds the string, the limbs and the stirrup in front.
const BOW = { butt: -.50, nut: .20, slack: .80, fore: .60, stirrup: 1.30 };
function bowAxes(c, high) {
  // However far he sinks, its nose stays out of the sand.
  const lift = Math.max(c.bowLift, Math.asin(Math.max(-1, (.02 - high) / 1.32)));
  const aim = way(c.bowTurn, lift), flat = [-Math.sin(c.bowTurn), Math.cos(c.bowTurn), 0], up = [-Math.cos(c.bowTurn) * Math.sin(lift), -Math.sin(c.bowTurn) * Math.sin(lift), Math.cos(lift)];
  const roll = c.bowRoll;
  return { aim, side: add(flat.map(v => v * Math.cos(roll)), up, -Math.sin(roll)), draw: c.draw };
}
// Where his hands are on it: one at the lever and one under the fore-end (`slip` nearer the grip, to let it hang), or both on the string (`span`), or the right one
// down at the quiver for a bolt (`fetch`).
function onBow(c, { at, aim, side, draw }, hips) {
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), string = add(at, aim, BOW.slack + (BOW.nut - BOW.slack) * draw);
  const hold = [add(at, [0, 0, -.05]), add(add(at, aim, BOW.fore - c.slip), [0, 0, -.06])];
  const pull = [add(string, side, .17), add(string, side, -.17)];
  return [mix(mix(hold[0], pull[0], c.span), add(hips, [-.02, .40, .10]), c.fetch), mix(hold[1], pull[1], c.span)];
}

// A bow that stands upright in the left hand: `aim` is where the arrow goes and `side` the upper limb (bow.py). Its string is `brace` behind the grip at rest
// and `pull` farther back at full `draw`. The right elbow goes up and back for that, as far as `perch` says.
const STAVE = { brace: .26, pull: 1.0, arrow: 1.36 }, PERCH = [-.9, .5, 1.3];
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function staveAxes({ bowTurn, bowLift, bowRoll, draw }) {
  const aim = way(bowTurn, bowLift), up = [-Math.cos(bowTurn) * Math.sin(bowLift), -Math.sin(bowTurn) * Math.sin(bowLift), Math.cos(bowLift)];
  return { aim, side: add([-Math.sin(bowTurn), Math.cos(bowTurn), 0].map(v => v * Math.sin(bowRoll)), up, Math.cos(bowRoll)), draw };
}
// Where the right hand is: on the string, at the quiver on his hip (`fetch`), or wherever the keys have it (`free`).
function drawing(c, { at, aim, draw }, hips) {
  const string = add(at, aim, -STAVE.brace - STAVE.pull * draw), quiver = add(hips, [-.20, .50, .42]);
  return blend(blend(string, quiver, c.fetch), [c.anchor + c.handX, c.handY, c.handZ], c.free);
}
// The string's middle goes with the fingers as long as they hold it. The arrow lies in them, `choke` of it behind the fist, and points past the grip, or
// where the blade channels say while it is not on the string. An arrow that `stays` is kept there by his left hand, and the blade channels are the dagger's.
function strung(c, { at, aim, side, draw }, handR) {
  const off = Math.min(1, c.fetch + c.free), own = way(c.bladeTurn, c.bladeLift), home = add(at, aim, -STAVE.brace - STAVE.pull * draw), nock = blend(handR, home, c.stays);
  const rest = unit(add(add(add(at, side, .10), cross(aim, side), .065), nock, -1)), points = unit(blend(rest, own, off * off * (3 - 2 * off) * (1 - c.stays)));
  return { stave: true, off, string: off < .02 && c.looses < .5 && !c.sprawl ? handR : home, arrow: { at: add(nock, points, -c.choke), aim: points }, fist: c.stays > .5 ? own : points };
}

// What a man holds, how he stands with it and what it weighs in which place. `length` is how far along the weapon
// the smear reaches, and `smear` the speed from which it leaves one.
// `face` is the way a weapon's edge looks at rest, and `drape` what cloth and hair do behind a whole clip (cloth.cjs).
const flat = [-1.17, -.46, .58];
const kits = {
  gladius: { guard, clothes: worn, length: .9, smear: 40, loads: j => [[held.gladius, add(j.handR, j.aim, .5)], [held.scutum, j.handL]] },
  maul: { guard: hammerGuard, clothes: worn, length: 1.14, smear: 26, loads: j => [[held.maul, add(j.handR, j.aim, 1.14)]] }
};
const shouldersOf = c => {
  const { shoulderL, shoulderR } = skeleton(c);
  return { turn: c.chest, at: shoulderL.map((v, i) => (v + shoulderR[i]) / 2) };
};

function animate(name) {
  const blow = blows[name] ?? name;
  const { seconds, keys = {}, gives, once = {}, weapon = 'gladius', shape: strikes, fall, drops, eases = .08 } = blow;
  const kit = blow.kit ?? kits[weapon], rests = blow.guard ?? kit.guard, heavy = rests.heft !== undefined, both = heavy || rests.bowX !== undefined || !!rests.fist;
  const curves = Object.fromEntries(Object.entries(rests).map(([key, rest]) => {
    // `keys` say where a part is, `gives` how far it is from where the guard has it, or with a third value where it is.
    const track = keys[key] ?? (gives?.[key] ?? []).map(([time, by, spot]) => [time, spot ? by : rest + by]);
    const last = track.at(-1), ends = last && last[0] >= seconds ? [] : [[seconds, once[key] ?? (blow.stays && last ? last[1] : rest)]];
    return [key, curve([...track[0]?.[0] === 0 ? [] : [[0, rest]], ...track, ...ends])];
  }));
  const follows = gives && shouldersOf({ ...rests, anchor: rests.x });
  const channels = time => {
    const c = Object.fromEntries(Object.entries(curves).map(([key, at]) => [key, at(time)]));
    const { sprawl } = blow, open = sprawl && Math.min(1, Math.max(0, (time - sprawl.from) / sprawl.over));
    return { ...c, anchor: gives ? rests.x : c.x, ...follows && { follows }, ...open && { sprawl: { ...sprawl, by: open * open * (3 - 2 * open) } } };
  };
  // What hangs from the weapon is worked out for the whole blow at once, first behind the hand-made pose, so that its
  // pull can be felt in the body, and then behind the pose that gives way to it.
  const steps = Math.ceil(seconds / STEP) + 1, at = time => Math.min(steps - 1, Math.max(0, Math.round(time / STEP)));
  const swung = kit.hang?.(Array.from({ length: steps }, (_, i) => skeleton(channels(i * STEP))), blow);
  const made = time => {
    const c = channels(time), j = skeleton(c);
    return { loads: kit.loads(j, swung?.[at(time)], c), hips: j.hipL.map((v, i) => (v + j.hipR[i]) / 2), chest: j.chest, head: j.head, feet: [c.leadZ, c.rearZ] };
  };
  const burden = bear(made, seconds, kit.clothes, eases);
  const borne = time => burden[Math.min(burden.length - 1, at(time))];
  // The hand-made pose with the load in it: the hips give way, the back leans against it.
  const loaded = time => {
    const c = channels(time), { ahead, aside, sink } = borne(time), tug = swung?.[at(time)].tug;
    const [pull, wide] = tug ?? [0, 0];
    return [{ ...c, x: c.x + ahead + pull * .30, z: c.z - sink, lean: c.lean + ahead * .55 + pull * .55, bank: c.bank + aside * .5 + wide * .35, chest: c.chest - wide * .5, ...tug && { tug } }, aside];
  };
  const joints = time => skeleton(...loaded(time));
  const tip = time => { const j = joints(time); return kit.tip?.(j) ?? add(j.handR, j.aim, kit.length); };
  const hung = kit.hang?.(Array.from({ length: steps }, (_, i) => {
    const j = joints(i * STEP);
    return drops !== undefined && i * STEP >= drops ? { ...j, ...placed(i * STEP) } : j;
  }), blow);

  // Crest and cloth trail what carries them, as if on a weak spring.
  function trail(time) {
    let last, turn;
    for (let t = 0; t <= time + 1e-9; t += STEP) {
      const [c, aside] = loaded(t), head = skeleton(c, aside).head;
      last = last ? add(last, sub(head, last), STEP / .065) : head;
      turn = turn === undefined ? c.hips : turn + (c.hips - turn) * STEP / .075;
    }
    const [ahead, aside] = sub(joints(time).head, last);
    return { sway: .06 + ahead * 2.2, drift: aside * 2.2, swirl: channels(time).hips - turn };
  }

  // What the maul's face looks toward, always along its circle; a blade turns its edge into the cut.
  function facing(time, aim, c) {
    if (rests.yaw !== undefined) return faceOf(c);
    if (heavy) return unit(sub(circle(c.plane, c.heft - .05), circle(c.plane, c.heft + .05)));
    const looks = blow.face ?? kit.face ?? flat, rest = unit(add(looks, aim, -dot(looks, aim)));
    // A trace of the guard's own side, so that a blade standing still has one too.
    const path = add(sub(tip(time + .004), tip(time - .004)), rest, 1e-6);
    const edge = unit(add(path, aim, -dot(path, aim)));
    // Two edges cut either way; an axe has one, and it always leads.
    return unit(add(rest.map(v => v * (1 - c.edge)), edge, c.edge * (!(blow.face ?? kit.face) && dot(edge, rest) < 0 ? -1 : 1)));
  }

  // Let go of, the weapon falls by itself and lies where it lands.
  function placed(time) {
    const j = joints(drops), before = joints(drops - .02);
    const spot = at => at.bow?.at ?? at.handR;
    // Out of the hand and a little to the side, so that he does not land on it.
    const lands = falling(spot(j), add([0, 1.3, 0], sub(spot(j), spot(before)), 1 / .02), j.aim, time - drops);
    // A bow is let go of upright and tips over on its way down.
    return j.bow?.stave ? { ...lands, side: unit(blend(j.bow.side, lands.side, Math.min(1, (time - drops) / .28))) } : lands;
  }

  const wakeOf = time => {
    if (hung) return [0, .005, .010, .015, .020, .026, .032, .038].map(ago => { const { points } = hung[at(time - ago)]; return [points[0], points.at(-1)]; });
    return [0, .006, .012, .018, .024, .030, .036, .042].map(ago => {
      const then = Math.max(0, time - ago);
      return [joints(then).handR, tip(then)];
    });
  };

  // Down on the sand, every limb lies on it.
  const falls = fall && curve(fall), lies = time => falls ? laid(joints(time), falls(time), blow.pivot) : { joints: joints(time), limp: 0 };
  let draped;
  const cloth = time => (draped ??= kit.drape(Array.from({ length: steps }, (_, i) => ({ j: lies(i * STEP).joints, turn: falls?.(i * STEP), pivot: blow.pivot })), blow))[at(time)];

  return time => {
    const c = channels(time), { joints: j, limp } = lies(time);
    // Where the weapon was over the last instants, for the smear.
    const wake = wakeOf(time), quick = hung ? wakeOf(time - .016)[0][1] : tip(Math.max(0, time - .016));
    const speed = size(sub(hung ? wake[0][1] : tip(time), quick)) / .016;
    // A head that doubles back on itself, or has already struck, leaves no clean smear, nor does a dagger being drawn.
    const [from, , , , , , , to] = wake.map(([, spot]) => spot), [now, just] = [from, wake[1][1]];
    const clean = !hung || time <= blow.contact + .02 && dot(unit(sub(now, just)), unit(sub(from, to))) > .55;
    const dropped = drops !== undefined && time >= drops && placed(time);
    return {
      joints: { ...j, side: !(c.free > .5) && j.bow?.side || facing(time, unit(j.aim), c) }, ...trail(time), stride: 0, loose: borne(time).loose, weapon,
      board: both ? [0, 0] : [c.shieldTurn, c.shieldTilt], wake: strikes && strikes !== 'thrust' && clean && speed > kit.smear && !(blow.drawn && c.edge < .3) ? wake : null,
      ...hung && { chain: hung[at(time)].points }, ...dropped && { placed: { at: dropped.handR, aim: unit(dropped.aim), side: dropped.side } },
      ...j.bow && { bow: { ...j.bow, ...j.bow.stave && { nocked: !(blow.empty && time >= blow.empty[0] && time < blow.empty[1]) }, bolt: !!blow.bolts && time >= blow.bolts[0] && time < blow.bolts[1], span: c.span } },
      ...blow.drawn && time >= blow.drawn[0] && time < blow.drawn[1] && { drawn: true },
      ...fall && { tumble: { turn: falls(time), pivot: blow.pivot ?? 0, limp } },
      ...kit.drape && { cloth: cloth(time) }, ...blow.by && { by: blow.by }
    };
  };
}

// How fast the part that hits is going as it lands: its best over the last two frames.
function speedOf(name) {
  const at = animate(name), { strikes, contact } = blows[name] ?? name;
  const spot = time => {
    const { joints: j, chain } = at(time);
    return strikes === 'ball' ? chain.at(-1) : strikes === 'foot' ? j.footR : strikes === 'arbalest' ? add(j.bow.at, j.bow.aim, BOW.butt) : ['scutum', 'round'].includes(strikes) ? j.handL : add(j.handR, j.aim, strikes === 'maul' ? 1.14 : .7);
  };
  return Math.max(...[0, 1, 2, 3].map(i => size(sub(spot(contact - i * .008), spot(contact - (i + 1) * .008))) / .008));
}

// Waiting with the maul: its weight pulls at him, so he breathes from the legs and the head barely leaves its place.
function waiting() {
  const at = animate('hammer')(0);
  return [0, .25, .5, .75].map(t => {
    const breath = Math.sin(t * 2 * Math.PI);
    const j = skeleton({ ...hammerGuard, anchor: hammerGuard.x, z: hammerGuard.z - .018 * breath, lean: hammerGuard.lean + .03 * breath, handZ: hammerGuard.handZ - .012 * breath });
    return { ...at, joints: { ...j, side: at.joints.side }, sway: .06 + .03 * breath };
  });
}

function samples() {
  const struck = describe(Object.entries(blows).filter(([, blow]) => !blow.set));
  return [...struck, { name: 'hammer:idle', loop: true, poses: waiting() }];
}

function describe(list) {
  return list.map(([name, blow]) => {
    const { times, contact, seconds, strikes, speed } = blow;
    return { name, loop: false, times, contact, seconds, ...strikes && { impact: impact(strikes, speed ?? speedOf(blow)) }, poses: times.map(animate(blow)) };
  });
}

module.exports = { samples, describe, skeleton, circle, faceOf, animate, speedOf, blows, guard, hammerGuard, kits, BOW, STAVE, UPPER, FORE, curve, way, add, sub, unit, size };
