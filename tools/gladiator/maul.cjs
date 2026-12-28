// Brutus, the brawler: how he stands with the war hammer, what he strikes with it, and how he waits, guards and runs.
const { skeleton, faceOf, kits, describe } = require('./blows.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reacts, moves } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');

// Wide and low on two bent legs, the haft slanting across his belly and the head behind his right shoulder, where all
// eight sides show it. `yaw` and `heft` say where the haft points, `roll` how the head is turned on it (blows.cjs), and `slide`
// where the left hand is: behind the right one, nearer the butt.
const guard = {
  x: 0, z: 1.15, hips: .34, chest: .56, lean: .10, bank: 0, nod: .03,
  handX: .36, handY: .36, handZ: 1.32, yaw: 2.45, heft: .92, roll: 0, slide: -.42,
  leadX: .72, leadY: -.32, leadZ: 0, rearX: -.76, stance: .38, rearZ: 0, open: 1.1
};
// Known apart from the man of the older clips, who stands otherwise; to the sculptor both are `maul`.
const WHO = 'brutus', named = clip => ({ ...clip, poses: clip.poses.map(pose => ({ ...pose, weapon: 'maul' })) });
const HEAD = 1.14, clothes = wardrobe.maul;
const kit = kits[WHO] = { guard, clothes, length: HEAD + .12, smear: 26, loads: j => [[held.maul, j.handR.map((v, i) => v + j.aim[i] * HEAD)]] };
// The guard told the other way round: where the hammer goes over his head, its lift runs on past a right angle.
const over = { yaw: guard.yaw - Math.PI, heft: Math.PI - guard.heft }, ACROSS = Math.PI / 2;

// Told in the form of flail.cjs. The victims stand 2.85 (slam), 2.8 (side), 2.5 (up), 2.1 (jab), 1.55 (shove) and 2.1 (kick) ahead.
const blows = {
  // He sinks under it, his legs heave it up behind him until he hangs backward from it on one leg; then the hips drop, all of him
  // goes down after them, and the head goes through the man into the ground. It has to be dragged home over the sand.
  slam: {
    strikes: 'maul', speed: 54, contact: .72, seconds: 1.70, shape: 'slam',
    times: [0, .06, .12, .19, .26, .34, .42, .51, .59, .635, .665, .69, .72, .74, .765, .80, .88, 1.02, 1.12, 1.22, 1.31, 1.40, 1.48, 1.55, 1.63],
    keys: {
      x: [[.14, .04], [.40, -.30], [.59, -.34], [.72, .40], [.79, .62], [1.04, .58], [1.26, -.10], [1.46, -.04]],
      z: [[.13, .96], [.40, 1.28], [.59, 1.33], [.72, .86], [.775, .74], [.84, .82], [1.04, .80], [1.26, .98]],
      hips: [[.14, .62], [.38, .30], [.58, .24], [.69, -.28], [.80, -.36], [1.04, -.24], [1.28, .55]],
      chest: [[.16, .90], [.40, .34], [.60, .26], [.725, -.05], [.80, -.16], [1.06, -.06], [1.30, .78]],
      lean: [[.13, .30], [.40, -.26], [.60, -.42], [.72, .54], [.785, .84], [.86, .76], [1.04, .80], [1.28, .10], [1.46, .02]],
      bank: [[.16, .08], [.40, 0], [1.10, 0], [1.28, .10]],
      nod: [[.14, .08], [.42, -.02], [.60, .02], [.73, -.08], [.80, -.10], [1.06, -.04], [1.28, .04]],
      handX: [[.13, .34], [.30, .30], [.42, .06], [.60, .02], [.665, .34], [.72, .72], [.785, .86], [1.05, .84], [1.24, .62], [1.44, .36]],
      handY: [[.13, .48], [.30, .40], [.42, .24], [.60, .24], [.72, .10], [1.05, .12], [1.26, .34]],
      handZ: [[.13, 1.14], [.24, 1.40], [.42, 2.34], [.60, 2.42], [.67, 2.20], [.72, 1.42], [.775, .74], [.83, .80], [1.05, .78], [1.26, 1.04], [1.44, 1.24]],
      yaw: [[0, over.yaw], [.16, -1.00], [.30, -.72], [.44, -.42], [.61, -.36], [.72, 0], [1.04, 0], [1.20, .55], [1.36, 1.50], [1.54, 2.28], [1.70, guard.yaw]],
      heft: [[0, over.heft], [.14, 2.86], [.28, 2.60], [.44, 3.30], [.61, 3.56], [.655, 2.90], [.695, 1.45], [.72, .30], [.765, -.25], [.80, -.17], [.86, -.27], [1.05, -.27], [1.22, -.44], [1.36, -.40], [1.49, .30], [1.60, .84], [1.70, guard.heft]],
      leadX: [[.14, .72], [.30, .52], [.42, .34], [.59, .38], [.70, 1.24], [1.10, 1.24], [1.30, .72]],
      leadZ: [[.16, 0], [.30, .16], [.44, .34], [.59, .40], [.70, 0], [1.10, 0], [1.20, .14], [1.30, 0]],
      leadY: [[.16, -.32], [.44, -.24], [.70, -.36], [1.10, -.36], [1.30, -.32]],
      rearX: [[.68, -.76], [.80, -.62], [1.30, -.62], [1.44, -.76]],
      rearZ: [[.66, 0], [.74, .12], [.82, .04], [1.10, .03], [1.20, 0], [1.31, 0], [1.375, .08], [1.44, 0]],
      open: [[.14, 1.1], [.42, .5], [.60, .5], [.72, .5], [1.10, .5], [1.30, 1.1]]
    }
  },
  // Flat, from as far behind him as his back will turn: the hips are through before the head has left its place, it goes through
  // the man at his ribs and whoever stands beside him, and pulls its owner round until he looks over his other shoulder.
  side: {
    strikes: 'maul', speed: 44, contact: .58, seconds: 1.46, shape: 'arc',
    times: [0, .07, .14, .21, .30, .38, .455, .49, .515, .54, .56, .58, .60, .62, .65, .69, .75, .83, .92, 1.01, 1.10, 1.19, 1.28, 1.37],
    keys: {
      x: [[.18, -.26], [.44, -.34], [.58, .42], [.68, .56], [.90, .48], [1.16, .06]],
      z: [[.16, 1.02], [.30, 1.00], [.45, .98], [.58, 1.08], [.68, 1.10], [.90, 1.02], [1.16, 1.12]],
      hips: [[.17, .92], [.44, 1.12], [.545, -.10], [.64, -.80], [.90, -.86], [1.18, .20]],
      chest: [[.20, 1.25], [.46, 1.62], [.58, .02], [.68, -1.10], [.78, -1.34], [.94, -1.26], [1.20, .10]],
      lean: [[.18, .16], [.45, .20], [.58, .22], [.70, .26], [.90, .30], [1.18, .02]],
      bank: [[.20, .10], [.46, .16], [.58, -.10], [.72, -.18], [.92, -.14], [1.16, 0]],
      nod: [[.20, .04], [.58, .04], [.92, .08]],
      handX: [[.18, .06], [.45, -.10], [.525, .20], [.58, .62], [.63, .56], [.70, .16], [.92, .06], [1.10, .30]],
      handY: [[.18, .62], [.45, .66], [.525, .60], [.58, .10], [.63, -.40], [.70, -.72], [.92, -.70], [1.08, -.28], [1.24, .20]],
      handZ: [[.18, 1.40], [.45, 1.46], [.58, 1.48], [.70, 1.42], [.92, 1.20], [1.08, 1.70], [1.20, 1.78], [1.36, 1.46]],
      yaw: [[.18, 2.70], [.46, 3.24], [.51, 2.72], [.545, 1.42], [.58, .06], [.615, -1.0], [.67, -1.95], [.76, -2.42], [.94, -2.36], [1.12, -1.80], [1.30, over.yaw - .05], [1.46, over.yaw]],
      heft: [[.18, .22], [.46, .02], [.58, 0], [.70, .04], [.80, -.16], [.94, -.22], [1.10, .75], [1.24, 1.95], [1.46, over.heft]],
      roll: [[.16, .8], [.36, ACROSS], [.94, ACROSS], [1.20, .3]],
      slide: [[.20, -.42], [.70, -.42], [.92, -.36]],
      leadX: [[.16, .72], [.28, .74], [.40, .66], [.535, 1.18], [1.00, 1.18], [1.20, .72]],
      leadY: [[.40, -.32], [.535, -.44], [1.00, -.44], [1.20, -.32]],
      leadZ: [[.36, 0], [.45, .16], [.535, 0], [1.00, 0], [1.10, .12], [1.20, 0]],
      rearX: [[.04, -.76], [.14, -.90], [.52, -.90], [.72, -.34], [1.08, -.34], [1.28, -.76]],
      rearZ: [[.04, 0], [.09, .08], [.14, 0], [.52, 0], [.62, .12], [.72, 0], [1.08, 0], [1.18, .11], [1.28, 0]],
      stance: [[.52, .38], [.72, .52], [1.08, .52], [1.28, .38]],
      open: [[.46, 1.1], [.60, .6], [1.0, .6], [1.24, 1.1]]
    }
  },
  // Crouched over it with the head in the sand behind him. The legs throw him up, the head scrapes round low past his hip
  // and goes up under the chin, and he ends on his toes with his arms stretched and the hammer above him.
  up: {
    strikes: 'maul', speed: 40, contact: .50, seconds: 1.30, shape: 'arc',
    times: [0, .06, .12, .18, .25, .32, .38, .41, .435, .46, .48, .50, .52, .54, .57, .61, .67, .74, .82, .91, 1.0, 1.09, 1.17, 1.24],
    keys: {
      x: [[.18, -.14], [.37, -.16], [.50, .36], [.59, .46], [.80, .42], [1.04, .06]],
      z: [[.16, .92], [.36, .84], [.50, 1.30], [.59, 1.43], [.80, 1.40], [1.02, 1.10], [1.14, 1.10]],
      hips: [[.17, .80], [.36, .92], [.46, .10], [.56, -.50], [.80, -.42], [1.06, .24]],
      chest: [[.18, 1.10], [.38, 1.30], [.50, .16], [.60, -.42], [.80, -.36], [1.06, .40]],
      lean: [[.17, .46], [.37, .54], [.50, .08], [.60, -.02], [.80, -.06], [1.04, .08]],
      bank: [[.18, .14], [.37, .20], [.50, .06], [.62, -.06], [.84, -.04]],
      nod: [[.18, .02], [.37, 0], [.50, -.04], [.62, -.12], [.82, -.08], [1.02, .02]],
      handX: [[.18, .06], [.37, -.04], [.435, .30], [.50, .62], [.56, .46], [.63, .16], [.82, .12], [1.04, .30]],
      handY: [[.18, .58], [.37, .62], [.435, .60], [.50, .10], [.58, .06], [.74, .16], [.90, .40], [1.06, .38]],
      handZ: [[.18, .98], [.37, .92], [.435, 1.02], [.50, 1.66], [.55, 2.24], [.63, 2.56], [.82, 2.50], [1.02, 1.62], [1.16, 1.38]],
      yaw: [[.18, 2.80], [.38, 3.02], [.425, 2.30], [.462, 1.05], [.50, .02], [.56, -.10], [.74, -.28], [.92, -.66], [1.06, -.92], [1.30, over.yaw]],
      heft: [[.18, -.18], [.36, -.48], [.425, -.46], [.462, -.34], [.50, .40], [.545, 1.10], [.64, 1.74], [.82, 1.84], [1.02, 2.40], [1.12, 2.66], [1.30, over.heft]],
      roll: [[.18, .7], [.40, 1.2], [.462, .9], [.52, 0]],
      leadX: [[.20, .72], [.34, .74], [.455, .92], [.88, .92], [1.04, .72]],
      leadZ: [[.35, 0], [.405, .10], [.455, 0], [.52, 0], [.60, .07], [.80, .07], [.88, 0], [.96, .11], [1.04, 0]],
      rearX: [[.05, -.76], [.15, -.86], [.44, -.86], [.60, -.08], [.92, -.08], [1.12, -.76]],
      rearZ: [[.05, 0], [.10, .08], [.15, 0], [.43, 0], [.52, .14], [.60, .08], [.82, .07], [.92, 0], [1.02, .12], [1.12, 0]],
      open: [[.37, 1.2], [.54, .3], [.84, .3], [1.06, 1.1]]
    }
  },
  // No swing at all: the iron butt, straight out of the guard. He sits back, then the whole man is one line behind it.
  jab: {
    strikes: 'maul', speed: 12, contact: .22, seconds: .70, shape: 'thrust',
    times: [0, .03, .06, .09, .12, .15, .17, .185, .20, .22, .24, .26, .29, .33, .38, .43, .48, .53, .58, .64],
    keys: {
      x: [[.10, -.30], [.145, -.32], [.22, .50], [.28, .60], [.40, .56], [.57, .06]],
      z: [[.09, 1.04], [.145, 1.02], [.22, 1.08], [.29, 1.00], [.40, 1.02], [.57, 1.12]],
      hips: [[.09, .10], [.14, .06], [.21, .95], [.28, 1.10], [.40, 1.02], [.57, .50]],
      chest: [[.10, .22], [.15, .16], [.22, 1.12], [.29, 1.32], [.40, 1.22], [.57, .70]],
      lean: [[.10, .04], [.15, .02], [.22, .30], [.29, .40], [.40, .34], [.57, .10]],
      nod: [[.10, .06], [.22, .04], [.40, .06]],
      handX: [[.10, .14], [.15, .08], [.19, .40], [.22, .72], [.28, .80], [.40, .72], [.56, .42]],
      handY: [[.10, .44], [.15, .44], [.22, .32], [.40, .32], [.57, .36]],
      handZ: [[.10, 1.36], [.15, 1.38], [.22, 1.42], [.40, 1.40]],
      yaw: [[.10, 2.72], [.15, 2.84], [.22, 2.84], [.40, 2.82], [.56, 2.45]],
      heft: [[.10, .20], [.15, .14], [.22, .12], [.30, .16], [.40, .20], [.56, .48]],
      slide: [[.10, -.44], [.40, -.44]],
      leadX: [[.08, .72], [.13, .66], [.20, 1.36], [.42, 1.36], [.57, .72]],
      leadZ: [[.08, 0], [.145, .16], [.20, 0], [.42, 0], [.49, .12], [.57, 0]],
      rearX: [[.17, -.76], [.27, -.50], [.44, -.50], [.60, -.76]],
      rearZ: [[.16, 0], [.22, .11], [.28, .04], [.44, .03], [.52, .09], [.60, 0]],
      open: [[.14, 1.1], [.22, .6], [.42, .6], [.58, 1.1]]
    }
  },
  // The haft across his chest in both fists, and he walks: one step to reach the man, a second one through him.
  shove: {
    strikes: 'maul', speed: 17, contact: .26, seconds: .84, shape: 'thrust',
    times: [0, .035, .07, .105, .14, .175, .20, .22, .24, .26, .28, .305, .34, .38, .43, .49, .55, .61, .68, .76],
    keys: {
      x: [[.12, -.26], [.17, -.24], [.26, .60], [.38, .92], [.50, .92], [.70, .16]],
      z: [[.12, 1.00], [.17, .98], [.26, 1.16], [.38, 1.10], [.50, 1.10], [.70, 1.12]],
      hips: [[.12, .10], [.26, -.12], [.38, -.50], [.50, -.46], [.70, .16]],
      chest: [[.12, .12], [.17, .06], [.26, -.06], [.38, -.20], [.50, -.16], [.70, .34]],
      lean: [[.12, -.02], [.17, 0], [.26, .30], [.38, .42], [.50, .34], [.70, .08]],
      nod: [[.12, .12], [.26, .06], [.50, .06]],
      handX: [[.12, .30], [.17, .26], [.26, .84], [.32, .90], [.50, .80], [.70, .42]],
      handY: [[.12, .28], [.26, .26], [.50, .26], [.70, .38]],
      handZ: [[.12, 1.76], [.17, 1.74], [.26, 1.90], [.38, 1.94], [.50, 1.84], [.70, 1.42]],
      yaw: [[.11, 2.50], [.17, 2.46], [.26, 1.42], [.50, 1.36], [.70, 2.20]],
      heft: [[.12, 1.00], [.17, 1.02], [.26, .84], [.38, .80], [.50, .86], [.70, .92]],
      roll: [[.12, .5], [.26, .3], [.50, .3]],
      slide: [[.12, -.54], [.52, -.54], [.70, -.42]],
      leadX: [[.08, .72], [.14, .68], [.24, 1.30], [.56, 1.30], [.72, .72]],
      leadZ: [[.08, 0], [.17, .18], [.24, 0], [.56, 0], [.64, .12], [.72, 0]],
      rearX: [[.22, -.76], [.38, .42], [.50, .42], [.60, -.20], [.68, -.76]],
      rearZ: [[.20, 0], [.29, .20], [.38, 0], [.50, 0], [.58, .13], [.68, 0]],
      open: [[.17, .9], [.28, .4], [.52, .4], [.72, 1.1]]
    }
  },
  // The hammer goes back over his shoulder and holds him upright while the knee comes up and the hip drives the sole into the belly.
  kick: {
    strikes: 'foot', speed: 24, contact: .32, seconds: .92, shape: 'thrust',
    times: [0, .04, .08, .12, .16, .20, .235, .26, .28, .30, .32, .34, .37, .41, .46, .52, .58, .64, .71, .78, .85],
    keys: {
      x: [[.08, .12], [.18, .32], [.24, .32], [.32, .60], [.41, .58], [.58, .34], [.78, .02]],
      z: [[.08, 1.04], [.18, 1.36], [.24, 1.37], [.32, 1.45], [.41, 1.42], [.57, 1.02], [.78, 1.12]],
      hips: [[.08, .46], [.18, 0], [.24, .04], [.315, -1.10], [.41, -1.04], [.58, -.20]],
      chest: [[.09, .72], [.20, .62], [.25, .66], [.32, .30], [.42, .34], [.60, .50]],
      lean: [[.08, .22], [.18, .16], [.245, .18], [.32, -.50], [.41, -.46], [.58, .32], [.78, .12]],
      nod: [[.18, .10], [.32, .16], [.44, .10], [.60, .08]],
      handX: [[.10, .28], [.24, .22], [.32, -.02], [.42, 0], [.60, .30]],
      handY: [[.10, .46], [.24, .44], [.32, .46], [.42, .46], [.60, .40]],
      handZ: [[.10, 1.30], [.24, 1.52], [.32, 1.62], [.42, 1.58], [.60, 1.20]],
      yaw: [[.10, 2.30], [.24, 2.60], [.32, 2.90], [.42, 2.88], [.60, 2.45]],
      heft: [[.10, .80], [.24, .84], [.33, .52], [.44, .56], [.60, .70]],
      leadX: [[.04, .72], [.88, .72]],
      rearX: [[.05, -.76], [.12, -.10], [.185, .62], [.24, .64], [.28, 1.20], [.315, 1.90], [.41, 1.88], [.47, 1.20], [.59, .18], [.68, .18], [.82, -.76]],
      rearZ: [[.05, 0], [.12, .42], [.185, .78], [.24, .82], [.28, 1.22], [.315, 1.50], [.41, 1.46], [.47, .96], [.59, 0], [.68, 0], [.75, .12], [.82, 0]],
      stance: [[.06, .38], [.19, .20], [.32, .10], [.44, .12], [.60, .40], [.82, .38]],
      open: [[.08, .9], [.18, .10], [.48, .10], [.68, .9]]
    }
  }
};

// What he catches on: always the haft between his fists, and the legs under it.
const guards = {
  brace: {
    seconds: .48, eases: .03, times: [0, .025, .05, .08, .12, .18, .25, .33, .41],
    keys: {
      x: [[.03, .06], [.09, -.18], [.16, -.10], [.28, -.08]], z: [[.03, 1.04], [.09, .94], [.17, .99], [.28, 1.00]], hips: [[.04, .20], [.28, .20]], chest: [[.04, .10], [.10, .16], [.28, .14]],
      lean: [[.03, .16], [.09, .04], [.17, .12], [.28, .12]], nod: [[.03, .12], [.10, .14], [.28, .10]],
      handX: [[.025, .80], [.06, .58], [.13, .72], [.28, .70]], handY: [[.03, .34], [.28, .34]], handZ: [[.03, 1.84], [.09, 1.72], [.17, 1.80], [.28, 1.78]],
      yaw: [[.03, 1.36], [.28, 1.36]], heft: [[.03, .76], [.08, .62], [.16, .78], [.28, .76]], roll: [[.04, .4], [.28, .4]], slide: [[.03, -.56], [.30, -.56]],
      leadX: [[.28, .72]]
    }
  },
  // The thrust slides along the upright haft and is put aside with a twist of the whole trunk.
  'brace:deflect': {
    seconds: .52, eases: .03, times: [0, .025, .05, .08, .115, .16, .22, .29, .37, .45],
    keys: {
      x: [[.05, -.10], [.14, -.22], [.30, -.20]], z: [[.05, 1.08], [.13, 1.04], [.30, 1.04]], hips: [[.05, .20], [.13, -.24], [.30, -.20]], chest: [[.03, .60], [.12, -.60], [.30, -.55]],
      lean: [[.05, .06], [.13, .02], [.30, .02]], bank: [[.13, -.12], [.30, -.10]], nod: [[.10, .06], [.30, .04]],
      handX: [[.03, .66], [.11, .66], [.30, .62]], handY: [[.03, .26], [.10, -.40], [.16, -.46], [.30, -.42]], handZ: [[.03, 1.66], [.11, 1.78], [.30, 1.76]],
      yaw: [[.03, 1.90], [.12, 1.30], [.30, 1.40]], heft: [[.03, 1.12], [.12, 1.34], [.30, 1.30]], slide: [[.03, -.54], [.30, -.54]],
      leadX: [[.02, .72], [.10, .82], [.32, .82], [.46, .72]], leadZ: [[.02, 0], [.06, .06], [.10, 0], [.34, 0], [.40, .05], [.46, 0]]
    }
  },
  // Level over his head like a beam over a door, and his knees take what falls on it.
  'brace:high': {
    seconds: .54, eases: .03, times: [0, .025, .05, .08, .12, .17, .23, .31, .39, .47],
    keys: {
      x: [[.04, .04], [.10, -.02], [.30, 0]], z: [[.03, 1.12], [.10, .86], [.17, .94], [.30, .95]], hips: [[.05, .15], [.30, .15]], chest: [[.04, .08], [.10, .12], [.30, .10]],
      lean: [[.04, .02], [.10, .12], [.17, .04], [.30, .04]], nod: [[.03, .06], [.10, .14], [.30, .08]],
      handX: [[.03, .18], [.30, .16]], handY: [[.03, .36], [.30, .36]], handZ: [[.03, 2.66], [.085, 2.48], [.15, 2.60], [.30, 2.58], [.42, 1.96]],
      yaw: [[.03, 1.95], [.30, 1.95]], heft: [[.03, .20], [.09, .08], [.16, .22], [.30, .20]], roll: [[.04, .2], [.30, .2]], slide: [[.03, -.56], [.32, -.56]],
      leadX: [[.02, .72], [.08, .84], [.34, .84], [.48, .72]], leadZ: [[.02, 0], [.05, .05], [.08, 0], [.36, 0], [.42, .05], [.48, 0]]
    }
  }
};
// Hit, he gives in hips and knees, not in the back; a cut takes the hammer round with him.
const bends = (name, back, legs, more = {}) => {
  const { gives, stays } = moves[name], less = (track, share) => track.map(([time, by, spot], i) => [time, spot || stays && i === track.length - 1 ? by : by * share, spot]);
  return { [name]: { ...moves[name], gives: { ...gives, lean: less(gives.lean, back), z: less(gives.z, legs), ...more } } };
};
const wounds = {
  ...bends('hurt:fold', .60, 1.4), ...bends('hurt:turn', .75, .8, { yaw: [[.05, -.2], [.15, -.7], [.30, -.15]], bank: [[.03, .11], [.11, .20], [.20, .15], [.34, .02]] }), ...bends('hurt:rock', .72, 1.1), ...bends('hurt:drag', .75, 1.1),
  ...bends('hurt:knee', .75, 1), ...bends('reel', .78, 1)
};

for (const blow of Object.values(blows)) Object.assign(blow, { weapon: WHO, kit });

const loop = (name, count, channels, dress) => ({
  name, loop: true, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count, [c, aside] = [channels(t)].flat();
    return { joints: { ...skeleton(c, aside), side: faceOf(c) }, sway: .06, drift: 0, swirl: 0, stride: 0, loose: {}, board: [0, 0], weapon: 'maul', wake: null, ...dress(t) };
  })
});

// He breathes like a bull, from the belly and through the shoulders, and rolls from leg to leg. The hammer sinks as long as he
// lets it, and is heaved back up in a third of the time.
function idle() {
  const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), deep = (t, late = 0) => Math.cos((t - late) * 4 * Math.PI);
  const sunk = t => { const u = (t + 1) % 1; return u < .68 ? (1 - Math.cos(u / .68 * Math.PI)) / 2 : (1 + Math.cos((u - .68) / .32 * Math.PI)) / 2; };
  return loop('maul:idle', 8, t => [{
    ...guard, x: .05 * wave(t), anchor: .03 * wave(t, .06), z: guard.z - .032 * deep(t), hips: guard.hips + .05 * wave(t, .03), chest: guard.chest + .08 * wave(t, .10), lean: guard.lean + .05 * deep(t, .06), bank: .05 * wave(t, .02),
    nod: guard.nod + .02 * deep(t, .12), handZ: guard.handZ - .10 * sunk(t) - .02 * deep(t, .05), handX: guard.handX + .03 * sunk(t), heft: guard.heft - .22 * sunk(t - .04), yaw: guard.yaw + .08 * wave(t, .15)
  }, .06 * wave(t)], t => ({ sway: .06 + .04 * deep(t, .15), drift: .05 * wave(t, .12), loose: shaken(clothes, -.008 * deep(t, .15)) }));
}

// Like a wall coming: the hammer shouldered, every footfall goes through all of him, and the head jolts after it.
function run(count = 12) {
  const { strideLength } = loadSprites(), round = turns => Math.cos(turns * 2 * Math.PI);
  return loop('maul:run', count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .36, swung = late => .22 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.28, stance: .28, open: .25, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.31 - .085 * drop(.08), hips: .34 * swing, chest: .42 - .22 * swing, lean: .30 + .07 * drop(.12), bank: .09 * Math.sin(t * 2 * Math.PI), nod: .02 + .03 * drop(.16),
      handX: .50 + .04 * swing, handY: .36, handZ: 1.62 - .075 * drop(.14), yaw: 2.86 + .08 * swing, heft: .84 - .10 * drop(.20)
    }, .07 * Math.sin(t * 2 * Math.PI)];
  }, t => ({ sway: .44 + .12 * round(2 * (t - .2)), drift: .12 * Math.sin((t - .1) * 2 * Math.PI), swirl: .2 * round(t - .4), loose: shaken(clothes, -.028 * round(2 * (t - .2))) }));
}

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`maul:${name}`, blow])), ...reacts(WHO, 'maul:', { kick: null, ...guards, ...wounds })].map(named).concat(idle(), run());

module.exports = { samples, blows, guards, wounds, guard };
