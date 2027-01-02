// Bare hands: left foot and left fist ahead, the right one at his chin, and nothing in either but the linen round the knuckles. He has no weapon whose weight could
// show, so a blow is all hips: they go first, the chest whips after them and the fist comes last. The other hand always goes home to the jaw.
const { describe, skeleton, kits } = require('./blows.cjs');
const { wardrobe } = require('./weights.cjs');
const { loadSprites } = require('./poses.cjs');
const { samples: reactions } = require('./reactions.cjs');

const guard = {
  x: 0, z: 1.17, hips: .42, chest: .55, lean: .15, bank: 0, nod: .03, fist: 1, edge: 0,
  // The right hand, and the left one by the channels of a shield, so that all that befalls him (reactions.cjs) moves both. `roll` turns a fist inward round
  // its forearm, 0 with the thumb up, and `wing` lifts the elbow out to the side.
  handX: .42, handY: .17, handZ: 2.24, rollR: .2, wingR: 0,
  shieldX: .80, shieldY: -.20, shieldZ: 2.20, rollL: .2, wingL: 0,
  leadX: .42, leadY: -.25, leadZ: 0, rearX: -.48, rearZ: 0, stance: .32, open: 0, rearKnee: .2
};
const loads = () => [];
const right = kits.fists = { guard, clothes: wardrobe.fists, length: 0, smear: 7, loads, tip: j => j.handR }, left = { ...right, tip: j => j.handL };

// A step in with the front foot, the other drawn after it, and back again.
const steps = ({ from, lands, far, drags, leaves, home, rear }) => ({
  leadX: [[from, guard.leadX], [lands, far], [leaves, far], [leaves + .15, guard.leadX]], leadZ: [[from, 0], [(from + lands) / 2, .09], [lands, 0], [leaves, 0], [leaves + .075, .07], [leaves + .15, 0]],
  rearX: [[lands, guard.rearX], [drags, rear], [home - .17, rear], [home, guard.rearX]], rearZ: [[lands, 0], [(lands + drags) / 2, .04], [drags, 0], [home - .17, 0], [home - .085, .06], [home, 0]]
});

const blows = {
  // From where the fist is: no windup to speak of, the shoulder goes along and it is back before he can be hit for it.
  jab: {
    strikes: 'fist', by: 'left', shape: 'thrust', speed: 13, contact: .17, seconds: .50, eases: .04,
    times: [0, .03, .06, .085, .105, .12, .135, .15, .16, .17, .185, .205, .235, .27, .31, .36, .41, .46],
    keys: {
      x: [[.085, -.06], [.17, .30], [.22, .35], [.32, .26]], z: [[.085, 1.13], [.17, 1.13], [.22, 1.10], [.34, 1.14]],
      hips: [[.085, .28], [.17, .62], [.24, .66], [.36, .50]], chest: [[.09, .34], [.17, 1.02], [.22, 1.10], [.33, .74]], lean: [[.085, .09], [.17, .25], [.23, .29], [.35, .18]], nod: [[.09, .05], [.18, 0], [.34, .03]],
      shieldX: [[.085, .62], [.11, .70], [.17, 1.40], [.195, 1.42], [.27, 1.02], [.36, .80]], shieldY: [[.085, -.22], [.17, -.04], [.27, -.16]], shieldZ: [[.085, 2.18], [.17, 2.37], [.20, 2.37], [.30, 2.24]],
      rollL: [[.10, .2], [.17, 1.5], [.21, 1.5], [.32, .3]], wingL: [[.10, 0], [.17, .35], [.30, 0]],
      handX: [[.17, .36], [.30, .38]], handY: [[.17, .10], [.30, .14]], handZ: [[.17, 2.27], [.30, 2.26]],
      ...steps({ from: .05, lands: .155, far: .72, drags: .25, leaves: .30, home: .48, rear: -.26 })
    }
  },
  // Onto the back leg, still for a moment, and then heel, hip and shoulder one after the other behind a straight right.
  cross: {
    strikes: 'fist', by: 'right', shape: 'thrust', speed: 20, contact: .30, seconds: .76, eases: .05,
    times: [0, .04, .08, .12, .16, .195, .22, .24, .255, .27, .285, .30, .315, .335, .36, .40, .45, .51, .57, .63, .70],
    keys: {
      x: [[.13, -.17], [.215, -.16], [.30, .38], [.37, .50], [.48, .44], [.66, .06]], z: [[.13, 1.05], [.215, 1.04], [.30, 1.12], [.37, 1.05], [.50, 1.08]],
      hips: [[.12, .74], [.205, .78], [.285, -.28], [.37, -.52], [.48, -.42], [.66, .30]], chest: [[.14, 1.00], [.225, 1.06], [.30, -.56], [.37, -.96], [.47, -.84], [.66, .36]],
      lean: [[.13, .06], [.215, .05], [.30, .30], [.37, .42], [.48, .34], [.66, .16]], nod: [[.13, .05], [.30, .02], [.38, .06], [.54, .03]], bank: [[.20, .05], [.31, -.05], [.40, -.08], [.56, 0]],
      handX: [[.13, .16], [.225, .09], [.255, .38], [.30, 1.38], [.33, 1.44], [.40, 1.26], [.50, .80], [.64, .44]], handY: [[.13, .32], [.225, .37], [.30, .02], [.36, -.14], [.50, .04], [.64, .17]], handZ: [[.13, 2.20], [.225, 2.18], [.30, 2.38], [.35, 2.32], [.48, 2.20], [.64, 2.22]],
      rollR: [[.225, 0], [.30, 1.5], [.38, 1.65], [.54, .3]], wingR: [[.20, .2], [.30, .5], [.44, .1]],
      shieldX: [[.13, .86], [.225, .88], [.30, .34], [.38, .22], [.50, .34], [.68, .78]], shieldY: [[.13, -.14], [.30, -.30], [.50, -.32], [.68, -.20]], shieldZ: [[.225, 2.24], [.30, 2.26], [.50, 2.26]],
      ...steps({ from: .11, lands: .27, far: .84, drags: .40, leaves: .52, home: .74, rear: -.14 }), rearKnee: [[.22, .2], [.34, -.3], [.50, -.3], [.68, .2]]
    }
  },
  // Coiled over the front leg with the elbow already up, and then all of him turns on that foot and takes the jaw along.
  hook: {
    strikes: 'fist', by: 'left', shape: 'arc', speed: 20, contact: .28, seconds: .76, eases: .05,
    times: [0, .04, .08, .12, .155, .185, .205, .22, .235, .25, .265, .28, .295, .315, .34, .38, .43, .49, .55, .62, .69],
    keys: {
      x: [[.12, .06], [.20, .08], [.28, .36], [.35, .38], [.48, .30], [.66, .04]], z: [[.12, 1.05], [.20, 1.02], [.28, 1.13], [.35, 1.12], [.50, 1.11]],
      hips: [[.12, -.04], [.19, -.08], [.27, .78], [.35, 1.04], [.48, .92], [.66, .46]], chest: [[.13, -.20], [.205, -.26], [.28, .94], [.35, 1.46], [.46, 1.34], [.66, .62]],
      lean: [[.12, .24], [.20, .26], [.28, .16], [.37, .10], [.52, .14]], bank: [[.12, -.14], [.20, -.17], [.29, .03], [.37, .10], [.52, .02]], nod: [[.20, .06], [.29, 0], [.50, .03]],
      shieldX: [[.12, .52], [.205, .42], [.235, .62], [.28, 1.08], [.31, 1.00], [.36, .72], [.46, .62], [.64, .78]], shieldY: [[.12, -.56], [.205, -.64], [.235, -.60], [.28, -.06], [.31, .22], [.36, .44], [.46, .26], [.64, -.18]],
      shieldZ: [[.12, 2.06], [.205, 2.04], [.28, 2.38], [.36, 2.36], [.48, 2.24]], rollL: [[.12, .3], [.28, .5], [.40, .5], [.56, .2]], wingL: [[.10, .3], [.20, 1.0], [.28, 1.3], [.38, 1.1], [.54, 0]],
      handX: [[.20, .48], [.28, .26], [.40, .24], [.60, .42]], handY: [[.20, -.02], [.28, .30], [.40, .32], [.60, .17]], handZ: [[.20, 2.22], [.30, 2.28], [.50, 2.26]],
      ...steps({ from: .08, lands: .20, far: .66, drags: .36, leaves: .50, home: .72, rear: -.28 }), leadY: [[.20, -.25], [.30, -.16], [.50, -.16], [.64, -.25]]
    }
  },
  // Down between his knees with the fist at his hip. What lifts it again are the legs, and it goes on upward long after the chin has.
  upper: {
    strikes: 'fist', by: 'right', shape: 'arc', speed: 22, contact: .38, seconds: 1.00, eases: .05,
    times: [0, .04, .08, .12, .16, .20, .24, .275, .30, .32, .335, .35, .365, .38, .395, .415, .44, .48, .54, .60, .67, .74, .82, .90],
    keys: {
      x: [[.16, -.06], [.28, -.02], [.38, .48], [.46, .52], [.60, .42], [.84, .04]], z: [[.16, .88], [.285, .83], [.38, 1.20], [.45, 1.34], [.56, 1.28], [.76, 1.12]],
      hips: [[.15, .78], [.275, .86], [.37, -.10], [.45, -.34], [.60, -.26], [.84, .34]], chest: [[.17, .94], [.29, 1.02], [.38, -.16], [.46, -.58], [.60, -.48], [.84, .44]],
      lean: [[.16, .44], [.285, .48], [.38, .08], [.46, -.20], [.58, -.10], [.78, .16]], bank: [[.18, .16], [.285, .20], [.38, 0], [.47, -.10], [.64, 0]], nod: [[.16, .08], [.29, .10], [.40, -.06], [.56, -.04], [.76, .03]],
      handX: [[.16, .26], [.285, .12], [.325, .44], [.38, 1.00], [.41, .98], [.47, .82], [.58, .74], [.78, .46]], handY: [[.16, .40], [.285, .46], [.38, .06], [.47, -.08], [.60, -.04], [.80, .16]], handZ: [[.16, 1.52], [.285, 1.34], [.325, 1.50], [.38, 2.16], [.41, 2.56], [.47, 2.94], [.56, 2.84], [.78, 2.28]],
      rollR: [[.16, -.6], [.30, -1.1], [.38, -1.5], [.54, -1.4], [.76, .1]], wingR: [[.16, 0], [.80, 0]],
      shieldX: [[.16, .66], [.285, .68], [.38, .30], [.47, .24], [.60, .34], [.84, .78]], shieldY: [[.285, -.16], [.38, -.34], [.60, -.34], [.84, -.2]], shieldZ: [[.16, 1.96], [.285, 1.92], [.38, 2.16], [.47, 2.34], [.60, 2.32], [.82, 2.20]],
      ...steps({ from: .16, lands: .33, far: .90, drags: .48, leaves: .68, home: .96, rear: -.16 })
    }
  },
  // Under his guard: the head goes off the line to the left, the knees bend as far as they have to, and the right comes round into the short ribs.
  body: {
    strikes: 'fist', by: 'right', shape: 'arc', speed: 21, contact: .30, seconds: .80, eases: .05,
    times: [0, .04, .08, .12, .16, .195, .22, .24, .255, .27, .285, .30, .315, .335, .365, .41, .46, .52, .59, .66, .73],
    keys: {
      x: [[.13, 0], [.215, .02], [.30, .48], [.37, .54], [.50, .44], [.70, .04]], z: [[.13, .96], [.215, .90], [.30, .92], [.38, .90], [.52, .98], [.68, 1.12]],
      hips: [[.13, .76], [.205, .82], [.285, -.16], [.37, -.44], [.50, -.36], [.70, .34]], chest: [[.14, .94], [.225, 1.00], [.30, -.34], [.37, -.88], [.48, -.78], [.70, .42]],
      lean: [[.13, .32], [.215, .36], [.30, .48], [.38, .54], [.52, .42], [.70, .18]], bank: [[.13, -.18], [.215, -.28], [.30, -.24], [.40, -.20], [.60, 0]], nod: [[.15, .06], [.32, 0], [.56, .04]],
      handX: [[.13, .24], [.225, .12], [.255, .36], [.30, 1.14], [.33, 1.20], [.38, 1.02], [.50, .70], [.68, .44]], handY: [[.13, .50], [.225, .62], [.255, .66], [.30, .16], [.34, -.12], [.40, -.26], [.52, -.06], [.68, .16]], handZ: [[.13, 1.74], [.225, 1.58], [.30, 1.56], [.38, 1.58], [.52, 1.86], [.68, 2.18]],
      rollR: [[.20, .1], [.30, .4], [.40, .5], [.58, .2]], wingR: [[.13, .2], [.225, .7], [.30, .8], [.42, .4], [.56, 0]],
      shieldX: [[.215, .74], [.30, .40], [.40, .32], [.54, .42], [.72, .78]], shieldY: [[.215, -.24], [.30, -.44], [.54, -.40], [.72, -.2]], shieldZ: [[.13, 2.06], [.215, 2.02], [.30, 2.02], [.54, 2.06], [.70, 2.18]],
      ...steps({ from: .11, lands: .26, far: .90, drags: .40, leaves: .54, home: .78, rear: -.18 })
    }
  },
  // Everything he has: reared up on the back leg with the fist behind his head, he hangs there, falls into the step and brings it down over the top. It carries him
  // on past the other man, and he has to catch himself.
  overhand: {
    strikes: 'fist', by: 'right', shape: 'arc', speed: 31, contact: .46, seconds: 1.20, eases: .05,
    times: [0, .05, .10, .15, .20, .25, .30, .34, .37, .395, .415, .43, .445, .46, .475, .495, .52, .56, .61, .68, .76, .84, .92, 1.00, 1.10],
    keys: {
      x: [[.18, -.28], [.35, -.26], [.46, .44], [.54, .62], [.70, .56], [1.00, .06]], z: [[.18, 1.16], [.34, 1.21], [.46, 1.04], [.54, .88], [.70, .92], [.96, 1.12]],
      hips: [[.18, .82], [.34, .92], [.445, -.14], [.54, -.52], [.72, -.44], [1.00, .32]], chest: [[.20, 1.24], [.36, 1.34], [.46, -.26], [.54, -.98], [.72, -.88], [1.00, .40]],
      lean: [[.18, -.16], [.35, -.22], [.46, .40], [.55, .78], [.70, .68], [.96, .22]], bank: [[.20, .12], [.35, .14], [.46, -.06], [.56, -.16], [.80, 0]], nod: [[.20, -.02], [.46, .06], [.56, .10], [.80, .04]],
      handX: [[.18, .04], [.36, -.14], [.41, .20], [.46, 1.16], [.49, 1.22], [.55, .94], [.70, .74], [.96, .46]], handY: [[.18, .52], [.36, .60], [.41, .48], [.46, .04], [.54, -.30], [.70, -.22], [.96, .14]], handZ: [[.18, 2.32], [.36, 2.46], [.41, 2.74], [.46, 2.54], [.50, 2.10], [.56, 1.58], [.70, 1.66], [.96, 2.16]],
      rollR: [[.20, .2], [.38, .4], [.46, 1.2], [.60, 1.3], [.86, .3]], wingR: [[.16, .4], [.36, .75], [.46, .8], [.60, .3], [.76, 0]],
      shieldX: [[.18, .92], [.35, .98], [.46, .42], [.56, .34], [.72, .40], [1.00, .78]], shieldY: [[.35, -.12], [.46, -.42], [.72, -.46], [1.00, -.2]], shieldZ: [[.18, 2.20], [.35, 2.22], [.46, 1.92], [.56, 1.46], [.72, 1.60], [1.00, 2.20]],
      leadX: [[.06, .42], [.18, .30], [.33, .30], [.445, 1.00], [.78, 1.00], [.96, .42]], leadZ: [[.06, 0], [.12, .05], [.18, 0], [.31, 0], [.39, .20], [.445, 0], [.78, 0], [.87, .09], [.96, 0]],
      rearX: [[.46, -.48], [.62, .02], [.86, .02], [1.10, -.48]], rearZ: [[.44, 0], [.53, .10], [.62, 0], [.86, 0], [.98, .09], [1.10, 0]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'fists', kit: blow.by === 'left' ? left : right });

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
const still = { weapon: 'fists', stride: 0, board: [0, 0] };
const posed = (c, sideways = 0) => ({ joints: { ...skeleton(c, sideways), side: [0, 0, 1] } });

// Never quite still: twice as quick in the knees as in the shoulders, and the front hand feeling for the distance.
function waiting(count = 16) {
  return { name: 'fists:idle', loop: true, seconds: 1.7, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count, deep = late => round(2 * (t - late));
    return { ...still, ...posed({ ...guard, anchor: .6 * .045 * wave(t, .05), x: .045 * wave(t), z: guard.z - .024 * deep(0), hips: guard.hips + .04 * wave(t, .03), chest: guard.chest + .07 * wave(t, .10), lean: guard.lean + .02 * deep(.06), bank: .035 * wave(t, .05),
      handX: guard.handX + .02 * wave(t, .2), handZ: guard.handZ - .026 * deep(.10), shieldX: guard.shieldX + .05 * wave(t, .16), shieldY: guard.shieldY + .02 * wave(t, .3), shieldZ: guard.shieldZ - .032 * deep(.14) }, .02 * wave(t)), sway: .06, drift: .02 * wave(t, .1), swirl: 0, loose: {} };
  }) };
}

// A sprinter's arms, fists and all: each goes with the other side's leg.
function run(count = 12) {
  const { strideLength } = loadSprites();
  return { name: 'fists:run', loop: true, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count, reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .34, swung = late => .22 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return { ...still, ...posed({
      ...guard, x: 0, anchor: 0, stance: .24, leadY: -.22, open: .1, rearKnee: 0, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.22 - .06 * drop(.08), hips: .30 * swing, chest: .06 - .34 * swing, lean: .30 + .05 * drop(.12), bank: .06 * wave(t), nod: .02,
      handX: .44 + .34 * swing, handY: .30 - .10 * swing, handZ: 1.84 + .20 * swing, rollR: .1, shieldX: .46 - .34 * swing, shieldY: -.30 - .10 * swing, shieldZ: 1.84 - .20 * swing, rollL: .1
    }, .06 * wave(t)), sway: .34 + .08 * drop(.2), drift: .12 * wave(t, .1), swirl: .2 * round(t - .4), loose: {} };
  }) };
}

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`fists:${name}`, blow])), waiting(), run(), ...reactions('fists', 'fists:')];

module.exports = { samples, blows, guard };
