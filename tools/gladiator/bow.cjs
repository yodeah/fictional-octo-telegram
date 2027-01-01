// The archer: a bow as long as he is tall to the chin, upright in his left hand, and the arrows on his right hip. He stands side on. What draws the bow is his
// back: the chest opens until both shoulders are in line with the arrow, and all of that is gone in an instant when he lets go.
const { describe, skeleton, add, kits } = require('./blows.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { loadSprites } = require('./poses.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reactions, moves, deaths } = require('./reactions.cjs');

// An arrow on the string, bow and arrow low before him, ready to come up.
const guard = {
  x: 0, z: 1.27, hips: .55, chest: .85, lean: .07, bank: 0, nod: .02,
  bowX: .78, bowY: -.20, bowZ: 1.68, bowTurn: -.10, bowLift: -.34, bowRoll: .30, draw: .10, looses: 0, fetch: 0, stave: 1, perch: 0,
  // The right hand while it is `free` of the string, and where the arrow in it points then. `choke` is how much of it is behind the fist.
  free: 0, handX: .10, handY: .30, handZ: 1.70, bladeTurn: -.10, bladeLift: -1.25, choke: 0, stays: 0, edge: 0,
  leadX: .46, leadY: -.28, leadZ: 0, rearX: -.46, rearZ: 0, stance: .34, open: 0, rearKnee: .3
};
// What cuts the air, if anything does, is the upper limb.
const LIMB = 1.17;
const kit = kits.bow = { guard, clothes: wardrobe.bow, length: 1, smear: 22, loads: j => [[held.bow, j.handL]], tip: j => add(j.bow.at, j.bow.side, LIMB) };

const blows = {
  // Up with it and back in one pull, string to the jaw. There he is quite still, but for what the bow does to his arms, and then it is over before
  // anybody has seen it: the hand flies back past his ear, the bow falls forward in the other. He takes the next arrow while he still looks after the first.
  shoot: {
    strikes: 'shaft', speed: 76, contact: .66, seconds: 1.50, eases: .05, empty: [.66, 1.07],
    times: [0, .04, .08, .12, .16, .20, .24, .28, .32, .36, .41, .47, .54, .60, .655, .664, .675, .69, .71, .74, .78, .83, .89, .95, 1.01, 1.06, 1.11, 1.17, 1.23, 1.29, 1.35, 1.42, 1.50],
    keys: {
      x: [[.10, -.05], [.34, .05], [.655, .07], [.72, -.03], [.86, .01], [1.20, .01]], z: [[.10, 1.19], [.32, 1.27], [.46, 1.23], [.655, 1.22], [.71, 1.26], [.86, 1.24], [1.06, 1.19], [1.30, 1.25]],
      hips: [[.10, .48], [.36, .92], [.655, .96], [.76, .84], [1.06, .50]], chest: [[.10, .66], [.38, 1.26], [.47, 1.34], [.655, 1.37], [.70, 1.52], [.84, 1.40], [1.06, .66], [1.30, .80]],
      lean: [[.10, .15], [.34, -.03], [.655, -.05], [.705, -.15], [.84, -.02], [1.06, .13], [1.32, .08]], bank: [[.34, .02], [.655, .03], [.72, -.03], [.90, 0]], nod: [[.10, .05], [.40, .03], [.655, .03], [.72, -.03], [1.05, .05]],
      bowX: [[.10, .64], [.30, 1.30], [.44, 1.36], [.655, 1.38], [.69, 1.46], [.80, 1.38], [1.06, .84], [1.30, .74]], bowY: [[.10, -.16], [.32, -.06], [.655, -.05], [.80, -.10], [1.06, -.24]],
      bowZ: [[.10, 1.54], [.29, 2.24], [.42, 2.27], [.655, 2.26], [.72, 2.24], [.86, 2.06], [1.06, 1.66], [1.30, 1.60]],
      bowTurn: [[.10, -.16], [.34, -.13], [.655, -.13], [.76, .02], [1.06, -.14]], bowLift: [[.10, -.50], [.28, .06], [.42, -.03], [.655, -.04], [.72, -.22], [.82, -.46], [1.06, -.42]], bowRoll: [[.10, .46], [.32, .14], [.655, .12], [.80, .26], [1.06, .40]],
      draw: [[.13, .08], [.24, .30], [.41, .90], [.50, .95], [.655, .98], [.668, -.10], [.684, .05], [.70, -.03], [.72, 0], [1.20, 0], [1.30, .10]],
      looses: [[.655, 0], [.66, 1], [1.27, 1], [1.28, 0]], perch: [[.14, 0], [.38, 1], [.84, .9], [1.0, 0]],
      free: [[.655, 0], [.661, 1], [.86, 1], [.98, 0]], handX: [[.655, .09], [.69, -.14], [.73, -.34], [.86, -.38]], handY: [[.655, .14], [.73, .40], [.86, .46]], handZ: [[.655, 2.30], [.73, 2.38], [.86, 2.18]],
      fetch: [[.86, 0], [.98, 1], [1.06, 1], [1.13, .88], [1.27, 0]],
      leadX: [[.05, .46], [.19, .64], [1.08, .64], [1.26, .46]], leadZ: [[.05, 0], [.12, .13], [.19, 0], [1.08, 0], [1.17, .08], [1.26, 0]],
      rearX: [[.20, -.46], [.34, -.60], [1.22, -.60], [1.40, -.46]], rearZ: [[.20, 0], [.27, .05], [.34, 0], [1.22, 0], [1.31, .06], [1.40, 0]]
    }
  },
  // No time for the jaw: he drops into his knees, lays the bow over, and pulls it against his ribs just as far as his arm gets.
  snap: {
    strikes: 'shaft', speed: 58, contact: .36, seconds: 1.06, eases: .05, empty: [.36, .70],
    times: [0, .04, .08, .12, .16, .20, .24, .28, .32, .355, .364, .375, .39, .41, .44, .48, .53, .58, .63, .68, .73, .79, .85, .92, .99, 1.06],
    keys: {
      x: [[.08, .05], [.24, -.10], [.355, -.08], [.42, -.18], [.60, -.06]], z: [[.08, 1.20], [.22, 1.00], [.355, .99], [.42, 1.06], [.68, 1.14], [.90, 1.25]],
      hips: [[.20, .84], [.355, .86], [.46, .72], [.70, .46]], chest: [[.08, .70], [.25, 1.16], [.355, 1.20], [.40, 1.36], [.52, 1.20], [.70, .64]],
      lean: [[.08, .16], [.25, .10], [.355, .09], [.41, -.06], [.54, .08], [.70, .14]], nod: [[.25, .06], [.355, .06], [.42, -.02], [.70, .05]],
      bowX: [[.08, .78], [.24, 1.20], [.355, 1.24], [.39, 1.30], [.50, 1.18], [.70, .82]], bowY: [[.24, -.14], [.355, -.14], [.70, -.24]], bowZ: [[.08, 1.56], [.24, 1.66], [.355, 1.66], [.42, 1.64], [.70, 1.54], [.90, 1.60]],
      bowTurn: [[.24, -.14], [.355, -.14], [.46, .04], [.70, -.14]], bowLift: [[.08, -.30], [.22, .06], [.355, .05], [.44, -.28], [.70, -.42]], bowRoll: [[.22, 1.02], [.355, 1.02], [.50, .80], [.72, .42]],
      draw: [[.08, .10], [.26, .70], [.355, .74], [.368, -.10], [.384, .05], [.40, -.03], [.42, 0], [.84, 0], [.92, .10]], looses: [[.355, 0], [.36, 1], [.88, 1], [.89, 0]], perch: [[.08, 0], [.24, .4], [.50, .4], [.62, 0]],
      free: [[.355, 0], [.361, 1], [.50, 1], [.62, 0]], handX: [[.355, .24], [.39, .02], [.43, -.14], [.50, -.18]], handY: [[.355, .02], [.43, .44], [.50, .50]], handZ: [[.355, 1.62], [.43, 1.66], [.50, 1.60]],
      fetch: [[.50, 0], [.62, 1], [.69, 1], [.75, .88], [.88, 0]],
      leadX: [[.05, .46], [.17, .66], [.70, .66], [.88, .46]], leadZ: [[.05, 0], [.11, .12], [.17, 0], [.70, 0], [.79, .08], [.88, 0]],
      rearX: [[.12, -.46], [.24, -.66], [.80, -.66], [.98, -.46]], rearZ: [[.12, 0], [.18, .05], [.24, 0], [.80, 0], [.89, .06], [.98, 0]]
    }
  },
  // Too near to shoot. The arrow stays on the string under his left forefinger, the right hand has the dagger out of his belt, up behind the ear, and it comes down
  // over the other man's guard into the neck with both legs behind it.
  dagger: {
    strikes: 'dagger', shape: 'thrust', speed: 30, contact: .36, seconds: .94, eases: .05, drawn: [.11, .76],
    times: [0, .03, .06, .085, .11, .135, .16, .19, .225, .26, .285, .305, .325, .34, .36, .38, .41, .45, .50, .56, .62, .69, .76, .82, .88],
    keys: {
      x: [[.10, .02], [.24, -.16], [.29, -.12], [.36, .44], [.42, .56], [.52, .46], [.74, .04]], z: [[.10, 1.18], [.23, 1.30], [.29, 1.31], [.36, 1.14], [.43, 1.04], [.54, 1.13], [.76, 1.22]],
      hips: [[.10, .30], [.24, .92], [.29, .90], [.36, -.20], [.43, -.44], [.54, -.20], [.76, .30]], chest: [[.10, .20], [.24, 1.36], [.295, 1.36], [.365, -.24], [.44, -.74], [.54, -.40], [.76, .20]],
      lean: [[.10, .20], [.24, -.14], [.29, -.14], [.36, .32], [.44, .50], [.54, .32], [.76, .18]], nod: [[.10, .12], [.23, -.04], [.37, .08], [.54, .04], [.76, .12]], bank: [[.24, -.08], [.37, .08], [.56, 0]],
      free: [[.02, 0], [.09, 1], [.79, 1], [.90, 0]], stays: [[.01, 0], [.015, 1], [.91, 1], [.915, 0]], looses: [[.01, 0], [.015, 1], [.91, 1], [.915, 0]], draw: [[.015, .10], [.03, 0], [.91, 0], [.94, .10]], perch: [[.11, 0], [.22, .9], [.31, .8], [.38, .1], [.64, 0]],
      // Seen from his right the blade goes up past his ear, level, and then it is a hand's breadth behind the other's collarbone.
      handX: [[.10, .44], [.14, .40], [.23, -.30], [.295, -.32], [.325, .36], [.36, 1.06], [.42, .98], [.52, .62], [.64, .50], [.755, .46], [.79, .46]], handY: [[.10, -.02], [.14, .16], [.23, .50], [.295, .48], [.36, .02], [.42, -.10], [.52, .10], [.64, .12], [.755, -.02]],
      handZ: [[.10, 1.46], [.14, 1.66], [.23, 2.62], [.295, 2.66], [.325, 2.60], [.36, 2.14], [.42, 1.90], [.52, 1.84], [.64, 1.70], [.755, 1.46]],
      bladeTurn: [[.10, -1.10], [.15, -.50], [.23, -.08], [.36, -.06], [.52, -.06], [.64, -.50], [.755, -1.10]], bladeLift: [[.10, -.45], [.15, .30], [.23, .30], [.295, .26], [.36, -.34], [.42, -.52], [.52, -.20], [.64, -.05], [.755, -.45]],
      bowX: [[.10, .62], [.24, .98], [.29, .96], [.37, .06], [.46, -.06], [.58, .16], [.78, .62]], bowY: [[.10, -.52], [.24, -.40], [.37, -.74], [.46, -.82], [.78, -.48]], bowZ: [[.10, 1.56], [.24, 1.80], [.37, 1.52], [.46, 1.42], [.78, 1.56]],
      bowTurn: [[.10, -.30], [.24, -.30], [.38, -.50], [.48, -.56], [.78, -.30]], bowLift: [[.10, -.70], [.24, -.60], [.38, -.66], [.48, -.72], [.78, -.66]], bowRoll: [[.24, .20], [.38, .30], [.78, .30]],
      leadX: [[.20, .46], [.34, 1.06], [.53, 1.06], [.70, .46]], leadZ: [[.20, 0], [.275, .18], [.34, 0], [.53, 0], [.615, .10], [.70, 0]],
      rearX: [[.06, -.46], [.16, -.58], [.34, -.58], [.46, -.26], [.57, -.26], [.76, -.46]], rearZ: [[.06, 0], [.11, .05], [.16, 0], [.33, 0], [.39, .09], [.46, .02], [.57, 0], [.665, .07], [.76, 0]]
    }
  },
  // Get off me: down onto the back leg with the bow swept out of the way, the right hand at his ribs, and then that leg sends all of him through the heel of
  // the hand into the other man's breastbone. The back foot comes along, or he would fall after it.
  shove: {
    strikes: 'shoulder', shape: 'thrust', speed: 15, contact: .25, seconds: .76, eases: .05,
    times: [0, .03, .06, .09, .12, .15, .18, .20, .215, .23, .25, .27, .30, .34, .39, .45, .51, .58, .65, .71],
    keys: {
      x: [[.11, -.22], [.18, -.20], [.25, .44], [.32, .70], [.43, .64], [.62, .10]], z: [[.11, 1.04], [.18, 1.02], [.25, 1.16], [.33, 1.10], [.44, 1.12], [.64, 1.24]],
      hips: [[.11, .74], [.18, .78], [.25, -.06], [.33, -.34], [.44, -.24], [.64, .46]], chest: [[.11, 1.06], [.185, 1.14], [.255, -.22], [.33, -.60], [.44, -.46], [.64, .66]],
      lean: [[.11, .06], [.18, .06], [.25, .34], [.33, .46], [.44, .32], [.64, .10]], nod: [[.11, .12], [.25, .04], [.44, .04]], bank: [[.18, .04], [.26, .06], [.46, 0]],
      free: [[.02, 0], [.09, 1], [.56, 1], [.70, 0]], stays: [[.01, 0], [.015, 1], [.71, 1], [.715, 0]], looses: [[.01, 0], [.015, 1], [.71, 1], [.715, 0]], draw: [[.015, .10], [.03, 0], [.71, 0], [.74, .10]], perch: [[.06, 0], [.14, .25], [.19, .25], [.25, 0]],
      handX: [[.06, .30], [.12, -.02], [.19, -.06], [.25, 1.10], [.31, 1.16], [.40, .84], [.52, .54], [.68, .46]], handY: [[.06, .16], [.12, .40], [.19, .42], [.25, .04], [.33, -.04], [.44, .06], [.66, -.06]], handZ: [[.06, 1.66], [.12, 1.66], [.19, 1.66], [.25, 1.98], [.33, 1.96], [.44, 1.80], [.66, 1.70]],
      bladeTurn: [[.04, 0], [.60, 0]], bladeLift: [[.04, .4], [.12, 1.1], [.25, 1.45], [.44, 1.2], [.64, -.2]],
      bowX: [[.11, .86], [.18, .84], [.26, .10], [.34, -.06], [.45, .06], [.64, .70]], bowY: [[.11, -.46], [.18, -.48], [.26, -.84], [.34, -.90], [.64, -.28]], bowZ: [[.11, 1.50], [.26, 1.44], [.34, 1.40], [.64, 1.62]],
      bowTurn: [[.11, -.40], [.26, -.80], [.36, -.90], [.64, -.16]], bowLift: [[.11, -.60], [.26, -.66], [.44, -.66], [.64, -.38]], bowRoll: [[.11, .46], [.26, .60], [.44, .56], [.64, .32]],
      leadX: [[.10, .46], [.235, 1.02], [.44, 1.02], [.60, .46]], leadZ: [[.10, 0], [.17, .15], [.235, 0], [.44, 0], [.52, .10], [.60, 0]],
      rearX: [[.21, -.46], [.33, .02], [.45, .02], [.66, -.46]], rearZ: [[.21, 0], [.27, .12], [.33, 0], [.45, 0], [.555, .10], [.66, 0]]
    }
  },
  // The bow itself, backhanded: wound up across him to the far hip, then chest and arm open and the horn at its tip goes through the face.
  whip: {
    strikes: 'bow', shape: 'arc', speed: 26, contact: .28, seconds: .80, eases: .05,
    times: [0, .03, .06, .09, .125, .16, .19, .215, .235, .25, .265, .28, .295, .315, .34, .375, .42, .47, .53, .59, .66, .73, .80],
    keys: {
      x: [[.09, -.08], [.18, -.14], [.21, -.10], [.28, .36], [.34, .46], [.46, .38], [.64, .04]], z: [[.09, 1.16], [.19, 1.10], [.28, 1.18], [.36, 1.22], [.48, 1.18], [.66, 1.26]],
      hips: [[.09, .10], [.19, -.36], [.22, -.34], [.285, .70], [.36, 1.02], [.48, .90], [.66, .56]], chest: [[.09, .20], [.195, -.80], [.225, -.80], [.285, .62], [.36, 1.46], [.48, 1.34], [.68, .86]],
      lean: [[.09, .18], [.20, .26], [.28, .16], [.37, .02], [.50, .08]], bank: [[.20, .08], [.29, -.06], [.38, -.14], [.56, 0]], nod: [[.20, .06], [.30, 0]],
      // The right hand takes the arrow out of the way, back at his hip.
      free: [[.02, 0], [.10, 1], [.58, 1], [.73, 0]], looses: [[.02, 0], [.025, 1], [.74, 1], [.75, 0]], draw: [[.02, .10], [.04, 0], [.75, 0], [.78, .10]],
      handX: [[.10, .30], [.20, .44], [.30, -.10], [.38, -.34], [.50, -.24], [.72, .44]], handY: [[.10, .26], [.20, .30], [.30, .58], [.38, .56], [.50, .50], [.72, -.06]], handZ: [[.10, 1.54], [.20, 1.50], [.30, 1.62], [.38, 1.66], [.50, 1.60], [.72, 1.72]],
      bladeTurn: [[.10, .10], [.30, .50], [.50, .50], [.72, -.10]], bladeLift: [[.10, -.60], [.30, -.50], [.50, -.50], [.72, -.38]],
      bowX: [[.09, .50], [.19, .12], [.225, .14], [.255, .62], [.28, .94], [.315, .78], [.37, .22], [.48, .20], [.68, .68]], bowY: [[.09, -.02], [.19, .34], [.225, .34], [.255, .20], [.28, -.20], [.315, -.68], [.37, -1.00], [.48, -.96], [.68, -.30]],
      bowZ: [[.09, 1.66], [.19, 1.92], [.225, 1.94], [.28, 2.14], [.37, 2.04], [.48, 1.84], [.68, 1.64]],
      // Laid over, the upper limb points wherever he is turned plus a quarter: back to his right, ahead as it lands, and off to his left.
      bowRoll: [[.10, 1.05], [.18, 1.42], [.235, 1.36], [.28, 1.24], [.40, 1.30], [.54, .95], [.70, .32]], bowTurn: [[.09, -.10], [.19, .52], [.225, .58], [.25, -.30], [.28, -1.46], [.315, -2.30], [.37, -2.76], [.47, -2.60], [.60, -.90], [.70, -.12]], bowLift: [[.09, -.20], [.20, -.06], [.40, .05], [.56, -.14], [.70, -.40]],
      leadX: [[.13, .46], [.26, .92], [.46, .92], [.62, .46]], leadZ: [[.13, 0], [.195, .15], [.26, 0], [.46, 0], [.54, .09], [.62, 0]],
      rearX: [[.28, -.46], [.38, -.28], [.48, -.28], [.66, -.46]], rearZ: [[.28, 0], [.33, .06], [.38, 0], [.48, 0], [.57, .06], [.66, 0]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'bow', kit: blow.drawn ? { ...kit, tip: undefined, length: .53, smear: 27 } : kit });

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
const still = { weapon: 'bow', stride: 0, board: [0, 0] };
const posed = (c, sideways = 0) => {
  const j = skeleton(c, sideways);
  return { joints: { ...j, side: j.bow.side }, bow: { ...j.bow, nocked: true } };
};

// Light on his feet. The string is never quite without a pull.
function waiting(count = 16) {
  return { name: 'bow:idle', loop: true, seconds: 2.6, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count;
    return { ...still, ...posed({ ...guard, anchor: .5 * .03 * wave(t, .06), x: .03 * wave(t), z: guard.z - .016 * round(2 * t), hips: guard.hips + .03 * wave(t, .03), chest: guard.chest + .05 * wave(t, .10), lean: guard.lean + .018 * round(2 * (t - .06)), bank: .025 * wave(t, .05),
      bowZ: guard.bowZ - .022 * round(2 * (t - .10)), bowLift: guard.bowLift + .05 * wave(t, .15), bowRoll: guard.bowRoll + .04 * wave(t, .2), draw: guard.draw + .03 * (1 + wave(t, .3)) }, .02 * wave(t)), sway: .06, drift: .02 * wave(t, .1), swirl: 0, loose: {} };
  }) };
}

// Bent forward in long strides, the bow carried level before him with the arrow on it.
function run(count = 12) {
  const { strideLength } = loadSprites();
  return { name: 'bow:run', loop: true, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count, reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .34, swung = late => .22 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return { ...still, ...posed({
      ...guard, x: 0, anchor: 0, stance: .24, leadY: -.22, open: .1, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.25 - .06 * drop(.08), hips: .30 * swing, chest: .46 - .20 * swing, lean: .28 + .05 * drop(.12), bank: .06 * wave(t), nod: .02,
      bowX: .84 + .05 * swing, bowY: -.22, bowZ: 1.74 - .05 * drop(.16), bowTurn: -.16, bowLift: -.34 - .06 * drop(.2), bowRoll: .58 + .06 * wave(t, .1)
    }, .06 * wave(t)), sway: .34 + .08 * drop(.2), drift: .12 * wave(t, .1), swirl: .2 * round(t - .4), loose: shaken(kit.clothes, -.026 * drop(.2)) };
  }) };
}

// Side on as he stands, the kick would turn his knee out over the foot.
const kick = { ...moves.kick, gives: { ...moves.kick.gives, rearKnee: [[.06, 0], [.16, -.5], [.24, -.9], [.36, -.9], [.52, 0]] } };
// And as he goes over from his knees the shin turns faster than two poses can tell.
const falls = deaths['dead:knees'], kneels = { ...falls, times: [...falls.times, .855].sort((a, b) => a - b) };

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`bow:${name}`, blow])), waiting(), run(), ...reactions('bow', 'bow:', { kick, 'dead:knees': kneels })];

module.exports = { samples, blows, guard, kit, kick };
