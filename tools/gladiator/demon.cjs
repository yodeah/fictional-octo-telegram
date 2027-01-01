// The demon lord: a long sword in one hand and fire in the other, two wings and a tail. He is made to stand alone against two or three
// (docs/showcase-plan.md). Told in the form of knight.cjs, whose wards he shares.
const { kits, describe, curve, add } = require('./blows.cjs');
const { hang, breeze, things } = require('./cloth.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { cycle, wounds } = require('./axe.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reactions, moves } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');
const knight = require('./knight.cjs');

// Upright and in no hurry: the sword low and wide on his right, its point at the man, and the left hand open before his chest, where the fire is.
const guard = {
  x: 0, z: 1.34, hips: .26, chest: .40, lean: .02, bank: 0, nod: .02,
  handTurn: .72, handLift: -.80, reach: .88, bladeTurn: -.42, bladeLift: .30, edge: 0,
  shieldX: .50, shieldY: -.56, shieldZ: 1.72, shieldTurn: -.25, shieldTilt: 1.15,
  leadX: .46, leadY: -.28, leadZ: 0, rearX: -.50, stance: .32, rearZ: 0, open: .55, spin: 0, spinX: 0, spinY: 0
};
// The same told the other way round over the pole, for what begins with a turn of the blade: `ROOF` is the knight's.
const over = c => [c.bladeTurn + Math.PI, Math.PI - c.bladeLift], ROOF = over(knight.guard), OVER = over(guard);
const LENGTH = 1.12;
// How much bigger than the others he is in the end (`size` in live_kit.py). His strides are as much longer.
const SIZE = 1.15;

const HANGS = {
  skirt: { ...things.skirt, kilos: 1.5 },
  // Heavy enough to hang and light enough to swing out behind him when he turns.
  tail: { columns: 1, rows: 9, gap: .135, air: 2.2, kilos: 1.1, heavy: .75, tops: .10, skin: .10, start: [-1, .15, -.7], root: ({ hips, front }) => add(add(hips, front, -.24), [0, 0, 1], .02) }
};
const kit = kits.demon = {
  guard, clothes: wardrobe.demon, length: LENGTH, smear: 30, face: [.35, .25, .90],
  loads: j => [[held.greatsword, add(j.handR, j.aim, .35)]],
  drape: track => hang(track, HANGS)
};

// What his wings do in a move, as keys of [seconds, value]: `open` from folded behind him to spread, `lift` up or down about the shoulder, and
// `wrap` round before him like a cloak. Who says nothing has them as at rest.
const RESTS = { open: .20, lift: 0, wrap: 0 };

const blows = {
  // Up on his toes with both wings over him; then wings, back and arm all come down at once, and the point goes in where the man stood.
  cleave: {
    strikes: 'greatsword', contact: .54, seconds: 1.28,
    times: [0, .05, .10, .15, .20, .26, .32, .38, .43, .47, .495, .515, .53, .54, .555, .575, .60, .64, .70, .78, .87, .96, 1.05, 1.15, 1.23],
    keys: {
      x: [[.14, -.16], [.36, -.24], [.54, .42], [.63, .58], [.84, .52], [1.08, .06]], z: [[.13, 1.18], [.38, 1.42], [.47, 1.36], [.55, 1.04], [.63, .92], [.84, .98], [1.10, 1.30]],
      hips: [[.14, .55], [.38, .72], [.50, -.10], [.61, -.48], [.84, -.40], [1.10, .20]], chest: [[.16, .85], [.40, 1.08], [.53, .06], [.63, -.62], [.85, -.55], [1.11, .30]],
      lean: [[.14, .06], [.38, -.26], [.54, .32], [.63, .56], [.84, .46], [1.08, .06]], bank: [[.36, -.10], [.62, .10], [.86, .06]], nod: [[.36, -.02], [.62, .06], [.90, .04]],
      handTurn: [[.14, .85], [.36, .55], [.45, .35], [.54, -.22], [.64, -.52], [.85, -.46], [1.08, .50]], handLift: [[.12, .05], [.26, .90], [.38, 1.18], [.46, 1.02], [.54, .02], [.60, -.55], [.68, -.70], [.86, -.66]],
      reach: [[.20, .84], [.38, .86], [.54, .975], [.64, .93], [.86, .88]], bladeTurn: [[.14, 0], [.38, .06], [.54, -.10], [.64, -.16], [.86, -.14]],
      bladeLift: [[.12, 1.10], [.26, 2.00], [.39, 2.56], [.46, 2.22], [.50, 1.40], [.54, .18], [.58, -.34], [.66, -.62], [.86, -.55], [1.02, -.05]], edge: [[.40, 0], [.47, 1], [.66, 1], [.86, 0]],
      shieldX: [[.18, .84], [.38, .94], [.54, .28], [.64, -.24], [.86, -.18], [1.08, .36]], shieldY: [[.38, -.38], [.54, -.74], [.64, -.88], [.86, -.84]], shieldZ: [[.18, 1.86], [.38, 1.98], [.54, 1.64], [.64, 1.36], [.86, 1.36]],
      shieldTurn: [[.38, 0], [.64, 1.2], [.86, 1.1]], shieldTilt: [[.38, .60], [.64, -.10], [.86, 0]],
      leadX: [[.32, .46], [.52, 1.06], [.90, 1.06], [1.10, .46]], leadZ: [[.32, 0], [.43, .17], [.52, 0], [.90, 0], [1.00, .11], [1.10, 0]],
      rearX: [[.04, -.50], [.15, -.66], [.52, -.66], [.68, -.36], [.92, -.36], [1.16, -.50]], rearZ: [[.04, 0], [.09, .06], [.15, 0], [.52, 0], [.60, .10], [.68, 0], [.92, 0], [1.04, .08], [1.16, 0]],
      open: [[.20, .7], [.54, .35], [.90, .4], [1.12, .55]]
    },
    wings: { open: [[.12, .30], [.36, .95], [.46, .92], [.62, .70], [.90, .45]], lift: [[.14, .10], [.38, .62], [.46, .55], [.56, -.35], [.66, -.55], [.90, -.10]] }
  },
  // One turn of the hips and the long blade goes round flat, from far behind him to far behind him: whoever stands before him is in it.
  reap: {
    strikes: 'greatsword', contact: .46, seconds: 1.14,
    times: [0, .05, .10, .15, .20, .26, .31, .35, .38, .405, .425, .445, .46, .475, .495, .52, .56, .62, .70, .79, .88, .97, 1.06],
    keys: {
      x: [[.14, -.12], [.33, -.18], [.46, .30], [.56, .42], [.76, .36], [1.00, .05]], z: [[.13, 1.16], [.33, 1.06], [.46, 1.02], [.57, 1.00], [.76, 1.06], [1.00, 1.32]],
      hips: [[.14, .70], [.32, .92], [.43, .02], [.56, -.62], [.76, -.54], [.99, .18]], chest: [[.15, 1.00], [.34, 1.32], [.46, .06], [.57, -.98], [.77, -.88], [1.00, .30]],
      lean: [[.14, .08], [.33, .06], [.46, .24], [.57, .30], [.77, .22], [1.00, .04]], bank: [[.33, .12], [.46, 0], [.57, -.14], [.77, -.10]], nod: [[.33, .02], [.57, .02]],
      handTurn: [[.14, 1.30], [.33, 1.92], [.41, 1.10], [.46, .06], [.51, -.70], [.58, -1.02], [.77, -.96], [.98, .20]], handLift: [[.14, -.30], [.33, -.04], [.46, -.12], [.58, -.06], [.77, -.20], [.98, -.70]],
      reach: [[.14, .90], [.33, .92], [.46, .975], [.58, .88], [.78, .82]], bladeTurn: [[.14, 1.20], [.33, 2.36], [.39, 1.80], [.43, .80], [.46, .02], [.50, -.90], [.57, -1.80], [.77, -1.70], [.97, -.75]],
      bladeLift: [[.14, .30], [.33, .22], [.43, .04], [.46, .02], [.57, .08], [.77, .18]], edge: [[.26, 0], [.36, 1], [.56, 1], [.76, 0]],
      shieldX: [[.14, .72], [.33, .86], [.46, .12], [.57, -.42], [.77, -.38], [1.00, .40]], shieldY: [[.14, -.34], [.33, -.10], [.46, -.72], [.57, -.86], [.77, -.84]], shieldZ: [[.33, 1.62], [.46, 1.70], [.57, 1.86], [.77, 1.74]],
      shieldTurn: [[.33, .1], [.57, -2.0], [.77, -1.9]], shieldTilt: [[.33, .70], [.57, .50], [.77, .60]],
      leadX: [[.26, .46], [.435, .88], [.82, .88], [1.02, .46]], leadZ: [[.26, 0], [.36, .13], [.435, 0], [.82, 0], [.92, .10], [1.02, 0]],
      rearX: [[.04, -.50], [.15, -.66], [.44, -.66], [.60, -.40], [.84, -.40], [1.07, -.50]], rearZ: [[.04, 0], [.09, .06], [.15, 0], [.44, 0], [.52, .09], [.60, 0], [.84, 0], [.95, .07], [1.07, 0]],
      open: [[.30, .9], [.48, .5], [.84, .5], [1.04, .55]]
    },
    wings: { open: [[.14, .35], [.33, .62], [.46, .85], [.60, .80], [.86, .35]], lift: [[.33, -.10], [.50, .22], [.80, .05]] }
  },
  // All of him in one line behind the point, one wing-beat long.
  pierce: {
    strikes: 'greatsword', contact: .36, seconds: .98, shape: 'thrust', speed: 26,
    times: [0, .04, .08, .12, .165, .21, .25, .28, .305, .325, .345, .36, .38, .41, .46, .53, .60, .68, .76, .84, .92],
    keys: {
      x: [[.12, -.24], [.25, -.30], [.36, .62], [.43, .80], [.60, .76], [.85, .06]], z: [[.12, 1.12], [.25, 1.06], [.36, 1.00], [.43, .92], [.60, .94], [.86, 1.30]],
      hips: [[.12, .80], [.24, .92], [.345, -.56], [.43, -.82], [.60, -.76], [.86, .16]], chest: [[.13, 1.05], [.255, 1.20], [.362, -.62], [.44, -.98], [.61, -.92], [.87, .30]],
      lean: [[.12, 0], [.25, -.08], [.36, .32], [.43, .44], [.61, .38], [.84, .06]], nod: [[.25, 0], [.43, -.08], [.62, -.06]],
      handTurn: [[.12, 1.36], [.25, 1.52], [.31, .74], [.362, -.08], [.61, -.10], [.84, .60]], handLift: [[.12, .02], [.25, .12], [.362, .08], [.61, .04], [.82, -.70]], reach: [[.12, .70], [.25, .60], [.362, .975], [.59, .96], [.82, .86]],
      bladeTurn: [[.12, 0], [.25, -.03], [.36, -.04], [.62, -.04]], bladeLift: [[.12, .12], [.25, .10], [.36, .03], [.62, .03]],
      shieldX: [[.12, .92], [.25, 1.02], [.36, .10], [.43, -.50], [.60, -.48], [.84, .40]], shieldY: [[.25, -.30], [.36, -.74], [.43, -.68], [.60, -.68]], shieldZ: [[.25, 1.86], [.36, 1.72], [.43, 1.78], [.60, 1.72]],
      shieldTurn: [[.25, 0], [.43, 2.7], [.60, 2.7]], shieldTilt: [[.25, .30], [.43, .30], [.60, .30]],
      leadX: [[.06, .46], [.13, .34], [.23, .36], [.35, 1.36], [.64, 1.36], [.85, .46]], leadZ: [[.06, 0], [.095, .07], [.13, 0], [.22, 0], [.29, .20], [.35, 0], [.64, 0], [.75, .12], [.85, 0]],
      rearX: [[.29, -.50], [.43, -.18], [.64, -.18], [.91, -.50]], rearZ: [[.29, 0], [.36, .10], [.43, .03], [.62, .02], [.78, .10], [.91, 0]], open: [[.12, .8], [.36, .3], [.64, .3], [.86, .55]]
    },
    wings: { open: [[.12, .55], [.25, .80], [.36, .45], [.46, .30], [.70, .35]], lift: [[.12, .20], [.25, .45], [.36, -.35], [.48, -.40], [.74, 0]] }
  },
  // Out of nowhere, off the sand, the sword up behind his head in a fist that everybody else needs both hands for. The one who has it coming does not see it.
  ambush: {
    strikes: 'greatsword', contact: .62, seconds: 1.42,
    times: [0, .05, .10, .15, .20, .25, .30, .36, .42, .48, .52, .55, .575, .595, .61, .62, .635, .655, .68, .72, .79, .88, .98, 1.08, 1.18, 1.28, 1.36],
    keys: {
      x: [[.12, -.10], [.30, -.12], [.50, -.06], [.62, .46], [.71, .60], [.96, .54], [1.24, .06]], z: [[.13, .98], [.30, 1.62], [.44, 1.78], [.52, 1.74], [.62, .98], [.70, .74], [.96, .82], [1.24, 1.28]],
      hips: [[.13, .45], [.44, .62], [.58, -.10], [.70, -.42], [.96, -.34], [1.24, .20]], chest: [[.13, .70], [.46, 1.00], [.61, .02], [.71, -.56], [.97, -.48], [1.25, .30]],
      lean: [[.13, .40], [.30, -.10], [.48, -.36], [.62, .44], [.71, .82], [.97, .66], [1.24, .08]], bank: [[.44, -.10], [.70, .08]], nod: [[.13, .04], [.48, .08], [.70, .06]],
      handTurn: [[.13, .80], [.46, .40], [.54, .30], [.62, -.18], [.72, -.40], [.97, -.36], [1.22, .50]], handLift: [[.12, -.60], [.30, .80], [.46, 1.24], [.54, 1.12], [.62, -.04], [.69, -.66], [.78, -.76], [.98, -.72]],
      reach: [[.30, .84], [.48, .84], [.62, .975], [.72, .94], [.98, .88]], bladeTurn: [[.13, 0], [.46, .05], [.62, -.08], [.72, -.10], [.98, -.10]],
      bladeLift: [[.12, .60], [.30, 1.90], [.47, 2.70], [.54, 2.40], [.585, 1.50], [.62, .16], [.66, -.36], [.74, -.60], [.98, -.52], [1.16, 0]], edge: [[.48, 0], [.55, 1], [.74, 1], [.98, 0]],
      shieldX: [[.13, .60], [.46, .70], [.62, .60], [.72, .10], [.98, .10], [1.22, .46]], shieldY: [[.13, -.60], [.46, -.66], [.62, -.74], [.72, -.98], [.98, -.90]], shieldZ: [[.13, 1.20], [.46, 2.40], [.55, 2.30], [.62, 1.70], [.72, 1.24], [.98, 1.30]],
      shieldTurn: [[.46, -.1], [.72, 1.0], [.98, .9]], shieldTilt: [[.46, 1.10], [.72, .10], [.98, .20]],
      leadX: [[.16, .46], [.34, .34], [.50, .44], [.615, 1.02], [1.02, 1.02], [1.24, .46]], leadZ: [[.16, 0], [.30, .44], [.44, .72], [.52, .62], [.615, 0], [1.02, 0], [1.13, .12], [1.24, 0]],
      rearX: [[.16, -.50], [.34, -.62], [.50, -.90], [.63, -.74], [.74, -.50], [1.06, -.50]], rearZ: [[.17, 0], [.30, .34], [.44, .62], [.52, .56], [.63, .12], [.72, 0], [1.06, 0]], open: [[.13, .9], [.36, .4], [.62, .5], [1.02, .6], [1.26, .55]]
    },
    wings: { open: [[.10, .35], [.28, 1], [.52, 1], [.66, .80], [1.00, .50]], lift: [[.12, .50], [.24, -.30], [.44, .70], [.52, .66], [.64, -.45], [.76, -.55], [1.06, -.05]] }
  },
  // He closes his wings round himself and what is in there grows brighter; then all of him opens at once and it goes out over the sand on every side.
  nova: {
    strikes: 'flame', contact: .86, seconds: 1.56, shape: 'thrust', speed: 34, eases: .05,
    times: [0, .06, .12, .18, .25, .33, .42, .52, .62, .71, .77, .80, .82, .84, .86, .88, .91, .96, 1.04, 1.14, 1.24, 1.34, 1.44, 1.51],
    keys: {
      x: [[.30, .02], [.74, .04], [.88, -.06], [1.14, -.04]], z: [[.24, 1.08], [.60, .92], [.76, .86], [.86, 1.40], [.94, 1.52], [1.14, 1.48], [1.42, 1.34]],
      hips: [[.30, .06], [.76, 0], [.90, .20]], chest: [[.30, .06], [.76, -.06], [.90, .16], [1.16, .20]], lean: [[.26, .34], [.60, .52], [.76, .60], [.87, -.22], [.96, -.34], [1.16, -.26], [1.42, .02]], nod: [[.30, .12], [.76, .16], [.88, -.10], [1.16, -.08]],
      handTurn: [[.30, .36], [.62, .10], [.76, .02], [.87, 1.30], [.97, 1.50], [1.18, 1.40]], handLift: [[.30, -.62], [.76, -.56], [.87, .22], [.97, .38], [1.18, .20], [1.40, -.70]], reach: [[.30, .64], [.76, .54], [.87, .96], [1.18, .95]],
      bladeTurn: [[.30, -.70], [.62, -1.10], [.76, -1.16], [.87, .90], [.97, 1.50], [1.18, 1.36]], bladeLift: [[.30, .80], [.76, .96], [.87, .50], [.97, .30], [1.18, .28]],
      shieldX: [[.30, .52], [.62, .46], [.76, .42], [.87, .10], [.97, .04], [1.18, .08]], shieldY: [[.30, -.30], [.62, -.10], [.76, -.04], [.87, -1.12], [.97, -1.26], [1.18, -1.18]], shieldZ: [[.30, 1.44], [.62, 1.34], [.76, 1.24], [.87, 2.16], [.97, 2.34], [1.18, 2.16]],
      shieldTurn: [[.76, .4], [.90, -1.4], [1.18, -1.3]], shieldTilt: [[.76, 1.2], [.90, .70], [1.18, .70]],
      leadX: [[.06, .46], [.18, .40], [1.20, .40], [1.36, .46]], leadZ: [[.06, 0], [.12, .06], [.18, 0], [1.20, 0], [1.28, .06], [1.36, 0]], leadY: [[.06, -.28], [.18, -.38], [1.20, -.38], [1.36, -.28]], open: [[.26, 1.0], [.76, 1.1], [.90, .5], [1.24, .55]]
    },
    wings: { open: [[.16, .45], [.40, .62], [.76, .60], [.86, 1], [1.16, 1], [1.42, .35]], wrap: [[.16, .10], [.42, 1], [.77, 1.06], [.84, .20], [.90, -.10], [1.20, 0]], lift: [[.40, -.12], [.76, -.18], [.88, .34], [1.00, .42], [1.20, .16]] }
  },
  // A ball of it out of the left hand, over the shoulder, with the whole chest behind it. The sword swings back to keep him in balance.
  fire: {
    strikes: 'flame', contact: .48, seconds: 1.06, shape: 'thrust', speed: 26, eases: .05,
    times: [0, .05, .10, .15, .21, .27, .33, .38, .415, .44, .46, .48, .50, .53, .58, .66, .75, .84, .93, 1.01],
    keys: {
      x: [[.24, -.16], [.36, -.18], [.48, .28], [.58, .36], [.80, .16]], z: [[.24, 1.24], [.36, 1.26], [.48, 1.16], [.58, 1.12], [.92, 1.32]], hips: [[.24, -.18], [.36, -.26], [.47, .55], [.62, .66], [.86, .36]], chest: [[.24, -.42], [.37, -.56], [.48, .92], [.60, 1.14], [.86, .60]],
      lean: [[.24, -.12], [.36, -.18], [.48, .20], [.60, .28], [.84, .08]], bank: [[.34, .10], [.52, -.08], [.70, -.04]], nod: [[.34, .02], [.50, -.02]],
      shieldX: [[.12, .10], [.26, -.22], [.37, -.18], [.48, 1.12], [.58, 1.16], [.82, .74]], shieldY: [[.12, -.86], [.26, -.92], [.37, -.84], [.48, -.24], [.60, -.02], [.84, -.40]], shieldZ: [[.12, 1.90], [.26, 2.26], [.37, 2.36], [.43, 2.36], [.48, 2.02], [.60, 1.52], [.84, 1.62]],
      shieldTurn: [[.30, -.6], [.48, .1], [.62, .5]], shieldTilt: [[.30, 1.5], [.42, 1.5], [.50, .2], [.62, -.3], [.86, .8]],
      handTurn: [[.24, .60], [.37, .55], [.50, 1.30], [.62, 1.46], [.84, .96]], handLift: [[.24, -.66], [.37, -.60], [.50, -.46], [.62, -.40], [.84, -.70]], bladeTurn: [[.36, -.35], [.52, .60], [.64, .80], [.86, -.10]], bladeLift: [[.36, .34], [.60, .16], [.86, .26]],
      leadX: [[.24, .46], [.44, .86], [.72, .86], [.92, .46]], leadZ: [[.24, 0], [.35, .13], [.44, 0], [.72, 0], [.82, .09], [.92, 0]], rearX: [[.04, -.50], [.14, -.62], [.76, -.62], [.96, -.50]], rearZ: [[.04, 0], [.09, .06], [.14, 0], [.76, 0], [.86, .06], [.96, 0]]
    },
    wings: { open: [[.20, .45], [.37, .60], [.50, .34], [.80, .24]], lift: [[.20, .10], [.37, .24], [.50, -.20], [.80, 0]] }
  }
};
// The sword goes point down into the sand, and from there the ice runs out over it on every side.
blows.rime = {
  strikes: 'flame', contact: .56, seconds: 1.22, shape: 'thrust', speed: 14, eases: .05,
  times: [0, .06, .12, .18, .25, .32, .39, .45, .49, .52, .54, .56, .58, .62, .70, .80, .90, 1.00, 1.09, 1.17],
  keys: {
    x: [[.30, -.06], [.44, -.08], [.56, .16], [.66, .18], [.90, .14], [1.10, .02]], z: [[.14, 1.26], [.34, 1.44], [.45, 1.46], [.56, 1.02], [.64, .90], [.90, .92], [1.12, 1.30]],
    hips: [[.30, .30], [.56, .05], [.90, .05]], chest: [[.30, .42], [.45, .46], [.56, .04], [.66, -.04], [.90, 0], [1.10, .36]], lean: [[.30, -.16], [.45, -.22], [.56, .34], [.66, .44], [.90, .38], [1.10, .04]], nod: [[.32, .10], [.56, .06], [.66, -.18], [.90, -.16]],
    handTurn: [[.16, .40], [.34, .10], [.46, .06], [.57, .04], [.90, .06], [1.10, .60]], handLift: [[.16, .20], [.32, .74], [.46, .82], [.56, -.16], [.62, -.30], [.90, -.28], [1.10, -.70]], reach: [[.20, .80], [.46, .84], [.57, .80], [.90, .78], [1.10, .86]],
    bladeTurn: [[.16, -.10], [.34, 0], [.90, 0], [1.10, -.36]], bladeLift: [[.14, -.50], [.30, -1.30], [.46, -1.38], [.57, -1.42], [.90, -1.42], [1.06, -.30]],
    shieldX: [[.18, .30], [.34, .20], [.45, .18], [.56, -.10], [.66, -.22], [.90, -.18], [1.12, .44]], shieldY: [[.34, -.92], [.45, -.98], [.56, -1.06], [.90, -1.04], [1.12, -.60]], shieldZ: [[.34, 2.10], [.45, 2.16], [.56, 1.60], [.66, 1.44], [.90, 1.46], [1.12, 1.70]],
    shieldTurn: [[.45, -.8], [.66, -1.4], [.90, -1.3]], shieldTilt: [[.45, .9], [.66, .2], [.90, .3]],
    leadX: [[.36, .46], [.54, .66], [.92, .66], [1.08, .46]], leadZ: [[.36, 0], [.45, .12], [.54, 0], [.92, 0], [1.00, .08], [1.08, 0]], open: [[.30, .5], [.60, .7], [.92, .7], [1.10, .55]]
  },
  wings: { open: [[.16, .40], [.38, .90], [.48, .85], [.60, 1], [.92, .80], [1.14, .30]], lift: [[.34, .55], [.47, .60], [.58, -.30], [.70, -.12], [.92, 0]] }
};
// He bends to the sand and lifts something heavy out of it with one hand; as the arm flies up, it comes up under all of them.
blows.pillars = {
  strikes: 'flame', contact: .92, seconds: 1.52, shape: 'thrust', speed: 24, eases: .05,
  times: [0, .07, .14, .21, .29, .38, .47, .57, .67, .75, .81, .85, .88, .90, .92, .95, 1.00, 1.08, 1.18, 1.29, 1.39, 1.47],
  keys: {
    x: [[.28, .10], [.76, .06], [.92, -.06], [1.18, -.06]], z: [[.26, 1.02], [.50, .92], [.78, .98], [.92, 1.46], [1.00, 1.50], [1.20, 1.46], [1.42, 1.35]],
    hips: [[.28, .40], [.78, .46], [.92, -.06], [1.20, 0]], chest: [[.28, .10], [.78, .22], [.92, -.36], [1.00, -.44], [1.20, -.36], [1.42, .30]], lean: [[.28, .46], [.52, .56], [.78, .46], [.92, -.16], [1.00, -.24], [1.20, -.18], [1.42, .02]], nod: [[.28, -.12], [.78, -.16], [.95, -.08]],
    handTurn: [[.28, 1.10], [.78, 1.20], [.94, 1.36], [1.20, 1.30], [1.42, .80]], handLift: [[.28, -.62], [.78, -.58], [.94, -.36], [1.20, -.44], [1.42, -.76]], reach: [[.28, .84], [1.20, .90]], bladeTurn: [[.28, 1.00], [.78, 1.10], [.94, 1.40], [1.20, 1.30], [1.42, -.20]], bladeLift: [[.28, .10], [.78, .16], [.94, -.20], [1.20, -.14], [1.42, .24]],
    shieldX: [[.28, .82], [.52, .86], [.78, .80], [.87, .74], [.92, .52], [1.00, .40], [1.20, .42], [1.42, .48]], shieldY: [[.28, -.34], [.78, -.36], [.92, -.44], [1.20, -.46]], shieldZ: [[.28, .92], [.52, .78], [.78, .96], [.86, 1.36], [.92, 2.44], [1.00, 2.62], [1.20, 2.54], [1.42, 1.80]],
    shieldTurn: [[.28, .2], [.92, 0], [1.20, 0]], shieldTilt: [[.28, 1.5], [.78, 1.5], [.92, 1.3], [1.20, 1.2]], open: [[.28, .9], [.78, .9], [.95, .5], [1.24, .55]]
  },
  wings: { open: [[.20, .30], [.52, .40], [.80, .55], [.92, 1], [1.18, 1], [1.42, .35]], lift: [[.30, -.35], [.78, -.45], [.93, .70], [1.04, .80], [1.20, .55], [1.44, .05]] }
};
// The open hand goes out to them, closes, and is torn back to his ribs with all of his back behind it. The sword is already drawn for what follows.
blows.gather = {
  strikes: 'flame', contact: .46, seconds: 1.02, shape: 'thrust', speed: 12, eases: .05,
  times: [0, .05, .10, .15, .21, .27, .33, .38, .41, .435, .46, .485, .52, .58, .66, .75, .84, .92, .98],
  keys: {
    x: [[.24, .20], [.36, .24], [.48, -.14], [.58, -.22], [.76, -.16], [.94, 0]], z: [[.24, 1.22], [.36, 1.18], [.48, 1.10], [.58, 1.04], [.76, 1.10], [.94, 1.32]],
    hips: [[.24, -.30], [.36, -.34], [.48, .50], [.60, .66], [.80, .50]], chest: [[.24, -.56], [.36, -.62], [.48, .66], [.58, .98], [.80, .80], [.96, .44]], lean: [[.24, .16], [.36, .20], [.48, -.10], [.58, -.16], [.80, -.04]], nod: [[.36, -.04], [.52, .08], [.80, .04]],
    handTurn: [[.24, .70], [.36, .66], [.50, 1.30], [.62, 1.62], [.82, 1.40]], handLift: [[.24, -.62], [.36, -.56], [.52, -.26], [.64, -.16], [.82, -.34]], bladeTurn: [[.36, -.20], [.52, 1.10], [.64, 1.90], [.84, 1.30]], bladeLift: [[.36, .30], [.62, .40], [.84, .34]],
    shieldX: [[.12, .70], [.24, 1.14], [.36, 1.20], [.42, 1.10], [.47, .34], [.54, .10], [.76, .12], [.92, .44]], shieldY: [[.24, -.10], [.36, -.08], [.47, -.42], [.56, -.52], [.78, -.50]], shieldZ: [[.24, 1.80], [.36, 1.82], [.47, 1.44], [.56, 1.34], [.78, 1.40]],
    shieldTurn: [[.24, .3], [.36, .3], [.54, -.6], [.78, -.5]], shieldTilt: [[.24, .1], [.36, .1], [.50, 1.0], [.78, 1.0]],
    rearX: [[.36, -.50], [.47, -.74], [.80, -.74], [.96, -.50]], rearZ: [[.36, 0], [.42, .08], [.47, 0], [.80, 0], [.88, .07], [.96, 0]], open: [[.24, .5], [.50, .7], [.80, .7], [.96, .55]]
  },
  wings: { open: [[.14, .60], [.34, 1], [.42, 1], [.52, .50], [.80, .30]], lift: [[.24, .20], [.40, .30], [.52, -.35], [.76, 0]], wrap: [[.38, -.15], [.52, .45], [.72, .20], [.92, 0]] }
};
// No man is so quick with a blade as long as that: what a man winds up for he does in four fifths of the time, and has himself back sooner too.
const QUICK = .80, BACK = .85;
function quicker({ contact, seconds, times, keys, wings, ...blow }) {
  const at = t => Math.round((t < contact ? t * QUICK : contact * QUICK + (t - contact) * BACK) * 1e4) / 1e4, sooner = tracks => Object.fromEntries(Object.entries(tracks).map(([key, track]) => [key, track.map(([t, value]) => [at(t), value])]));
  return { ...blow, contact: at(contact), seconds: at(seconds), times: times.map(at), keys: sooner(keys), wings: sooner(wings) };
}
for (const name of ['cleave', 'reap', 'pierce', 'ambush', 'fire']) blows[name] = quicker(blows[name]);
for (const [name, blow] of Object.entries(blows)) Object.assign(blow, { weapon: 'demon', kit, shape: blow.shape ?? 'arc', name });

// The knight's wards with one hand, and without any of his effort: he stands tall where the other crouches, chin up, the left hand behind his back
// and the wings half open. Only the blade moves as fast.
const mine = ([time, value]) => [time, value === ROOF[0] ? OVER[0] : value === ROOF[1] ? OVER[1] : value];
const proud = { z: v => v + .24, lean: v => v * .4 - .09, nod: () => -.07, chest: v => v * .75 };
const single = ({ keys, ...ward }) => ({
  ...ward, keys: {
    ...Object.fromEntries(Object.entries(keys).filter(([key]) => !/^(both|slide|shield)/.test(key)).map(([key, track]) => [key, track.map(mine).map(([time, value]) => [time, proud[key]?.(value) ?? value])])),
    shieldX: [[.12, -.26], [.40, -.30], [.56, .30]], shieldY: [[.12, -.34], [.40, -.26], [.56, -.62]], shieldZ: [[.12, 1.44], [.40, 1.42], [.56, 1.62]], shieldTurn: [[.12, .6], [.40, .7]], shieldTilt: [[.12, -.2], [.40, -.2]]
  },
  wings: { open: [[.10, .62], [.24, .78], [.46, .55]], lift: [[.10, .22], [.24, .10], [.46, .05]] }
});
const guards = Object.fromEntries(['brace', 'brace:right', 'brace:deflect', 'brace:high'].map(name => [name, single(knight.guards[name])]));
Object.assign(guards, {
  // Into bats. He folds up in his wings, and at `contact` there is nothing in them any more; elsewhere they open and he stands there.
  'brace:bats': {
    contact: .22, seconds: .74, eases: .03, times: [0, .03, .06, .09, .12, .15, .18, .20, .22, .25, .29, .34, .40, .47, .55, .64],
    keys: {
      x: [[.10, .02], [.22, .04], [.40, .02]], z: [[.10, 1.12], [.22, .84], [.27, .88], [.42, 1.40], [.58, 1.36]], hips: [[.10, .10], [.22, 0], [.42, .24]], chest: [[.10, .10], [.22, -.10], [.42, .34]],
      lean: [[.10, .36], [.22, .72], [.28, .66], [.42, -.14], [.60, 0]], nod: [[.10, .10], [.22, .14], [.42, -.04]],
      handTurn: [[.12, .30], [.22, .16], [.30, .30], [.44, 1.10], [.62, .76]], handLift: [[.12, -.76], [.22, -.70], [.44, -.50]], reach: [[.12, .66], [.22, .52], [.44, .92]], bladeTurn: [[.12, -.80], [.22, -1.05], [.44, .20]], bladeLift: [[.12, .60], [.22, .86], [.44, .24]],
      shieldX: [[.10, .56], [.22, .40], [.30, .40], [.44, .30]], shieldY: [[.10, -.24], [.22, .02], [.30, 0], [.44, -.92]], shieldZ: [[.10, 1.60], [.22, 1.24], [.30, 1.30], [.44, 2.02]], shieldTilt: [[.22, 1.3], [.44, .90]], open: [[.20, .9], [.44, .5]]
    },
    wings: { open: [[.08, .55], [.20, .58], [.28, .60], [.42, 1], [.56, .60]], wrap: [[.10, .85], [.20, 1.12], [.27, 1.08], [.40, -.05], [.56, 0]], lift: [[.20, -.15], [.44, .30], [.60, .05]] }
  },
  // Out of sight: he draws one wing past his face, and what it has covered is no longer there.
  'brace:veil': {
    contact: .34, seconds: .66, eases: .03, times: [0, .04, .08, .12, .16, .20, .24, .28, .32, .36, .41, .47, .53, .60],
    keys: {
      x: [[.18, -.04], [.34, .02]], z: [[.16, 1.30], [.34, 1.16], [.52, 1.22]], hips: [[.18, .40], [.34, .10]], chest: [[.18, .70], [.34, .05], [.54, .30]], lean: [[.18, -.06], [.34, .24], [.54, .14]], nod: [[.18, 0], [.34, .12], [.54, .06]],
      shieldX: [[.14, .20], [.24, .56], [.36, .62]], shieldY: [[.14, -.80], [.24, -.40], [.36, .02], [.54, -.30]], shieldZ: [[.14, 1.90], [.24, 2.24], [.36, 1.94], [.54, 1.70]], shieldTurn: [[.14, -.8], [.36, .8]], shieldTilt: [[.14, .9], [.36, .6]],
      handTurn: [[.34, .92]], handLift: [[.34, -.86]], bladeLift: [[.34, .06]], bladeTurn: [[.34, .20]]
    },
    wings: { open: [[.14, .60], [.34, .62], [.56, .30]], wrap: [[.12, 0], [.26, .80], [.38, 1.06], [.58, .20]], lift: [[.14, .20], [.34, -.05]] }
  },
  // One beat of both wings throws him straight back, feet off the sand; he comes down low with a hand on it, and looks up.
  'brace:wings': {
    contact: .14, seconds: .96, eases: .03, travels: [[.12, 0], [.20, -.55], [.34, -2.05], [.48, -3.25], [.56, -3.60], [.60, -3.60]],
    times: [0, .03, .06, .09, .12, .15, .18, .22, .27, .32, .37, .42, .47, .52, .56, .61, .67, .74, .81, .89],
    keys: {
      x: [[.10, .06], [.20, .06], [.40, -.02], [.58, -.08], [.80, 0]], z: [[.05, 1.12], [.11, .94], [.22, 1.54], [.34, 1.76], [.46, 1.46], [.57, .86], [.64, .84], [.86, 1.26]], hips: [[.12, .30], [.36, .20], [.58, .40]], chest: [[.12, .30], [.36, .10], [.58, .60], [.80, .46]],
      lean: [[.06, .30], [.12, .40], [.22, .30], [.36, .16], [.48, .30], [.58, .74], [.66, .70], [.86, .10]], nod: [[.12, 0], [.36, -.02], [.58, -.18], [.70, -.14]],
      handTurn: [[.12, .90], [.24, 1.30], [.40, 1.50], [.58, 1.60], [.82, .90]], handLift: [[.12, -.60], [.24, -.30], [.40, .10], [.58, -.05], [.82, -.66]], bladeTurn: [[.12, .20], [.36, .90], [.58, 1.30], [.82, 0]], bladeLift: [[.12, .20], [.36, .05], [.58, .16]],
      shieldX: [[.12, .60], [.30, .62], [.46, .50], [.57, .52], [.68, .50], [.86, .48]], shieldY: [[.12, -.60], [.30, -.76], [.57, -.48], [.68, -.48]], shieldZ: [[.12, 1.30], [.30, 1.80], [.46, 1.30], [.57, .24], [.67, .22], [.86, 1.50]], shieldTurn: [[.30, -.5], [.57, -.5]], shieldTilt: [[.30, .70], [.57, .05], [.70, .05]],
      leadX: [[.12, .46], [.28, .56], [.44, .60], [.56, .74], [.74, .74], [.90, .46]], leadZ: [[.12, 0], [.22, .40], [.34, .74], [.46, .42], [.56, 0], [.74, 0], [.82, .08], [.90, 0]],
      rearX: [[.12, -.50], [.28, -.44], [.44, -.66], [.54, -.76], [.78, -.76], [.93, -.50]], rearZ: [[.12, 0], [.22, .30], [.34, .56], [.46, .24], [.54, 0], [.78, 0], [.86, .07], [.93, 0]], open: [[.12, .8], [.34, .4], [.58, .9], [.84, .6]]
    },
    wings: { open: [[.05, .85], [.12, 1], [.52, 1], [.64, .80], [.86, .30]], lift: [[.05, .55], [.11, .70], [.19, -.62], [.28, -.40], [.38, .44], [.46, .50], [.56, -.20], [.70, .10]] }
  }
});

// Struck, his wings jump; reeling he catches himself with them; dead they lie open under him or over him.
const jolted = { open: [[.06, .62], [.20, .50], [.40, .24]], lift: [[.05, .30], [.16, -.20], [.36, 0]] };
const reflexes = {
  kick: { open: [[.10, .40], [.22, .80], [.36, .70], [.60, .22]], lift: [[.12, .20], [.24, -.20], [.50, 0]] }, dash: jolted, 'hurt:fold': { ...jolted, wrap: [[.06, 0], [.16, .40], [.40, 0]] },
  'hurt:rock': { open: [[.05, .55], [.14, .95], [.30, .70], [.50, .22]], lift: [[.05, .20], [.14, .45], [.30, -.15]] }, 'hurt:turn': jolted, 'hurt:drag': jolted, 'hurt:knee': { open: [[.08, .60], [.20, .72], [.60, .45]], lift: [[.06, .40], [.18, -.40], [.50, -.20]] },
  reel: { open: [[.08, .80], [.24, 1], [.40, .70], [.62, .40]], lift: [[.08, .30], [.20, .50], [.32, -.30], [.44, .20], [.62, -.10]] },
  dead: { open: [[.08, .60], [.24, 1], [1, .92]], lift: [[.10, .30], [.30, .10], [.44, -.05], [1, -.08]] }, 'dead:knees': { open: [[.10, .50], [.50, .35], [.80, .80], [1.5, .74]], lift: [[.10, .20], [.50, -.25], [.90, .05], [1.5, -.06]] }
};

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
// He breathes, his wings rise and settle, and the open hand turns over as if something lay in it.
function idle(count = 20) {
  const seconds = 3.4;
  return { ...cycle('demon:idle', seconds, count, t => [{
    ...guard, anchor: 0, x: .025 * wave(t), z: guard.z - .014 * round(2 * t), hips: guard.hips + .025 * wave(t, .03), chest: guard.chest + .035 * wave(t, .10), lean: guard.lean + .014 * round(2 * (t - .06)), bank: .02 * wave(t, .04),
    handLift: guard.handLift + .03 * round(t - .1), bladeTurn: guard.bladeTurn + .06 * wave(t, .15), bladeLift: guard.bladeLift + .05 * round(t - .2),
    shieldX: guard.shieldX + .04 * wave(t, .2), shieldY: guard.shieldY + .03 * wave(2 * t, .1), shieldZ: guard.shieldZ + .06 * wave(t, .3), shieldTurn: guard.shieldTurn + .25 * wave(t, .3), shieldTilt: guard.shieldTilt + .15 * wave(t, .35)
  }, .025 * wave(t)], { wind: breeze(1.0, seconds, 3, .5), who: 'demon', hangs: HANGS, dress: t => ({ wings: { open: .20 + .05 * wave(t, .1), lift: .05 * wave(t, .16), wrap: 0 } }) }), seconds };
}
// Long strides, bent forward, the wings half open behind him and the sword out before him: he can strike with the next step.
function run(count = 12) {
  const { strideLength: usual } = loadSprites(), strideLength = usual / SIZE, seconds = .62;
  return cycle('demon:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .44, swung = late => .30 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.22, stance: .22, open: .10, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.30 - .06 * drop(.08), hips: .40 * swing, chest: .10 - .30 * swing, lean: .42 + .04 * drop(.12), bank: .05 * wave(t), nod: -.02,
      handTurn: .50 - .10 * round(t - .57), handLift: -.44 + .05 * drop(.2), reach: .84, bladeTurn: -.20 - .06 * round(t - .63), bladeLift: .62 + .06 * drop(.24),
      shieldX: .22 + .34 * round(t - .02), shieldY: -.52, shieldZ: 1.46 + .10 * round(t - .02), shieldTurn: .2, shieldTilt: .7
    }, .05 * wave(t)];
  }, {
    wind: breeze(strideLength / seconds * 1.15, seconds, 2, .20), who: 'demon', hangs: HANGS,
    dress: t => ({ sway: .30, loose: shaken(kit.clothes, -.022 * round(2 * (t - .2))), wings: { open: .40 + .06 * drops(t, .1), lift: .12 * drops(t, .2), wrap: -.06 } })
  });
}
const drops = (t, late) => round(2 * (t - late));

// Where his wings are belongs to a pose too, and how far a move takes him to the clip.
const all = { ...blows, ...guards, ...Object.fromEntries(Object.entries(reflexes).map(([name, wings]) => [name, { wings }])) };
function told(clip) {
  const { wings = {}, travels, seconds = clip.times?.at(-1) ?? 1 } = all[clip.name.slice('demon:'.length)] ?? {};
  const at = Object.fromEntries(Object.entries(RESTS).map(([key, rest]) => {
    const track = wings[key] ?? [], last = track.at(-1)?.[0] ?? 0;
    return [key, track.length ? curve([[0, rest], ...track, ...last < seconds ? [[seconds, rest]] : []]) : () => rest];
  }));
  const gone = travels && curve([[0, 0], ...travels]);
  return {
    ...clip, ...travels && { travel: clip.times.map(time => [Math.round(gone(time) * 1000) / 1000, 0]) },
    poses: clip.poses.map((pose, i) => ({ ...pose, wings: pose.wings ?? Object.fromEntries(Object.entries(at).map(([key, value]) => [key, value(clip.times?.[i] ?? 0)])) }))
  };
}
// Everyone's kick, with less turn in the hips: he stands taller, and his knee would twist.
const kick = { ...moves.kick, gives: { ...moves.kick.gives, hips: moves.kick.gives.hips.map(([at, turn]) => [at, turn * .85]) } };

const samples = () => [
  ...describe(Object.entries(blows).map(([name, blow]) => [`demon:${name}`, blow])), idle(), run(), ...reactions('demon', 'demon:', { ...guards, ...wounds, kick })
].map(told);

module.exports = { samples, blows, guards, guard, kit, SIZE };
