// The crossbow man. The bow weighs as much as a tower shield and has to be held out in front of him, so he gets under it
// with his legs, leans into it to shoot, is thrown back by it, and needs his foot and his whole back to span it again.
const { describe, skeleton, animate, add, unit, kits, BOW } = require('./blows.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { loadSprites } = require('./poses.cjs');
const { shaken } = require('./flail.cjs');

// Spanned and carried low across him, ready to come up.
const guard = {
  x: -.02, z: 1.04, hips: .28, chest: .52, lean: .14, bank: 0, nod: .02,
  bowX: .30, bowY: .22, bowZ: 1.46, bowTurn: -.24, bowLift: -.20, bowRoll: 0, draw: 1, span: 0, fetch: 0,
  leadX: .50, leadY: -.44, leadZ: 0, rearX: -.60, rearZ: 0
};
const kit = kits.arbalest = {
  guard, clothes: wardrobe.arbalest, length: 1, smear: Infinity, loads: j => [[held.arbalest, add(j.bow.at, j.bow.aim, .62)]]
};

const blows = {
  // A bolt from the hip, and up with it from the knees. Braced over the front leg he waits for the bow to be still, and
  // the shot goes through him from the shoulder to the back heel. Then nose down, foot in, and the back does the rest.
  shoot: {
    strikes: 'bolt', speed: 62, contact: .69, seconds: 1.53, bolts: [.225, .69], eases: .06,
    times: [0, .05, .10, .15, .20, .25, .30, .35, .40, .45, .52, .60, .68, .692, .705, .72, .74, .765, .80, .84, .88, .93, .98, 1.03, 1.08, 1.13, 1.17, 1.21, 1.25, 1.29, 1.33, 1.37, 1.41, 1.45, 1.49],
    keys: {
      x: [[.12, -.06], [.30, -.10], [.44, .12], [.55, .16], [.688, .18], [.74, -.10], [.80, -.24], [.92, -.16], [1.04, .16], [1.14, .12], [1.34, -.06]],
      z: [[.12, 1.02], [.29, .86], [.42, 1.06], [.52, .98], [.688, .95], [.75, .98], [.82, .90], [.94, 1.00], [1.09, .74], [1.13, .73], [1.31, 1.10], [1.36, 1.12], [1.46, 1.02]],
      hips: [[.12, .34], [.30, .40], [.46, .46], [.688, .46], [.76, .74], [.86, .60], [1.04, .05], [1.34, 0]],
      chest: [[.12, .66], [.28, .70], [.44, .62], [.688, .60], [.725, 1.02], [.79, 1.10], [.92, .50], [1.06, 0], [1.36, 0]],
      lean: [[.12, .20], [.29, .34], [.42, .10], [.52, .27], [.688, .33], [.735, -.06], [.80, -.30], [.90, .16], [1.08, 1.24], [1.13, 1.26], [1.31, .16], [1.36, .10], [1.46, .18]],
      bank: [[.12, .10], [.24, .06], [.44, .05], [.688, .05], [.75, -.10], [.86, -.04], [1.0, 0]],
      nod: [[.10, .10], [.24, .10], [.42, .05], [.688, .07], [.715, .12], [.77, -.14], [.90, .06], [1.10, .10], [1.33, -.04]],
      bowX: [[.14, .34], [.28, .34], [.42, .52], [.55, .49], [.688, .49], [.722, .22], [.78, .20], [.88, .40], [1.0, .56], [1.34, .56], [1.42, .44]],
      bowY: [[.14, .18], [.30, .24], [.43, .38], [.688, .38], [.80, .42], [.90, .20], [1.01, -.20], [1.35, -.20], [1.46, .10]],
      bowZ: [[.14, 1.50], [.28, 1.42], [.42, 2.10], [.52, 2.05], [.688, 2.05], [.73, 2.13], [.79, 2.12], [.89, 1.80], [1.0, 1.36], [1.35, 1.36], [1.43, 1.50]],
      bowTurn: [[.14, -.34], [.30, -.22], [.43, 0], [.688, 0], [.75, .08], [.90, -.10], [1.0, 0], [1.36, 0], [1.46, -.18]],
      bowLift: [[.14, .16], [.29, -.06], [.41, .12], [.50, .01], [.688, 0], [.74, .30], [.79, .36], [.90, -.50], [1.0, -1.50], [1.35, -1.50], [1.45, -.45]],
      draw: [[.688, 1], [.703, -.12], [.72, .06], [.74, 0], [1.12, 0], [1.32, 1.03], [1.35, 1]],
      span: [[.96, 0], [1.08, 1], [1.33, 1], [1.41, 0]],
      fetch: [[.10, 1], [.13, 1], [.235, 0]],
      leadX: [[.32, .50], [.43, .74], [.70, .74], [.83, .64], [.94, .64], [1.02, .50], [1.36, .50], [1.38, .50]],
      leadY: [[.90, -.44], [1.02, -.20], [1.38, -.20], [1.47, -.44]],
      leadZ: [[.32, 0], [.38, .16], [.43, 0], [.71, 0], [.77, .12], [.83, 0], [.93, 0], [.975, .20], [1.03, .05], [1.36, .05], [1.42, .10], [1.48, 0]],
      rearX: [[.44, -.60], [.52, -.72], [.70, -.72], [.80, -.98], [.90, -.98], [1.0, -.46], [1.40, -.46], [1.50, -.60]],
      rearZ: [[.44, 0], [.48, .05], [.52, 0], [.88, 0], [.94, .12], [1.0, 0], [1.41, 0], [1.45, .06], [1.50, 0]]
    }
  },
  // Too close to shoot. He swings the butt round from the hip, with the whole weight of the bow and himself behind it.
  butt: {
    strikes: 'arbalest', contact: .22, seconds: .66, eases: .05, times: [0, .035, .07, .105, .14, .165, .185, .205, .22, .235, .26, .29, .33, .38, .43, .49, .55, .61],
    keys: {
      x: [[.09, -.18], [.13, -.16], [.215, .30], [.28, .42], [.40, .34]], z: [[.09, .88], [.14, .92], [.22, .96], [.29, .84], [.42, .94]],
      hips: [[.09, .72], [.13, .74], [.21, -.42], [.29, -.66], [.44, -.40]], chest: [[.10, 1.08], [.14, 1.10], [.22, -.52], [.30, -.98], [.45, -.50]],
      lean: [[.10, .10], [.215, .34], [.29, .46], [.45, .24]], bank: [[.10, -.12], [.23, .12], [.42, .06]], nod: [[.10, .04], [.23, .10], [.40, .04]],
      bowX: [[.10, .16], [.14, .16], [.215, .84], [.28, .90], [.42, .66]], bowY: [[.10, .52], [.14, .52], [.215, .10], [.28, -.16], [.42, -.06]], bowZ: [[.10, 1.50], [.14, 1.54], [.215, 1.86], [.28, 1.82], [.42, 1.60]],
      bowTurn: [[.10, -.70], [.14, -.82], [.18, -1.55], [.22, -2.70], [.27, -3.20], [.34, -3.15], [.50, -1.2]], bowLift: [[.10, .20], [.15, .30], [.22, .12], [.29, .22], [.44, .20]],
      leadX: [[.07, .50], [.13, .60], [.20, 1.00], [.44, 1.00], [.58, .50]], leadZ: [[.07, 0], [.13, .16], [.20, 0], [.44, 0], [.51, .10], [.58, 0]],
      rearX: [[.19, -.60], [.31, -.34], [.46, -.34], [.57, -.60]], rearZ: [[.16, 0], [.24, .12], [.32, .05], [.46, .02], [.52, .06], [.58, 0]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'arbalest', kit });

const round = turns => Math.cos(turns * 2 * Math.PI);
const still = { weapon: 'arbalest', stride: 0, board: [0, 0] };
const posed = (c, sideways = 0) => {
  const j = skeleton(c, sideways);
  return { joints: { ...j, side: j.bow.side }, bow: { ...j.bow, bolt: false, span: 0 } };
};

// Its weight never lets him stand easy: he shifts it from one hip to the other.
function waiting(count = 8) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / count, slow = late => Math.sin((t - late) * 2 * Math.PI);
    return { ...still, ...posed({ ...guard, x: .035 * slow(0), anchor: .035 * slow(.08), z: guard.z - .022 * round(2 * t), bank: .04 * slow(0), chest: guard.chest + .05 * slow(.1), lean: guard.lean + .035 * slow(.1),
      bowZ: guard.bowZ - .03 * round(2 * (t - .1)), bowLift: guard.bowLift - .05 * slow(.15), bowTurn: guard.bowTurn + .05 * slow(.12) }), sway: .06, drift: .03 * slow(.1), swirl: 0, loose: {} };
  });
}

// Bent under it, the bow hugged across his chest. Every landing goes down through his knees, and the bow lands after him.
function run(count = 12) {
  const { strideLength } = loadSprites();
  return Array.from({ length: count }, (_, i) => {
    const t = i / count, reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .22, drop = late => round(2 * (t - late)), swing = round(t - .5), roll = Math.sin(t * 2 * Math.PI);
    return { ...still, ...posed({
      ...guard, x: 0, anchor: 0, stance: .27, leadY: -.27, leadX: .12 + reach, leadZ: Math.max(0, lift), rearX: -.12 - reach, rearZ: Math.max(0, -lift),
      z: 1.00 - .075 * drop(.08), hips: .24 * swing, chest: .20 - .16 * swing, lean: .46 + .07 * drop(.12), bank: .10 * roll, nod: .05,
      bowX: .40 + .02 * drop(.1), bowY: .34, bowZ: 1.50 - .085 * drop(.17), bowTurn: -.62 - .08 * round(t - .55), bowLift: .34 - .10 * drop(.22), bowRoll: .10 * Math.sin((t - .1) * 2 * Math.PI)
    }, .10 * roll), sway: .40 + .10 * drop(.2), drift: .14 * Math.sin((t - .1) * 2 * Math.PI), swirl: .22 * round(t - .4), loose: shaken(kit.clothes, -.032 * drop(.2)) };
  });
}

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`arbalest:${name}`, blow])),
  { name: 'arbalest:idle', loop: true, poses: waiting() }, { name: 'arbalest:run', loop: true, poses: run() }];

module.exports = { samples, run, blows, guard, kit };
