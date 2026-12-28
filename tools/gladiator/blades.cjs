// Kalypso, blade and dagger: how she stands and moves with a long sword and a wavy dagger, and what hangs from her while she does.
const { skeleton, animate, kits, describe, curve, add, size, sub } = require('./blows.cjs');
const { hang, breeze } = require('./cloth.cjs');
const { falling } = require('./chain.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { cycle, wounds } = require('./axe.cjs');
const { samples: reactions, deaths } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');

// Light on two bent legs, sword low and wide on one side and the dagger up before her, so that both blades show from every side.
// Her left hand is told as a shield is: `shieldX` to `shieldZ` where it is, `shieldTurn` and `shieldTilt` where the dagger points.
// `spin` turns all of her about a spot on the sand (blows.cjs).
const guard = {
  x: 0, z: 1.26, hips: .34, chest: .52, lean: .18, bank: 0, nod: .02,
  handTurn: 1.10, handLift: -.50, reach: .88, bladeTurn: -.50, bladeLift: .40, edge: 0,
  shieldX: .70, shieldY: -.40, shieldZ: 1.66, shieldTurn: -.80, shieldTilt: .90,
  leadX: .68, leadY: -.32, leadZ: 0, rearX: -.76, stance: .28, rearZ: 0, open: 1.1, spin: 0, spinX: 0, spinY: 0
};
const LENGTH = 1.12, DAGGER = .66;

// Six strands from the crown down one side of her head, and three sashes tied over her hips. Each strand and each end is light, and
// the air holds it back.
const ribbon = (length, wide, spot, start) => ({
  columns: 2, rows: 8, gap: length / 7, air: 1.0, kilos: .5, heavy: 1.0, wide: () => wide, least: .92, tops: .05, start,
  root: ({ hips, flat, front }, j, u) => add(add(add(hips, front, spot[0] + u * wide / 2 * spot[3]), flat, spot[1] + u * wide / 2 * spot[2]), [0, 0, .12])
});
const HANGS = {
  dreads: {
    columns: 6, rows: 7, gap: .100, air: .7, kilos: .5, heavy: 1.8, tops: .06, start: [-.1, .3, -1],
    root: (frame, { head, look: [x, y] = [1, 0] }, u) => {
      const a = 2.26 + u * 1.12, ahead = Math.cos(a) * .19, aside = Math.sin(a) * .21;
      return add(head, [x * ahead - y * aside, y * ahead + x * aside, .02]);
    }
  },
  sash: ribbon(1.02, .20, [-.20, -.24, .7, -.7], [-.5, -.4, -1]),
  sashSmall: ribbon(.80, .13, [-.27, .10, 1, 0], [-.6, .2, -1]),
  sashTeal: ribbon(.70, .12, [-.12, .30, -.3, .95], [-.3, .5, -1])
};

const kit = kits.blades = {
  guard, clothes: wardrobe.blades, length: LENGTH, smear: 32, face: [.35, .25, .90],
  loads: j => [[held.sword, add(j.handR, j.aim, .35)], [held.dagger, j.handL]],
  drape: track => hang(track, HANGS)
};
const ROUND = 2 * Math.PI, still = v => [[0, v], [9, v]];

// Told in the form of axe.cjs. `again` is the moment of a second hit in the same clip, `smears` when the sword leaves a wake and
// `flicks` when the dagger does.
const blows = {
  // Back on the hind leg, the sword drawn level beside her ear and the dagger arm pointing him out. The front foot shoots out, all
  // of her goes into one line behind the point, and then the hips turn back and drag the edge across him.
  lunge: {
    strikes: 'sword', contact: .30, again: .51, seconds: .98, smears: [.46, .62],
    times: [0, .04, .08, .12, .165, .21, .24, .262, .282, .30, .325, .36, .40, .435, .465, .49, .51, .53, .555, .59, .65, .73, .81, .90],
    keys: {
      x: [[.10, -.36], [.21, -.40], [.30, .62], [.36, .84], [.43, .82], [.51, .70], [.60, .46], [.74, .20]],
      z: [[.10, .98], [.21, .94], [.30, .92], [.36, .84], [.43, .84], [.51, .88], [.60, .94], [.78, 1.06]],
      hips: [[.10, .85], [.20, .95], [.285, -.75], [.36, -1.0], [.42, -.98], [.50, .50], [.59, .85], [.68, .78]],
      chest: [[.11, 1.12], [.215, 1.22], [.302, -.80], [.36, -1.15], [.435, -1.12], [.515, .25], [.60, 1.15], [.69, 1.08]],
      lean: [[.10, -.10], [.21, -.16], [.30, .38], [.36, .50], [.43, .48], [.52, .22], [.60, .08], [.70, .10]],
      bank: [[.21, -.08], [.36, .06], [.52, -.06], [.62, -.10]],
      handTurn: [[.10, 1.45], [.21, 1.60], [.26, .70], [.302, -.10], [.42, -.12], [.472, -.45], [.515, .06], [.59, 1.25], [.70, 1.32]],
      handLift: [[.10, 1.05], [.215, 1.22], [.302, .16], [.43, .18], [.515, -.08], [.60, -.26], [.70, -.32]],
      reach: [[.10, .92], [.215, .95], [.302, .975], [.42, .975], [.47, .82], [.515, .94], [.59, .97], [.70, .94]],
      bladeTurn: [[.10, .02], [.215, -.04], [.30, -.06], [.42, -.04], [.472, -.80], [.512, -.08], [.555, 1.10], [.61, 1.72], [.70, 1.66], [.82, 1.0]],
      bladeLift: [[.10, .45], [.215, .48], [.27, .20], [.30, .12], [.36, .12], [.42, .12], [.472, .20], [.515, .04], [.60, .02], [.70, .06]],
      edge: [[.42, 0], [.47, 1], [.60, 1], [.72, 0]],
      shieldX: [[.10, 1.18], [.21, 1.26], [.30, .10], [.37, -.55], [.43, -.55], [.51, .35], [.60, .84], [.70, .80]],
      shieldY: [[.10, -.26], [.21, -.24], [.30, -.72], [.37, -.62], [.43, -.62], [.51, -.70], [.60, -.40]],
      shieldZ: [[.10, 1.78], [.21, 1.84], [.30, 1.80], [.37, 1.86], [.43, 1.84], [.51, 1.56], [.60, 1.60]],
      shieldTurn: [[.10, .05], [.21, 0], [.60, .20]],
      shieldTilt: [[.10, .20], [.21, .12], [.30, 1.5], [.37, 2.35], [.43, 2.30], [.51, 1.2], [.60, .55]],
      leadX: [[.05, .68], [.12, .46], [.21, .48], [.292, 1.52], [.62, 1.52], [.80, .68]],
      leadZ: [[.05, 0], [.085, .08], [.12, 0], [.20, 0], [.25, .22], [.292, 0], [.62, 0], [.71, .12], [.80, 0]],
      rearX: [[.25, -.76], [.36, -.34], [.62, -.34], [.88, -.76]],
      rearZ: [[.25, 0], [.31, .12], [.37, .05], [.60, .03], [.76, .12], [.88, 0]],
      open: [[.10, .9], [.30, .3], [.58, .4], [.80, 1.1]]
    }
  },
  // Up tall with both arms thrown wide. The hips turn left and the sword goes through him from the shoulder down; they turn back,
  // and the dagger comes the other way. She ends low with her arms crossed.
  cross: {
    strikes: 'sword', contact: .27, again: .46, seconds: .88, smears: [.21, .36], flicks: [.41, .54],
    times: [0, .04, .08, .12, .165, .205, .23, .25, .27, .29, .315, .35, .385, .41, .43, .445, .46, .475, .50, .54, .60, .67, .74, .81],
    keys: {
      x: [[.10, -.14], [.19, -.10], [.27, .30], [.33, .38], [.39, .36], [.46, .60], [.54, .68], [.64, .58]],
      z: [[.06, 1.04], [.13, 1.26], [.20, 1.28], [.27, 1.20], [.33, 1.06], [.39, 1.10], [.46, .96], [.54, .84], [.64, .88]],
      hips: [[.10, .62], [.18, .72], [.25, -.50], [.33, -.75], [.375, -.75], [.445, .65], [.53, .90], [.64, .80]],
      chest: [[.12, .30], [.20, .36], [.272, -.60], [.34, -1.15], [.395, -1.18], [.463, .40], [.54, 1.02], [.64, .95]],
      lean: [[.10, -.18], [.20, -.24], [.27, .22], [.34, .36], [.39, .12], [.46, .34], [.54, .36], [.64, .32]],
      bank: [[.20, -.05], [.33, .12], [.40, .04], [.54, -.12], [.64, -.10]],
      handTurn: [[.12, 1.40], [.205, 1.62], [.272, -.02], [.33, -.80], [.40, -.86], [.54, -.80], [.64, -.80]],
      handLift: [[.12, .55], [.205, .66], [.272, 0], [.33, -.48], [.40, -.52], [.54, -.62], [.64, -.60]],
      reach: [[.12, .96], [.205, .96], [.272, .975], [.33, .92], [.54, .84]],
      bladeTurn: [[.12, 1.40], [.21, 1.80], [.272, -.18], [.325, -1.20], [.39, -1.55], [.54, -.95], [.64, -.90]],
      bladeLift: [[.12, .70], [.21, .62], [.272, .02], [.325, -.32], [.39, -.30], [.54, .06], [.64, .10]],
      edge: [[.15, 0], [.22, 1], [.37, 1], [.48, 0]],
      shieldX: [[.12, .10], [.20, .04], [.27, -.16], [.34, -.32], [.40, -.30], [.46, 1.02], [.53, 1.12], [.64, 1.08]],
      shieldY: [[.12, -1.25], [.20, -1.35], [.27, -1.10], [.34, -.86], [.40, -.96], [.46, -.12], [.53, .34], [.64, .34]],
      shieldZ: [[.12, 2.20], [.20, 2.34], [.27, 2.04], [.34, 1.92], [.40, 2.02], [.46, 1.64], [.53, 1.92], [.64, 1.98]],
      shieldTurn: [[.12, -1.25], [.20, -1.45], [.34, -2.0], [.405, -2.1], [.46, -.15], [.53, .70], [.64, .60]],
      shieldTilt: [[.12, .62], [.20, .66], [.34, .50], [.405, .35], [.46, 0], [.53, .70], [.64, .85]],
      leadX: [[.06, .68], [.13, .54], [.19, .54], [.262, .84], [.375, .84], [.452, 1.28], [.62, 1.28], [.79, .68]],
      leadZ: [[.06, 0], [.095, .10], [.13, 0], [.19, 0], [.23, .16], [.262, 0], [.375, 0], [.415, .12], [.452, 0], [.62, 0], [.70, .12], [.79, 0]],
      rearX: [[.22, -.76], [.32, -.50], [.42, -.50], [.53, -.22], [.66, -.22], [.85, -.76]],
      rearZ: [[.22, 0], [.27, .08], [.32, 0], [.42, 0], [.475, .12], [.53, .05], [.66, .02], [.75, .12], [.85, 0]],
      open: [[.12, .8], [.27, .4], [.62, .4], [.80, 1.1]]
    }
  },
  // The dagger goes up like a claw while the sword waits by her knee. It drops behind his arm and drags it out of the way, she sinks
  // under it, and the legs send the sword up through the gap until she stands on her toes.
  hook: {
    strikes: 'sword', contact: .40, seconds: .98, smears: [.35, .50], flicks: [.20, .33],
    times: [0, .04, .08, .12, .165, .205, .235, .26, .29, .32, .345, .365, .383, .40, .418, .44, .47, .51, .57, .64, .72, .80, .89],
    keys: {
      x: [[.10, -.10], [.17, -.06], [.25, .34], [.33, .20], [.40, .46], [.48, .62], [.64, .56]],
      z: [[.10, 1.16], [.17, 1.20], [.25, .94], [.335, .72], [.40, 1.02], [.475, 1.33], [.62, 1.30], [.80, 1.12]],
      hips: [[.10, .40], [.17, .50], [.24, 1.02], [.32, .80], [.385, -.45], [.47, -.85], [.62, -.78]],
      chest: [[.10, .48], [.175, .58], [.25, 1.28], [.33, 1.20], [.402, -.10], [.48, -.90], [.62, -.84]],
      lean: [[.10, -.04], [.175, -.10], [.25, .42], [.335, .62], [.40, .18], [.48, -.38], [.62, -.34], [.80, .12]],
      bank: [[.17, .10], [.25, 0], [.33, .22], [.40, -.02], [.48, -.18], [.62, -.14]],
      nod: [[.17, .06], [.33, .08], [.48, -.06], [.64, -.02]],
      handTurn: [[.10, 1.35], [.17, 1.45], [.25, 1.90], [.34, 1.80], [.40, -.06], [.47, -.45], [.62, -.45], [.80, .5]],
      handLift: [[.10, -.95], [.17, -1.0], [.25, -.85], [.34, -.90], [.40, -.35], [.47, .85], [.62, .85], [.80, .1]],
      reach: [[.10, .90], [.33, .92], [.40, .95], [.47, .975], [.62, .95]],
      bladeTurn: [[.10, .75], [.17, .80], [.25, 1.10], [.34, .95], [.40, -.22], [.48, -.40], [.62, -.38]],
      bladeLift: [[.10, -.42], [.17, -.52], [.25, -.50], [.34, -.52], [.378, -.42], [.402, .10], [.44, .70], [.49, 1.05], [.62, 1.02], [.80, .6]],
      edge: [[.30, 0], [.36, 1], [.48, 1], [.60, 0]],
      shieldX: [[.10, .36], [.175, .34], [.25, 1.26], [.32, .55], [.39, .0], [.48, -.55], [.62, -.52], [.80, .5]],
      shieldY: [[.10, -.62], [.175, -.66], [.25, .02], [.32, -.85], [.39, -1.0], [.48, -.92], [.62, -.90]],
      shieldZ: [[.10, 2.55], [.175, 2.72], [.25, 1.80], [.32, 1.28], [.39, 1.34], [.48, 1.42], [.62, 1.40]],
      shieldTurn: [[.10, .1], [.175, .1], [.25, .55], [.32, -.40], [.39, -1.0], [.48, -2.2], [.62, -2.15]],
      shieldTilt: [[.10, .15], [.175, -.10], [.25, -.70], [.32, -.40], [.39, -.35], [.48, -.60], [.62, -.55]],
      leadX: [[.09, .68], [.15, .56], [.18, .58], [.245, 1.04], [.64, 1.04], [.82, .68]],
      leadZ: [[.09, 0], [.18, .18], [.245, 0], [.64, 0], [.73, .12], [.82, 0]],
      rearX: [[.33, -.76], [.45, -.34], [.64, -.34], [.90, -.76]],
      rearZ: [[.33, 0], [.39, .12], [.45, .07], [.62, .05], [.78, .12], [.90, 0]],
      open: [[.10, 1.0], [.30, 1.1], [.42, .4], [.64, .4], [.82, 1.1]]
    }
  },
  // Down like a cat, both blades to the sand. Then she is in the air, knees drawn up and both blades behind her head, hangs there,
  // and comes down on him with all of it. The page carries her forward; here she only rises.
  leap: {
    strikes: 'sword', contact: .45, seconds: 1.05, smears: [.39, .52], flicks: [.39, .52],
    times: [0, .035, .07, .11, .15, .185, .21, .235, .265, .30, .34, .375, .398, .416, .433, .45, .468, .495, .54, .61, .69, .77, .86, .95],
    keys: {
      x: [[.10, -.14], [.18, -.06], [.26, .10], [.37, .06], [.45, .42], [.52, .50], [.68, .46], [.88, .1]],
      z: [[.08, .82], [.155, .60], [.185, .64], [.24, 1.36], [.32, 1.86], [.37, 1.80], [.442, 1.18], [.50, .60], [.56, .66], [.68, .68], [.88, 1.02]],
      hips: [[.10, .25], [.18, .22], [.30, .60], [.38, .55], [.45, -.10], [.52, -.25], [.68, -.2]],
      chest: [[.10, .28], [.18, .24], [.31, .40], [.39, .36], [.45, -.12], [.52, -.28], [.68, -.22]],
      lean: [[.08, .60], [.165, .98], [.24, .20], [.32, -.50], [.39, -.46], [.45, .50], [.50, .92], [.68, .84], [.88, .30]],
      nod: [[.16, -.10], [.32, .10], [.39, .12], [.50, -.04], [.70, -.06]],
      handTurn: [[.08, .60], [.165, .55], [.25, .40], [.33, .40], [.39, .34], [.45, -.20], [.52, -.28], [.68, -.2]],
      handLift: [[.08, -.95], [.165, -1.05], [.25, .60], [.315, 1.80], [.39, 1.92], [.425, 1.25], [.455, .02], [.50, -.50], [.68, -.50]],
      reach: [[.165, .90], [.30, .95], [.39, .88], [.45, .975], [.68, .94]],
      bladeTurn: [[.08, .45], [.165, .60], [.30, .15], [.39, .10], [.45, 0], [.52, -.05], [.68, .05]],
      bladeLift: [[.08, .02], [.165, .02], [.25, 1.1], [.33, 2.10], [.39, 2.40], [.425, 1.75], [.455, .12], [.50, -.28], [.68, -.20]],
      edge: [[.34, 0], [.40, 1], [.50, 1], [.66, 0]],
      shieldX: [[.08, .72], [.165, .74], [.25, .55], [.32, .12], [.39, .02], [.425, .45], [.455, 1.02], [.50, 1.0], [.68, .96]],
      shieldY: [[.08, -.45], [.165, -.55], [.32, -.62], [.39, -.58], [.455, -.32], [.68, -.34]],
      shieldZ: [[.08, .82], [.165, .52], [.25, 2.3], [.325, 3.40], [.39, 3.34], [.425, 2.7], [.455, 1.42], [.50, .86], [.68, .92]],
      shieldTurn: [[.08, -.30], [.165, -.45], [.32, -.20], [.39, -.10], [.46, 0], [.68, -.1]],
      shieldTilt: [[.08, .02], [.165, .05], [.25, 1.0], [.33, 1.75], [.39, 2.05], [.425, 1.3], [.455, .1], [.50, -.32], [.68, -.15]],
      leadX: [[.04, .68], [.19, .68], [.27, .52], [.34, .66], [.44, 1.14], [.72, 1.14], [.92, .68]],
      leadZ: [[.185, 0], [.25, .55], [.33, 1.22], [.385, 1.05], [.44, 0], [.72, 0], [.82, .12], [.92, 0]],
      rearX: [[.03, -.76], [.10, -.46], [.185, -.46], [.26, -.62], [.34, -1.10], [.45, -.85], [.51, -.50], [.74, -.50], [.99, -.76]],
      rearZ: [[.03, 0], [.065, .07], [.10, 0], [.185, 0], [.26, .42], [.34, .98], [.39, .80], [.452, .35], [.50, .02], [.74, .02], [.87, .10], [.99, 0]],
      open: [[.10, 1.2], [.30, .3], [.44, .5], [.70, .8]]
    }
  },
  // She drops onto one bent leg and a hand, the sword out behind for balance, and her whole body goes round with the other leg
  // stretched along the sand. It takes his feet and carries her on round until she is up again.
  sweep: {
    strikes: 'foot', contact: .42, seconds: 1.05, once: { spin: -ROUND },
    times: [0, .04, .08, .125, .17, .215, .26, .30, .33, .36, .38, .40, .42, .44, .465, .50, .55, .61, .68, .75, .82, .89, .97],
    keys: {
      spin: [[.11, .55], [.23, .74], [.275, .60], [.42, -1.42], [.50, -2.35], [.58, -2.72], [.68, -2.95], [.82, -4.60], [.96, -ROUND]],
      spinX: still(.22), spinY: still(-.20),
      x: [[.12, .06], [.22, .10], [.70, .10], [.92, 0]],
      z: [[.10, .80], [.21, .46], [.42, .42], [.58, .46], [.70, .56], [.84, .94], [.95, 1.10]],
      hips: [[.12, .30], [.22, .20], [.32, -.35], [.42, -.15], [.60, 0], [.72, -.1]],
      chest: [[.12, .70], [.22, .62], [.33, .05], [.42, .30], [.55, .55], [.70, .2]],
      lean: [[.10, .46], [.22, .56], [.33, .30], [.42, .08], [.56, .20], [.68, .36], [.84, .26]],
      bank: [[.10, -.20], [.22, -.62], [.42, -1.12], [.58, -.98], [.70, -.50], [.86, 0]],
      nod: [[.22, .05], [.42, .04]],
      handTurn: [[.12, 1.7], [.22, 1.85], [.42, 2.50], [.58, 2.40], [.72, 1.7]],
      handLift: [[.12, .10], [.22, .46], [.42, .75], [.58, .60], [.74, 0]],
      reach: [[.12, .95], [.60, .96]],
      bladeTurn: [[.12, 1.6], [.22, 1.75], [.42, 3.30], [.58, 2.8], [.74, 1.5]],
      bladeLift: [[.12, .55], [.22, .85], [.42, .60], [.58, .60], [.74, .45]],
      shieldX: [[.12, .50], [.21, .36], [.62, .34], [.76, .55]],
      shieldY: [[.12, -.62], [.21, -.66], [.62, -.60], [.76, -.50]],
      shieldZ: [[.12, .70], [.21, .13], [.60, .13], [.72, .70], [.84, 1.40]],
      shieldTurn: [[.12, -.4], [.21, -.9], [.60, -.9], [.78, 0]],
      shieldTilt: [[.12, .1], [.21, .10], [.60, .10], [.78, .6]],
      leadX: [[.04, .68], [.13, .22], [.84, .22], [1.0, .68]], leadY: [[.04, -.32], [.13, -.20], [.84, -.20], [1.0, -.32]],
      leadZ: [[.04, 0], [.085, .10], [.13, 0], [.84, 0], [.92, .08], [1.0, 0]],
      rearX: [[.04, -.76], [.13, -.55], [.22, -.20], [.42, .20], [.60, .16], [.74, -.05], [.92, -.70]],
      stance: [[.04, .34], [.13, .95], [.22, 1.34], [.42, 1.50], [.60, 1.44], [.74, .72], [.90, .34]],
      rearZ: [[.03, 0], [.10, .06], [.20, .02], [.30, .04], [.42, .10], [.58, .06], [.70, .16], [.84, .14], [.96, 0]],
      open: [[.12, 1.0], [.22, .9], [.60, .9], [.84, 1.1]]
    }
  }
};

// The clip begins as the blow lands, so the pose is there in two pictures.
const guards = {
  // Both blades crossed before her face; the blow drives them back at her, she gives in the knees and throws it off.
  brace: {
    seconds: .46, eases: .03, times: [0, .025, .05, .08, .12, .18, .25, .32, .39],
    keys: {
      x: [[.03, .02], [.09, -.22], [.17, -.14], [.28, -.10]], z: [[.03, 1.02], [.09, .86], [.17, .92], [.28, .96]], hips: [[.04, .20], [.28, .20]], chest: [[.03, .10], [.10, .22], [.28, .15]],
      lean: [[.03, .14], [.09, -.06], [.17, .10], [.28, .12]], nod: [[.03, .06], [.10, .02], [.28, .06]],
      handTurn: [[.03, -.40], [.28, -.38]], handLift: [[.03, .02], [.09, .14], [.28, .04]], reach: [[.03, .76], [.09, .60], [.17, .72], [.28, .72]], bladeTurn: [[.03, -1.0], [.28, -1.0]], bladeLift: [[.03, .80], [.09, .95], [.28, .85]],
      shieldX: [[.03, .72], [.09, .54], [.17, .66], [.28, .66]], shieldY: [[.03, -.20], [.28, -.20]], shieldZ: [[.03, 1.52], [.09, 1.54], [.28, 1.50]], shieldTurn: [[.03, -.30], [.28, -.30]], shieldTilt: [[.03, -.30], [.09, -.20], [.28, -.30]]
    }
  },
  // The sword goes up under it, and she lets the blow turn her: once round on one foot with the blade roofing her head.
  'brace:spin': {
    seconds: .62, eases: .03, once: { spin: -ROUND }, times: [0, .025, .05, .08, .115, .155, .20, .245, .29, .34, .40, .47, .55],
    keys: {
      spin: [[.03, -.12], [.10, -.90], [.30, -4.30], [.40, -5.70], [.50, -ROUND]], spinX: still(.16), spinY: still(-.12),
      x: [[.04, .06], [.12, .12], [.34, .12], [.50, .02]], z: [[.04, 1.10], [.14, 1.26], [.30, 1.28], [.42, 1.02], [.52, 1.08]], hips: [[.05, .10], [.16, -.25], [.32, -.10]], chest: [[.03, .10], [.10, .40], [.30, .45], [.44, .3]],
      lean: [[.03, .02], [.10, -.08], [.30, -.06], [.42, .24]], bank: [[.05, -.06], [.16, -.14], [.34, -.08]], nod: [[.05, .08], [.30, .04]],
      handTurn: [[.025, .35], [.12, .70], [.32, .85], [.46, 1.1]], handLift: [[.025, .95], [.10, 1.12], [.30, 1.05], [.46, 0]], reach: [[.025, .86], [.30, .92]],
      bladeTurn: [[.025, -.90], [.10, -1.05], [.28, -.80], [.42, .3]], bladeLift: [[.025, .22], [.10, .16], [.30, .18]],
      shieldX: [[.04, .60], [.14, .72], [.32, .70]], shieldY: [[.04, -.62], [.14, -.72], [.32, -.70]], shieldZ: [[.04, 1.60], [.14, 1.62], [.32, 1.56]], shieldTurn: [[.04, -.4], [.14, -.6], [.32, -.5]], shieldTilt: [[.04, .55], [.32, .50]],
      leadX: [[.0, .52], [.06, .16], [.40, .16], [.52, .68]], leadY: [[0, -.30], [.06, -.12], [.40, -.12], [.52, -.32]], leadZ: [[0, .06], [.06, 0], [.40, 0], [.46, .08], [.52, 0]],
      rearX: [[.03, -.70], [.12, -.52], [.28, -.40], [.42, -.76]], rearZ: [[.03, 0], [.12, .34], [.28, .36], [.42, 0]], stance: [[.12, .44], [.28, .40], [.42, .34]], open: [[.1, .6], [.34, .6], [.5, 1.1]]
    }
  },
  // Under it: folded over the front knee with one hand by the sand and the other leg stretched out behind, eyes up.
  'brace:duck': {
    seconds: .52, eases: .03, times: [0, .025, .05, .08, .12, .17, .23, .30, .37, .45],
    keys: {
      x: [[.03, .06], [.09, .18], [.26, .22], [.40, .08]], z: [[.03, .90], [.08, .58], [.14, .52], [.27, .56], [.42, .98]], hips: [[.04, .55], [.27, .60]], chest: [[.04, .60], [.10, .92], [.27, .85]],
      lean: [[.03, .55], [.09, 1.02], [.27, .96], [.42, .34]], bank: [[.04, -.08], [.10, -.24], [.27, -.20]], nod: [[.04, -.06], [.12, -.16], [.27, -.12]],
      handTurn: [[.04, 1.75], [.12, 1.95], [.27, 1.85]], handLift: [[.04, -.05], [.12, .52], [.27, .46]], reach: [[.05, .94], [.27, .92]], bladeTurn: [[.04, 1.0], [.12, 1.3], [.27, 1.2]], bladeLift: [[.04, .35], [.12, .62], [.27, .66]],
      shieldX: [[.03, .72], [.09, .66], [.27, .66]], shieldY: [[.04, -.50], [.27, -.56]], shieldZ: [[.03, 1.0], [.09, .24], [.15, .17], [.27, .20], [.40, 1.2]], shieldTurn: [[.05, -.5], [.27, -.5]], shieldTilt: [[.05, .05], [.27, .10], [.40, .5]],
      leadX: [[0, .80], [.06, .98], [.30, .98], [.46, .68]], leadZ: [[0, .05], [.06, 0], [.30, 0], [.38, .08], [.46, 0]], rearX: [[.02, -.80], [.10, -.98], [.30, -.98], [.48, -.76]], rearZ: [[.02, .03], [.10, 0], [.32, 0], [.40, .06], [.48, 0]]
    }
  }
};

for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'blades', kit, shape: 'arc' });

// Stopped by a shield: `of` is the blow, `at` the moment its blade touches, and the clip goes on from that very pose. The arm is
// flung back the way it came and takes shoulder, ribs and hips along, each a moment after the last. What was off the sand
// comes down where it is, and only once she has caught herself do the feet go back to their places.
const caught = {
  lunge: {
    of: 'lunge', at: .268, seconds: .83, times: [0, .02, .04, .065, .095, .13, .17, .22, .28, .35, .42, .49, .56, .63, .70, .77],
    keys: {
      x: [[.03, .32], [.13, .04], [.24, -.06], [.42, -.04]], z: [[.04, 1.02], [.14, 1.14], [.25, .98], [.42, 1.02], [.62, 1.16]],
      hips: [[.05, -.30], [.17, .62], [.36, .66]], chest: [[.02, -.20], [.11, 1.15], [.18, 1.38], [.36, 1.12]],
      lean: [[.02, .14], [.12, -.30], [.20, -.34], [.36, .06]], bank: [[.12, -.16], [.24, -.18], [.42, -.04]], nod: [[.05, .10], [.15, -.08], [.34, .06]],
      handTurn: [[.05, 1.10], [.10, 1.75], [.17, 2.10], [.34, 1.80]], handLift: [[.05, .86], [.11, .98], [.19, .66], [.38, .05]], reach: [[.04, .84], [.11, .90], [.20, .96], [.38, .92]],
      bladeTurn: [[.03, .35], [.08, 1.20], [.14, 2.05], [.20, 2.30], [.40, 1.10]], bladeLift: [[.04, .72], [.09, 1.05], [.16, .62], [.23, .30], [.40, .36]],
      shieldX: [[.04, .30], [.14, .82], [.26, .86], [.44, .80]], shieldY: [[.05, -.74], [.14, -.86], [.26, -.62]], shieldZ: [[.05, 1.82], [.15, 2.02], [.28, 1.84]],
      shieldTurn: [[.14, -.50], [.30, -.40]], shieldTilt: [[.14, .95], [.30, .80]],
      leadX: [[.035, 1.20], [.36, 1.20], [.52, .68]], leadZ: [[.035, 0], [.36, 0], [.44, .12], [.52, 0]],
      rearX: [[.03, -.76], [.13, -.98], [.56, -.98], [.72, -.76]], rearZ: [[.03, 0], [.08, .09], [.13, 0], [.56, 0], [.64, .08], [.72, 0]],
      open: [[.14, .7], [.40, 1.0]]
    }
  },
  cross: {
    of: 'cross', at: .252, seconds: .76, times: [0, .02, .04, .065, .095, .13, .17, .22, .28, .34, .40, .46, .53, .60, .67, .72],
    keys: {
      x: [[.03, .24], [.13, -.06], [.24, -.12], [.40, -.06]], z: [[.04, 1.14], [.14, 1.20], [.24, 1.02], [.42, 1.06]],
      hips: [[.04, -.35], [.16, .68], [.34, .62]], chest: [[.02, -.05], [.10, .95], [.17, 1.30], [.34, 1.05]],
      lean: [[.02, .04], [.11, -.30], [.20, -.32], [.36, .08]], bank: [[.12, -.20], [.23, -.20], [.42, -.04]], nod: [[.05, .10], [.15, -.08], [.34, .06]],
      handTurn: [[.04, 1.20], [.095, 1.95], [.16, 2.30], [.34, 1.90]], handLift: [[.05, .62], [.12, .72], [.20, .42], [.36, -.10]], reach: [[.05, .94], [.20, .97], [.38, .93]],
      bladeTurn: [[.03, 1.45], [.08, 2.30], [.14, 2.80], [.20, 2.90], [.40, 1.10]], bladeLift: [[.05, .62], [.12, .80], [.20, .38], [.40, .34]],
      shieldX: [[.05, .10], [.15, .62], [.30, .82]], shieldY: [[.05, -1.10], [.15, -.80], [.30, -.50]], shieldZ: [[.05, 2.06], [.16, 1.96], [.30, 1.86]],
      shieldTurn: [[.15, -.75], [.30, -.50]], shieldTilt: [[.15, .85], [.30, .85]],
      leadX: [[.03, .84], [.34, .84], [.48, .68]], leadZ: [[.03, 0], [.34, 0], [.41, .09], [.48, 0]],
      rearX: [[.02, -.76], [.12, -1.02], [.50, -1.02], [.66, -.76]], rearZ: [[.02, 0], [.07, .10], [.12, 0], [.50, 0], [.58, .09], [.66, 0]],
      open: [[.14, .7], [.40, 1.0]]
    }
  },
  // All of her was behind it, so all of her is thrown back: she lands, both blades bounce up over her head, and it takes her a
  // step to find her feet.
  leap: {
    of: 'leap', at: .443, seconds: .75, times: [0, .02, .04, .065, .095, .13, .17, .21, .26, .32, .38, .44, .50, .57, .64, .70],
    keys: {
      x: [[.04, .30], [.14, -.06], [.26, -.18], [.42, -.10]], z: [[.05, .98], [.13, .86], [.24, .92], [.42, 1.06]],
      hips: [[.05, .05], [.18, .50], [.36, .46]], chest: [[.05, .10], [.15, .62], [.36, .66]],
      lean: [[.03, .30], [.12, -.26], [.21, -.38], [.38, .12]], bank: [[.14, -.10], [.40, 0]], nod: [[.05, .10], [.16, -.10], [.36, .06]],
      handTurn: [[.05, .20], [.14, .75], [.34, 1.05]], handLift: [[.04, .85], [.09, 1.45], [.18, 1.30], [.36, .10]], reach: [[.05, .92], [.36, .92]],
      bladeTurn: [[.05, .15], [.16, .60], [.38, .10]], bladeLift: [[.035, 1.15], [.08, 1.95], [.15, 2.15], [.24, 1.70], [.40, .55]],
      shieldX: [[.04, .75], [.10, .55], [.20, .50], [.36, .72]], shieldY: [[.05, -.42], [.18, -.62], [.36, -.46]], shieldZ: [[.04, 2.10], [.09, 2.55], [.18, 2.62], [.36, 1.80]],
      shieldTurn: [[.05, -.1], [.18, -.4], [.36, -.7]], shieldTilt: [[.035, 1.0], [.09, 1.80], [.18, 1.70], [.36, .95]],
      leadX: [[.03, 1.12], [.12, 1.12], [.24, .62], [.36, .62], [.44, .68]], leadZ: [[.02, 0], [.12, 0], [.18, .14], [.24, 0]],
      rearX: [[.05, -.62], [.26, -.62], [.38, -1.0], [.56, -1.0], [.68, -.76]], rearZ: [[.05, 0], [.26, 0], [.32, .12], [.38, 0], [.56, 0], [.62, .07], [.68, 0]],
      open: [[.10, .9], [.40, 1.0]]
    }
  }
};
// Where each part of her is at a moment of a blow.
const midway = ({ keys, seconds, once = {} }, time) => Object.fromEntries(Object.entries(guard).map(([key, rest]) => [key, curve([[0, rest], ...keys[key] ?? [], [seconds, once[key] ?? rest]])(time)]));
for (const [name, clip] of Object.entries(caught)) {
  const from = midway(blows[clip.of], clip.at);
  clip.keys = Object.fromEntries(Object.entries(from).map(([key, spot]) => [key, [[0, spot], ...clip.keys[key] ?? []]]));
  Object.assign(clip, { weapon: 'blades', kit, eases: .03, name });
}

const AGO = [0, .006, .012, .018, .024, .030, .036, .042];
// Which smears a clip shows, and the dagger's own.
function smeared(clip, blow) {
  const at = animate({ ...blow, kit: { ...kit, drape: null } }), within = ([from, to] = [1, 0], time) => time >= from && time <= to;
  const edge = time => { const { handL, off } = at(Math.max(0, time)).joints; return [handL, add(handL, off, DAGGER)]; };
  return {
    ...clip, ...blow.again && { again: blow.again },
    poses: clip.poses.map((pose, i) => {
      const time = clip.times[i], quick = size(sub(edge(time)[1], edge(time - .016)[1])) / .016;
      return { ...pose, wake: within(blow.smears, time) ? pose.wake : null, ...within(blow.flicks, time) && quick > 16 && { flick: AGO.map(ago => edge(time - ago)) } };
    })
  };
}
// Dying she lets go of the dagger as well, and it falls to her other side.
function disarmed(clip, death) {
  const at = animate({ ...death, weapon: 'blades', kit: { ...kit, drape: null } }), then = death.drops + .05, { handL, off } = at(then).joints, before = at(then - .02).joints.handL;
  return { ...clip, poses: clip.poses.map((pose, i) => {
    if (clip.times[i] < then) return pose;
    const { handR, aim, side } = falling(handL, add([0, -.8, 0], sub(handL, before), .4 / .02), off, clip.times[i] - then);
    return { ...pose, dagger: { at: handR, aim, side } };
  }) };
}

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
// She never stands still: from one foot to the other and back, each blade drawing a small circle.
function idle() {
  const seconds = 1.1, up = (t, late = 0) => Math.max(0, wave(t, late));
  return cycle('blades:idle', seconds, 10, t => [{
    ...guard, anchor: .08 * wave(t, .05), x: .10 * wave(t), z: guard.z + .08 * Math.abs(wave(t)) - .05, hips: guard.hips + .10 * wave(t, .03), lean: guard.lean + .04 * wave(t, .08), bank: -.11 * wave(t, .20),
    chest: guard.chest + .13 * wave(t, .10), handTurn: guard.handTurn + .13 * wave(t, .16), handLift: guard.handLift + .13 * round(t - .16), bladeTurn: guard.bladeTurn + .28 * wave(t, .22), bladeLift: guard.bladeLift + .15 * round(t - .22),
    shieldX: guard.shieldX + .05 * round(t - .1), shieldZ: guard.shieldZ + .07 * wave(t, .1), shieldTurn: guard.shieldTurn - .26 * wave(t, .2), shieldTilt: guard.shieldTilt + .22 * round(t - .2),
    leadZ: .13 * up(t, .5), rearZ: .13 * up(t), leadX: guard.leadX + .04 * up(t, .5), rearX: guard.rearX + .05 * up(t)
  }, -.11 * wave(t)], { wind: breeze(1.1, seconds, 1, .5), who: 'blades', hangs: HANGS });
}
// Low and long, both blades swept back beside her like wings.
function run(count = 12) {
  const { strideLength } = loadSprites(), seconds = .58;
  return cycle('blades:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .50, swung = late => .34 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.20, stance: .20, open: .05, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.24 - .06 * drop(.08), hips: .42 * swing, chest: .06 - .34 * swing, lean: .56 + .04 * drop(.12), bank: .05 * wave(t), nod: -.04,
      handTurn: 2.35 - .22 * round(t - .57), handLift: -.42 + .10 * drop(.2), reach: .93, bladeTurn: 2.55 - .12 * round(t - .63), bladeLift: -.02 + .10 * drop(.24),
      shieldX: -.28 + .16 * round(t - .06), shieldY: -.92, shieldZ: 1.36 - .05 * drop(.17), shieldTurn: -2.45, shieldTilt: .12 + .10 * drop(.24)
    }, .05 * wave(t)];
  }, { wind: breeze(strideLength / seconds * 1.15, seconds, 2, .20), who: 'blades', hangs: HANGS });
}

const samples = () => {
  const own = { kick: null, ...guards, ...wounds };
  return [
    ...Object.entries(blows).map(([name, blow]) => smeared(describe([[`blades:${name}`, blow]])[0], blow)),
    ...describe(Object.entries(caught).map(([name, clip]) => [`blades:caught:${name}`, clip])), idle(), run(),
    ...reactions('blades', 'blades:', own).map(clip => { const death = deaths[clip.name.slice(7)]; return death ? disarmed(clip, death) : clip; })
  ];
};

module.exports = { samples, blows, caught, guards, wounds, guard, kit, HANGS, loops: { idle, run } };
