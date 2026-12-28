// Astrid, the shieldmaiden: how she stands and moves with axe and round shield, and what hangs from her while she does.
const { skeleton, way, kits, describe } = require('./blows.cjs');
const { hang, breeze } = require('./cloth.cjs');
const { held, wardrobe, STEP } = require('./weights.cjs');
const { shaken } = require('./flail.cjs');
const { moves } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');

// The shield wall: low on two bent legs, the shield before her, the axe drawn back at the height of her
// shoulder, edge up, where seven of the eight sides show the whole of it. The line
// between her feet is about 19 degrees off the way she faces, between two of the eight sides she is baked from, so that in
// none of them one leg stands right behind the other. (At 45 degrees, as the men have it, two of the eight hide a leg.)
const guard = {
  x: 0, z: 1.20, hips: .34, chest: .56, lean: .10, bank: 0, nod: .02,
  handTurn: 2.05, handLift: -.22, reach: .74, bladeTurn: 2.50, bladeLift: .72, edge: 0,
  shieldX: .64, shieldY: -.40, shieldZ: 1.68, shieldTurn: -.10, shieldTilt: 0,
  leadX: .72, leadY: -.30, leadZ: 0, rearX: -.76, stance: .32, rearZ: 0, open: 1.3, rearKnee: 0
};
const LENGTH = .52, HANGS = ['cloak', 'braid', 'skirt'];

const kit = kits.axe = {
  guard, clothes: wardrobe.axe, length: LENGTH, smear: 34, face: [.55, .10, .83],
  loads: j => [[held.axe, [0, 1, 2].map(i => j.handR[i] + j.aim[i] * .45)], [held.round, j.handL]],
  drape: track => hang(track, HANGS)
};

// Turns past the pole: where a weapon goes over her head its lift runs on beyond a right angle (`over` is the guard told that
// way), so that it takes the straight way over and never swings round the side. From down there it is dragged back past her
// knee, once round.
const TURN = 2 * Math.PI, over = { hand: [guard.handTurn - Math.PI, Math.PI - guard.handLift], blade: [guard.bladeTurn - Math.PI, Math.PI - guard.bladeLift] };

// Told in the form of flail.cjs. The victims stand 2.6 (cleave), 2.3 (backhand), 2.6 (hook), 2.2 (bash) and 2.1 (kick) ahead.
const blows = {
  // Up on her back leg with the front knee drawn high, the axe hanging down behind her head. She stamps, the hips go round under
  // it, and trunk, arm and iron come down after them, through him and on until she sits in the front knee.
  cleave: {
    strikes: 'axe', contact: .58, seconds: 1.22,
    times: [0, .06, .12, .18, .25, .33, .41, .47, .505, .53, .55, .565, .58, .60, .625, .66, .71, .78, .86, .94, 1.01, 1.08, 1.14, 1.18, 1.22],
    keys: {
      x: [[.09, .06], [.32, -.36], [.46, -.32], [.58, .52], [.67, .70], [.86, .66], [1.04, .16]],
      z: [[.09, 1.02], [.32, 1.27], [.46, 1.30], [.58, .88], [.67, .78], [.86, .82], [1.04, 1.08]],
      hips: [[.12, .60], [.32, 1.05], [.445, 1.08], [.555, -.35], [.67, -.60], [.86, -.52]],
      chest: [[.16, 1.05], [.36, 1.52], [.48, 1.58], [.585, .02], [.68, -.80], [.86, -.74]],
      lean: [[.09, .26], [.32, -.26], [.48, -.36], [.585, .46], [.675, .66], [.86, .60], [1.04, .26]],
      bank: [[.34, -.14], [.48, -.16], [.60, .10], [.69, .14], [.90, .08]],
      nod: [[.34, -.06], [.48, -.08], [.60, .06], [.70, .12], [.90, .06]],
      handTurn: [[0, over.hand[0]], [.16, -.95], [.36, -.50], [.48, -.46], [.585, -.02], [.68, -.42], [.86, -.46], [1.03, -.90], [1.22, over.hand[0]]],
      handLift: [[0, over.hand[1]], [.12, 3.55], [.36, 2.36], [.49, 2.28], [.545, 1.25], [.585, .14], [.665, -.78], [.86, -.84], [1.04, -1.95], [1.22, over.hand[1] - TURN]],
      reach: [[.14, .86], [.36, .78], [.49, .74], [.58, .97], [.68, .94], [.86, .88], [1.03, .92]],
      bladeTurn: [[0, over.blade[0]], [.20, -.50], [.38, -.22], [.58, -.10], [.68, -.62], [.88, -.70], [1.06, -.60], [1.22, over.blade[0]]],
      bladeLift: [[0, over.blade[1]], [.14, 2.60], [.30, 2.30], [.44, 2.30], [.50, 3.10], [.548, 2.10], [.585, .34], [.665, -.50], [.80, -.40], [.90, -.42], [1.05, -1.55], [1.22, over.blade[1] - TURN]],
      edge: [[.44, 0], [.52, 1], [.72, 1], [.90, 0]],
      shieldX: [[.14, .70], [.34, 1.16], [.48, 1.14], [.59, .34], [.69, -.18], [.86, -.14], [1.06, .56]],
      shieldY: [[.14, -.34], [.34, -.16], [.48, -.20], [.59, -.72], [.69, -.88], [.86, -.86]],
      shieldZ: [[.10, 1.52], [.34, 1.96], [.48, 1.98], [.60, 1.40], [.70, 1.22], [.86, 1.16], [1.06, 1.52]],
      shieldTurn: [[.34, -.12], [.48, -.08], [.60, .60], [.70, 1.15], [.86, 1.10]],
      shieldTilt: [[.34, -.12], [.48, -.10], [.62, .14], [.72, -.10], [.90, .06]],
      leadX: [[.09, .72], [.20, .52], [.33, .30], [.47, .34], [.545, 1.36], [.89, 1.36], [1.05, .72]],
      leadY: [[.09, -.30], [.33, -.20], [.47, -.20], [.545, -.32]],
      leadZ: [[.09, 0], [.20, .34], [.33, .60], [.46, .64], [.545, 0], [.89, 0], [.97, .16], [1.05, 0]],
      rearX: [[.52, -.76], [.68, -.58], [.96, -.58], [1.12, -.76]],
      rearZ: [[.54, 0], [.61, .10], [.68, .05], [.90, .04], [1.0, 0], [1.06, .08], [1.12, 0]],
      open: [[.09, 1.3], [.32, .55], [.47, .45], [.56, .35], [.88, .35], [1.08, 1.3]]
    }
  },
  // Coiled over the front leg with the axe at her other hip and the shield over it. The legs push her up, the hips open and
  // the axe is torn up across him until she stands tall with her chest wide open.
  backhand: {
    strikes: 'axe', contact: .31, seconds: .86,
    times: [0, .04, .08, .125, .17, .21, .235, .26, .28, .295, .31, .325, .345, .37, .41, .46, .52, .59, .66, .73, .80],
    keys: {
      x: [[.14, .04], [.21, .08], [.31, .56], [.40, .64], [.52, .60], [.72, .10]],
      z: [[.13, .94], [.205, .90], [.31, 1.14], [.40, 1.27], [.52, 1.24], [.72, 1.10]],
      hips: [[.13, -.62], [.20, -.68], [.285, .45], [.40, .92], [.54, .84]],
      chest: [[.14, -1.12], [.215, -1.22], [.315, .22], [.41, .92], [.54, .86]],
      lean: [[.14, .42], [.215, .45], [.315, .06], [.42, -.30], [.54, -.24], [.72, .12]],
      bank: [[.14, .12], [.22, .14], [.32, -.08], [.42, -.16], [.56, -.10]],
      nod: [[.14, .10], [.32, 0], [.42, -.04]],
      handTurn: [[.13, -1.22], [.215, -1.32], [.272, -1.08], [.31, .02], [.36, 1.02], [.43, 1.70], [.55, 1.74], [.70, 1.95]],
      handLift: [[.13, -.60], [.215, -.66], [.31, -.06], [.37, .52], [.44, .92], [.55, .84], [.70, .10]],
      reach: [[.13, .90], [.215, .92], [.31, .97], [.42, .97], [.56, .90]],
      bladeTurn: [[.13, -1.75], [.22, -1.95], [.276, -1.72], [.31, -.10], [.36, .95], [.44, 1.90], [.56, 1.95], [.72, 2.4]],
      bladeLift: [[.13, -.30], [.22, -.35], [.27, -.12], [.31, .06], [.37, .55], [.45, .92], [.56, .80]],
      edge: [[.18, 0], [.25, 1], [.42, 1], [.60, 0]],
      shieldX: [[.13, .47], [.21, .45], [.31, .20], [.42, -.16], [.54, -.12], [.72, .50]],
      shieldY: [[.13, -.16], [.21, -.14], [.31, -.70], [.42, -1.08], [.54, -1.04], [.72, -.46]],
      shieldZ: [[.13, 1.60], [.21, 1.56], [.31, 1.62], [.42, 1.72], [.54, 1.66], [.72, 1.62]],
      shieldTurn: [[.13, -.55], [.21, -.60], [.31, .50], [.43, 1.35], [.55, 1.25], [.72, .20]],
      shieldTilt: [[.13, .16], [.31, -.15], [.43, .22], [.56, .05]],
      leadX: [[.05, .72], [.12, .84], [.19, .84], [.285, 1.16], [.56, 1.16], [.72, .72]],
      leadZ: [[.05, 0], [.085, .10], [.12, 0], [.19, 0], [.24, .12], [.285, 0], [.56, 0], [.64, .12], [.72, 0]],
      rearX: [[.20, -.76], [.35, -.36], [.58, -.36], [.78, -.76]],
      rearZ: [[.19, 0], [.26, .24], [.35, .06], [.56, .05], [.68, .12], [.78, 0]],
      open: [[.14, .8], [.30, .4], [.55, .4], [.74, 1.3]]
    }
  },
  // Low, the axe stretched out behind her. A long step, the arm reaches out round him and the beard bites behind rim or neck;
  // then the hips go back against it, the arm is pulled straight, and he comes along.
  hook: {
    strikes: 'axe', contact: .40, seconds: 1.14,
    times: [0, .05, .10, .155, .21, .265, .30, .33, .355, .38, .40, .43, .46, .49, .52, .555, .60, .66, .74, .83, .92, 1.0, 1.08],
    keys: {
      x: [[.16, -.34], [.26, -.32], [.39, .66], [.45, .66], [.56, -.34], [.74, -.42], [.96, -.06]],
      z: [[.15, .96], [.26, .92], [.39, 1.13], [.45, 1.12], [.56, .90], [.66, .82], [.78, .82], [.96, 1.08]],
      hips: [[.15, .85], [.25, .90], [.375, -.50], [.44, -.58], [.53, .70], [.74, .92]],
      chest: [[.16, 1.42], [.27, 1.50], [.395, -.72], [.46, -.78], [.58, .95], [.74, 1.30], [.86, 1.20]],
      lean: [[.16, .34], [.26, .36], [.395, .46], [.45, .46], [.575, -.40], [.68, -.55], [.76, -.52], [.94, .02]],
      bank: [[.18, .06], [.40, .10], [.58, -.10], [.76, -.12]],
      nod: [[.26, .02], [.40, -.06], [.46, -.06], [.60, .10], [.80, .06]],
      handTurn: [[.16, 2.72], [.275, 2.86], [.345, 1.35], [.395, .08], [.46, .04], [.58, .55], [.74, 1.25], [.90, 1.7]],
      handLift: [[.16, -.12], [.275, -.10], [.345, .26], [.40, .32], [.46, .30], [.58, .02], [.68, -.05], [.78, -.12], [.92, -.32]],
      reach: [[.16, .96], [.30, .97], [.40, .975], [.53, .975], [.66, .74], [.78, .72]],
      bladeTurn: [[.16, 2.75], [.285, 2.95], [.352, 1.75], [.398, .04], [.46, -.04], [.60, .10], [.78, .42], [.94, 1.6]],
      bladeLift: [[.16, -.02], [.29, .02], [.40, .02], [.46, .02], [.57, .30], [.66, .90], [.80, .86]],
      edge: [[.24, 0], [.32, 1], [.39, 1], [.43, 0]],
      shieldX: [[.16, 1.02], [.26, 1.02], [.395, .06], [.46, .02], [.58, .84], [.74, 1.02], [.94, .72]],
      shieldY: [[.16, -.22], [.26, -.22], [.395, -.84], [.46, -.84], [.58, -.36], [.74, -.22]],
      shieldZ: [[.15, 1.46], [.26, 1.44], [.395, 1.22], [.46, 1.22], [.60, 1.52], [.74, 1.50]],
      shieldTurn: [[.16, -.10], [.27, -.10], [.40, 1.10], [.46, 1.10], [.60, .10]],
      shieldTilt: [[.27, 0], [.40, .16], [.60, -.16], [.76, 0]],
      leadX: [[.16, .72], [.26, .80], [.375, 1.44], [.47, 1.44], [.59, .72], [.82, .72], [.98, .72]],
      leadZ: [[.18, 0], [.28, .22], [.375, 0], [.47, 0], [.53, .10], [.59, 0]],
      rearX: [[.05, -.76], [.14, -.92], [.30, -.92], [.40, -.24], [.46, -.24], [.56, -1.12], [.88, -1.12], [1.06, -.76]],
      rearZ: [[.05, 0], [.095, .10], [.14, 0], [.30, 0], [.35, .20], [.40, .06], [.46, .06], [.51, .30], [.56, 0], [.90, 0], [.98, .10], [1.06, 0]],
      open: [[.16, 1.2], [.38, .4], [.47, .4], [.60, .9], [.90, 1.3]]
    }
  },
  // Rolled up small behind the shield on her back leg, then all of her behind the boss, from the heel to the shoulder in one line.
  bash: {
    strikes: 'round', contact: .33, seconds: .88,
    times: [0, .04, .08, .12, .165, .21, .24, .265, .285, .30, .315, .33, .345, .365, .395, .44, .50, .56, .62, .69, .76, .82],
    keys: {
      x: [[.14, -.50], [.25, -.46], [.335, .80], [.37, .86], [.52, .82], [.72, .14]],
      z: [[.14, .92], [.245, .88], [.33, 1.00], [.38, .92], [.52, .94], [.72, 1.10]],
      hips: [[.14, -.40], [.22, -.45], [.31, .85], [.38, 1.05], [.52, .95]],
      chest: [[.14, -.58], [.25, -.65], [.338, 1.20], [.38, 1.46], [.52, 1.34]],
      lean: [[.14, .46], [.23, .50], [.33, .66], [.355, .54], [.40, .74], [.52, .62], [.72, .16]],
      bank: [[.16, .06], [.34, -.10], [.54, -.06]],
      nod: [[.15, .10], [.31, .02], [.345, .16], [.44, .06]],
      handTurn: [[.14, 1.55], [.23, 1.50], [.33, 2.60], [.40, 3.00], [.54, 2.90]],
      handLift: [[.14, -.85], [.23, -.88], [.33, -.62], [.40, -.58], [.54, -.60]],
      reach: [[.14, .72], [.23, .70], [.35, .78], [.54, .76]],
      bladeTurn: [[.14, 1.90], [.23, 1.80], [.34, 2.55], [.43, 3.05], [.56, 2.95]],
      bladeLift: [[.14, .10], [.23, .05], [.34, -.55], [.43, -.62], [.56, -.48]],
      shieldX: [[.14, .14], [.26, .10], [.335, 1.26], [.355, 1.12], [.39, 1.22], [.52, 1.14], [.72, .72]],
      shieldY: [[.14, -.54], [.24, -.55], [.33, -.10], [.40, -.06], [.54, -.12]],
      shieldZ: [[.14, 1.40], [.225, 1.36], [.33, 1.66], [.40, 1.62], [.54, 1.56]],
      shieldTurn: [[.14, -.20], [.225, -.22], [.33, -.34], [.40, -.42], [.54, -.30]],
      shieldTilt: [[.14, .20], [.22, .26], [.33, -.14], [.352, .12], [.40, -.10], [.54, .04]],
      leadX: [[.05, .72], [.13, .60], [.20, .62], [.315, 1.46], [.56, 1.46], [.72, .72]],
      leadZ: [[.05, 0], [.09, .08], [.13, 0], [.19, 0], [.26, .20], [.315, 0], [.56, 0], [.64, .13], [.72, 0]],
      rearX: [[.05, -.76], [.12, -.90], [.26, -.90], [.38, -.56], [.58, -.56], [.78, -.76]],
      rearZ: [[.05, 0], [.085, .08], [.12, 0], [.26, 0], [.32, .12], [.39, .06], [.56, .05], [.68, .12], [.78, 0]],
      open: [[.14, 1.2], [.31, .4], [.56, .4], [.76, 1.3]]
    }
  },
  // The knee comes up to her chest, the shield drops out of the way, and the hip turns over and shoves the sole through him.
  kick: {
    strikes: 'foot', contact: .34, seconds: .94,
    times: [0, .04, .08, .12, .16, .20, .24, .27, .29, .31, .325, .34, .36, .39, .43, .48, .53, .58, .64, .71, .79, .87],
    keys: {
      x: [[.08, .10], [.18, .24], [.25, .22], [.34, .56], [.42, .54], [.58, .34], [.80, .02]],
      z: [[.08, 1.02], [.19, 1.22], [.25, 1.22], [.34, 1.44], [.43, 1.42], [.58, 1.02]],
      hips: [[.08, .50], [.19, -.10], [.25, -.05], [.335, -1.25], [.43, -1.20], [.58, -.20]],
      chest: [[.09, .74], [.20, .70], [.26, .72], [.34, .30], [.44, .34], [.60, .45]],
      lean: [[.08, .26], [.19, .24], [.255, .28], [.34, -.62], [.43, -.58], [.58, .36], [.78, .14]],
      bank: [[.18, -.06], [.34, -.14], [.44, -.12], [.60, .06]],
      nod: [[.18, .10], [.26, .12], [.34, .12], [.46, .08], [.60, .10]],
      handTurn: [[.09, 2.2], [.24, 1.50], [.34, 2.30], [.45, 2.25]],
      handLift: [[.09, -.50], [.24, -.35], [.34, .10], [.45, .05], [.62, -.45]],
      reach: [[.24, .64], [.35, .65], [.46, .65]],
      bladeTurn: [[.10, 2.6], [.25, 1.90], [.36, 2.55], [.48, 2.6]],
      bladeLift: [[.10, .80], [.25, 1.15], [.36, 1.20], [.48, 1.15], [.64, .80]],
      shieldX: [[.10, .66], [.24, .60], [.34, -.42], [.45, -.40], [.62, .60]],
      shieldY: [[.10, -.36], [.24, -.34], [.34, -.98], [.45, -.96], [.62, -.46]],
      shieldZ: [[.10, 1.56], [.24, 1.70], [.34, 1.30], [.45, 1.26], [.62, 1.48]],
      shieldTurn: [[.24, -.05], [.34, 1.05], [.45, 1.0], [.62, .15]],
      shieldTilt: [[.24, .10], [.35, -.10], [.48, .12]],
      leadX: [[.04, .72], [.90, .72]],
      rearX: [[.05, -.76], [.13, -.10], [.20, .56], [.255, .58], [.30, 1.25], [.335, 2.15], [.42, 2.13], [.48, 1.24], [.60, .16], [.70, .16], [.84, -.76]],
      rearZ: [[.05, 0], [.13, .46], [.20, .92], [.255, .96], [.30, 1.40], [.335, 1.85], [.42, 1.80], [.48, 1.15], [.60, 0], [.70, 0], [.77, .12], [.84, 0]],
      stance: [[.06, .32], [.20, .16], [.34, .10], [.46, .12], [.62, .36], [.84, .32]], rearKnee: [[.10, 0], [.24, -1.3], [.31, -2.6], [.43, -2.6], [.60, 0]],
      open: [[.08, 1.0], [.18, .10], [.50, .10], [.70, 1.0]]
    }
  }
};

// What she catches on. She sees it coming: the shield is on its way up as the blow is on its way down, and it is still going out to
// meet the blade when they touch, at `contact`. How far it is driven back is up to what hits it (live-weight.js), so
// here it only stands, and is let go.
const guards = {
  // Against a cut: out to the side it comes from, turned to it, with her shoulder and her front knee behind the wood.
  brace: {
    contact: .14, seconds: .56, eases: .03, times: [0, .025, .05, .08, .11, .14, .165, .20, .26, .34, .42, .49],
    keys: {
      x: [[.05, -.08], [.17, .10], [.24, .07], [.36, .06]], z: [[.07, 1.04], [.15, 1.00], [.21, .94], [.36, .98]], hips: [[.05, .36], [.16, .56], [.36, .54]], chest: [[.05, .52], [.16, .86], [.36, .82]],
      lean: [[.06, .10], [.16, .24], [.36, .20]], bank: [[.15, -.05], [.36, -.04]], nod: [[.06, .10], [.15, .13], [.36, .08]],
      handTurn: [[.12, 2.35], [.36, 2.30]], handLift: [[.12, .05], [.36, .05]], reach: [[.12, .66], [.36, .66]], bladeTurn: [[.12, 2.3], [.36, 2.3]], bladeLift: [[.10, 1.25], [.36, 1.35]],
      shieldX: [[.06, .50], [.105, .56], [.165, .80], [.36, .72]], shieldY: [[.06, -.72], [.12, -.94], [.36, -.92]], shieldZ: [[.06, 2.02], [.12, 2.12], [.36, 2.08]], shieldTurn: [[.07, .10], [.13, .34], [.36, .30]], shieldTilt: [[.06, -.14], [.13, -.20], [.36, -.14]],
      leadX: [[.02, .72], [.12, .90], [.38, .90], [.50, .72]], leadZ: [[.02, 0], [.07, .07], [.12, 0], [.38, 0], [.44, .05], [.50, 0]], open: [[.36, 1.4]]
    }
  },
  // Against a point: high on the outside, leaned back to send it up and past her, and then the shield sweeps it farther out.
  'brace:deflect': {
    contact: .14, seconds: .58, eases: .03, times: [0, .025, .05, .08, .11, .14, .17, .21, .27, .35, .43, .47, .51],
    keys: {
      x: [[.06, -.16], [.16, -.02], [.26, -.08], [.38, -.08]], z: [[.07, 1.08], [.15, 1.04], [.38, 1.00]], hips: [[.07, .50], [.17, .70], [.38, .70]], chest: [[.06, .60], [.15, .92], [.26, 1.20], [.38, 1.10]],
      lean: [[.07, .02], [.16, .14], [.38, .10]], bank: [[.16, .05], [.38, .06]], nod: [[.10, .04], [.38, .02]],
      handTurn: [[.12, 2.55], [.38, 2.55]], handLift: [[.12, -.15], [.38, -.15]], reach: [[.12, .66], [.38, .66]], bladeTurn: [[.12, 2.8], [.38, 2.8]], bladeLift: [[.14, 1.15], [.38, 1.20]],
      shieldX: [[.06, .62], [.105, .70], [.165, .92], [.26, .88], [.38, .86]], shieldY: [[.06, -.64], [.12, -.82], [.17, -.84], [.27, -.98], [.38, -.94]], shieldZ: [[.06, 2.06], [.12, 2.24], [.17, 2.28], [.38, 2.22]], shieldTurn: [[.07, -.20], [.15, -.22], [.27, .10], [.38, .06]], shieldTilt: [[.06, -.20], [.13, -.34], [.38, -.30]],
      leadX: [[.02, .72], [.12, .88], [.40, .88], [.52, .72]], leadZ: [[.02, 0], [.07, .06], [.12, 0], [.40, 0], [.46, .05], [.52, 0]]
    }
  },
  // Against what falls on her: a roof, pushed up into it from bent legs with her feet wide, and then the legs take the weight.
  'brace:high': {
    contact: .14, seconds: .62, eases: .03, times: [0, .025, .05, .08, .11, .14, .165, .195, .24, .31, .39, .47, .55],
    keys: {
      x: [[.06, .02], [.15, .02], [.22, -.05], [.40, -.02]], z: [[.07, .94], [.145, 1.04], [.205, .76], [.29, .84], [.40, .90]], hips: [[.06, .50], [.40, .50]], chest: [[.06, .74], [.15, .80], [.40, .78]],
      lean: [[.06, .20], [.145, .14], [.21, .30], [.40, .22]], bank: [[.12, .06], [.21, .10], [.40, .08]], nod: [[.05, .10], [.21, .20], [.40, .12]],
      handTurn: [[.08, 1.75], [.40, 1.8]], handLift: [[.08, -.75], [.40, -.75]], reach: [[.08, .92], [.40, .90]], bladeTurn: [[.08, 2.3], [.40, 2.3]], bladeLift: [[.08, -.10], [.21, -.42], [.40, -.30]],
      shieldX: [[.06, .56], [.15, .48], [.40, .50], [.48, .80]], shieldY: [[.06, -.32], [.15, -.38], [.40, -.34]], shieldZ: [[.05, 2.20], [.10, 2.38], [.155, 2.60], [.21, 2.34], [.29, 2.40], [.40, 2.40], [.49, 2.06]], shieldTurn: [[.06, -.18], [.40, -.18]], shieldTilt: [[.05, -.70], [.10, -1.05], [.40, -1.02], [.49, -.50]],
      leadX: [[.02, .72], [.11, .90], [.42, .90], [.55, .72]], leadZ: [[.02, 0], [.065, .05], [.11, 0], [.42, 0], [.49, .05], [.55, 0]], rearX: [[.40, -.76]]
    }
  }
};
// Hit, she bends in hips and knees where the men give way in the back: under fur and cloak a back bent double is only a ball.
// Where a move `stays`, the next goes on from its last pose, so that is left alone.
const bends = (name, back, legs) => {
  const { gives, stays } = moves[name], less = (track, share) => track.map(([time, by, spot], i) => [time, spot || stays && i === track.length - 1 ? by : by * share, spot]);
  return { [name]: { ...moves[name], gives: { ...gives, lean: less(gives.lean, back), z: less(gives.z, legs) } } };
};
const wounds = {
  ...bends('hurt:fold', .74, 1.3), ...bends('hurt:turn', .80, 1.2), ...bends('hurt:rock', .72, 1.1), ...bends('hurt:drag', .80, 1.1), ...bends('hurt:knee', .75, 1), ...bends('reel', .78, 1)
};

for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'axe', kit, shape: blow.shape ?? 'arc' });

/** A loop's poses, with cloth that has gone round often enough to have forgotten how it started. `channels(t)` for t from 0 to 1
 * gives the pose, and perhaps how far aside the hips are; `wind` as in cloth.cjs, `who` holds the weapon and `hangs` is what she wears. */
function cycle(name, seconds, count, channels, { wind, dress = () => ({}), who = 'axe', hangs = HANGS } = {}) {
  const steps = Math.round(seconds / STEP), turns = 4, pose = t => skeleton(...[channels(t)].flat());
  const once = Array.from({ length: steps }, (_, i) => ({ j: pose(i / steps) }));
  const cloth = hang(Array.from({ length: turns }, () => once).flat(), hangs, { wind }).slice(-steps);
  return {
    name, loop: true, poses: Array.from({ length: count }, (_, i) => {
      const t = i / count, c = [channels(t)].flat()[0];
      return { joints: { ...pose(t), side: kits[who].face }, sway: .06, drift: 0, swirl: 0, stride: 0, loose: {}, board: [c.shieldTurn, c.shieldTilt], weapon: who, cloth: cloth[Math.round(t * steps)], ...dress(t) };
    })
  };
}

// She rocks from one leg to the other behind the shield, and the axe turns a little in her hand.
function idle() {
  const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), deep = (t, late = 0) => Math.cos((t - late) * 4 * Math.PI), seconds = 1.6;
  return cycle('axe:idle', seconds, 8, t => ({
    ...guard, anchor: .025 * wave(t, .06), x: .045 * wave(t), z: guard.z - .024 * deep(t), hips: guard.hips + .04 * wave(t, .03), lean: guard.lean + .03 * wave(t, .05), bank: .03 * wave(t, .25),
    chest: guard.chest + .07 * wave(t, .09), handLift: guard.handLift + .06 * wave(t, .14), bladeTurn: guard.bladeTurn + .12 * wave(t, .18), bladeLift: guard.bladeLift + .11 * wave(t, .22),
    shieldZ: guard.shieldZ - .028 * deep(t, .08), shieldTilt: .035 * wave(t, .12), shieldTurn: guard.shieldTurn + .04 * wave(t, .1)
  }), { wind: breeze(1.3, seconds, 1, .45) });
}

// Long low strides with the shield tucked in front and the axe trailing behind her hip; cloak and braid stream out.
function run(count = 12) {
  const { strideLength } = loadSprites(), round = turns => Math.cos(turns * 2 * Math.PI), seconds = .66;
  return cycle('axe:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .44, swung = late => .30 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.24, stance: .24, open: .05, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.31 - .06 * drop(.08), hips: .42 * swing, chest: .24 - .36 * swing, lean: .32 + .04 * drop(.12), bank: .05 * Math.sin(t * 2 * Math.PI), nod: .03,
      handTurn: 2.35 - .55 * round(t - .57), handLift: -.62 + .16 * round(t - .57), reach: .90, bladeTurn: 2.5 - .3 * round(t - .63), bladeLift: .22 + .16 * drop(.2),
      shieldX: .64 + .10 * round(t - .06), shieldY: -.36, shieldZ: 1.46 - .05 * drop(.17), shieldTurn: -.12 - .10 * round(t - .1), shieldTilt: .12 + .07 * drop(.2)
    }, .05 * Math.sin(t * 2 * Math.PI)];
  }, {
    wind: breeze(strideLength / seconds * 1.25, seconds),
    dress: t => ({ sway: .46 + .10 * round(2 * (t - .2)), drift: .12 * Math.sin((t - .1) * 2 * Math.PI), swirl: .2 * round(t - .4), loose: shaken(kit.clothes, -.022 * round(2 * (t - .2))) })
  });
}

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`axe:${name}`, blow])), idle(), run()];

module.exports = { samples, blows, guards, wounds, guard, kit, cycle, loops: { idle, run } };
