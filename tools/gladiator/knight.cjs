// Corvin, the black knight: a sword with a grip for a hand and a half, held in both, up and ready (docs/sword-handling.md). The left hand leaves
// the grip only for the shoulder charge and the kick. Told in the form of blades.cjs.
const { kits, describe, add, curve } = require('./blows.cjs');
const { hang, breeze, things } = require('./cloth.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { cycle, wounds } = require('./axe.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reactions, moves } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');
const learned = require('./knight-moves.cjs'), { caught: stops } = require('./knight-caught.cjs'), { cleared } = require('./knight-arms.cjs');

// The roof guard: left foot in front, knees soft, the hilt at his right shoulder and the blade up and a little back, loaded for a cut. `both` is
// how far the left hand is on the grip and `slide` where it takes it, behind the right one (blows.cjs); while it is free, `shieldX` to
// `shieldTilt` say where it is.
const guard = {
  x: 0, z: 1.29, hips: .30, chest: .50, lean: .05, bank: 0, nod: -.08,
  handTurn: -.11, handLift: .03, reach: .36, bladeTurn: -.28, bladeLift: 1.94, edge: 0,
  shieldX: .34, shieldY: -.62, shieldZ: 1.30, shieldTurn: -.20, shieldTilt: .35, both: 1, slide: -.20,
  leadX: .56, leadY: -.30, leadZ: 0, rearX: -.60, stance: .32, rearZ: 0, open: .6, spin: 0, spinX: 0, spinY: 0
};
// The other two he passes through. Ox: the hilt beside his head, the point at the other man's face. Plough: the hilt at his hip, the point there too.
const ox = { handTurn: -.25, handLift: .66, reach: .72, bladeTurn: -.18, bladeLift: -.12 };
const plough = { handTurn: -.03, handLift: -.70, reach: .72, bladeTurn: -.24, bladeLift: .36 };
// The roof, told the other way round, for a blow that begins with a turn of the blade and not with its fall: `bladeTurn` and `bladeLift` are the same way.
const ROOF = [guard.bladeTurn + Math.PI, Math.PI - guard.bladeLift];
// From the grip to the point, in lengths of `aim`.
const LENGTH = 1.10;

// His hair to the shoulders, seven strands from ear to ear round the back of the head, and the cloth under the plates.
const HANGS = {
  mane: {
    columns: 7, rows: 5, gap: .078, air: .8, kilos: .5, heavy: 1.8, tops: .03, skin: .085, start: [-.3, .2, -1],
    root: (_, { head, look: [x, y] = [1, 0] }, u) => {
      const a = Math.PI + u * 1.75, ahead = Math.cos(a) * .19, aside = Math.sin(a) * .20;
      return add(head, [x * ahead - y * aside, y * ahead + x * aside, -.03]);
    }
  },
  // Wool under eight plates of iron does not fly.
  skirt: { ...things.skirt, kilos: 2.6, heavy: 2, tops: -.10 }
};

const kit = kits.knight = {
  guard, clothes: wardrobe.knight, length: LENGTH, smear: 30, face: [.35, .25, .90],
  loads: j => [[held.longsword, add(j.handR, j.aim, .35)]],
  drape: track => hang(track, HANGS)
};

// The victims stand 2.7 (cleave), 2.7 (sweep), 2.65 (double), 2.95 (thrust), 1.75 (pommel), 1.5 (charge) and 2.1 (kick) ahead.
const blows = {
  // He sinks under the sword, then heaves it up past his right ear and stands tall below it, both elbows out; then hips, back and
  // arms go down after one another until the point is in the sand behind the man.
  cleave: {
    strikes: 'longsword', contact: .52, seconds: 1.30,
    times: [0, .05, .10, .15, .20, .26, .33, .39, .43, .46, .48, .50, .52, .54, .565, .60, .66, .75, .84, .93, 1.02, 1.11, 1.21],
    keys: {
      x: [[.12, -.10], [.28, -.26], [.42, -.20], [.52, .44], [.59, .60], [.80, .56], [1.06, .10]],
      z: [[.10, 1.16], [.28, 1.33], [.42, 1.35], [.52, 1.02], [.59, .86], [.80, .92], [1.08, 1.20]],
      hips: [[.12, .55], [.30, .60], [.42, .56], [.50, -.20], [.59, -.38], [.82, -.30]],
      chest: [[.12, .72], [.30, .74], [.44, .68], [.52, -.04], [.60, -.30], [.84, -.24]],
      lean: [[.10, .18], [.30, -.22], [.43, -.30], [.52, .38], [.59, .66], [.80, .58], [1.06, .16]],
      nod: [[.12, .06], [.32, .02], [.52, -.04], [.80, -.02]],
      handTurn: [[.12, -.10], [.24, -.40], [.42, -.55], [.52, -.52], [.62, -.55], [.84, -.50], [1.08, -.30]],
      handLift: [[.10, -.26], [.20, .30], [.31, 1.14], [.43, 1.24], [.48, .78], [.52, .10], [.58, -.62], [.82, -.60], [1.04, -.52]],
      reach: [[.12, .44], [.30, .80], [.43, .84], [.52, .92], [.60, .95], [.84, .90], [1.06, .66]],
      bladeTurn: [[.12, -.16], [.30, .10], [.44, .04], [.52, 0], [.62, 0], [.90, -.10]],
      bladeLift: [[.10, 1.84], [.20, 2.04], [.31, 2.36], [.43, 2.52], [.47, 2.05], [.50, 1.00], [.52, .16], [.56, -.36], [.62, -.50], [.84, -.44], [1.00, .10], [1.16, 1.20]],
      edge: [[.38, 0], [.45, 1], [.62, 1], [.80, 0]],
      leadX: [[.14, .56], [.28, .42], [.40, .44], [.505, 1.16], [.86, 1.16], [1.08, .56]],
      leadZ: [[.14, 0], [.21, .10], [.28, .04], [.40, .16], [.505, 0], [.86, 0], [.97, .13], [1.08, 0]],
      rearX: [[.04, -.60], [.14, -.70], [.50, -.70], [.62, -.46], [.92, -.46], [1.14, -.60]],
      rearZ: [[.04, 0], [.09, .05], [.14, 0], [.48, 0], [.56, .12], [.63, .04], [.92, .02], [1.04, .08], [1.14, 0]],
      open: [[.16, .6], [.44, .5], [.60, .4], [.86, .4], [1.10, .6]]
    }
  },
  // Level from behind his right hip with all the turn his back has, through the man and whoever stands beside him.
  sweep: {
    strikes: 'longsword', contact: .46, seconds: 1.16,
    times: [0, .05, .10, .15, .21, .28, .34, .375, .40, .42, .44, .46, .48, .50, .53, .57, .63, .71, .80, .89, .98, 1.07],
    keys: {
      x: [[.14, -.20], [.35, -.26], [.46, .38], [.55, .50], [.74, .42], [.96, .06]],
      z: [[.12, 1.12], [.35, 1.08], [.46, 1.10], [.55, 1.04], [.74, 1.08], [.98, 1.22]],
      hips: [[.14, .80], [.35, .95], [.435, -.20], [.53, -.70], [.74, -.62], [.98, .16]],
      chest: [[.15, 1.10], [.36, 1.38], [.46, .06], [.56, -.92], [.74, -.86], [.98, .20]],
      lean: [[.14, .16], [.36, .14], [.46, .24], [.57, .30], [.76, .26], [.98, .10]],
      bank: [[.36, .10], [.46, -.06], [.57, -.12], [.78, -.06]],
      handTurn: [[.14, .66], [.36, 1.06], [.43, .20], [.46, -.42], [.55, -1.70], [.74, -1.62], [.96, -.50]],
      handLift: [[.12, -.34], [.36, -.36], [.46, -.30], [.56, -.26], [.76, -.44], [.98, -.30]],
      reach: [[.12, .56], [.36, .66], [.46, .92], [.56, .72], [.78, .72], [.98, .52]],
      bladeTurn: [[0, ROOF[0]], [.14, 2.66], [.36, 2.75], [.40, 2.10], [.43, 1.05], [.46, .02], [.49, -.90], [.56, -2.20], [.74, -2.12], [.96, -.90]],
      bladeLift: [[0, ROOF[1]], [.14, .62], [.36, .10], [.46, .02], [.56, .02], [.74, .06], [.92, .80]],
      edge: [[.28, 0], [.38, 1], [.58, 1], [.76, 0]],
      leadX: [[.20, .56], [.31, .52], [.425, 1.04], [.78, 1.04], [.98, .56]],
      leadZ: [[.20, 0], [.33, .12], [.425, 0], [.78, 0], [.88, .12], [.98, 0]],
      rearX: [[.04, -.60], [.14, -.76], [.44, -.76], [.60, -.42], [.82, -.42], [1.04, -.60]],
      rearZ: [[.04, 0], [.09, .06], [.14, 0], [.43, 0], [.52, .10], [.60, 0], [.82, 0], [.93, .08], [1.04, 0]],
      open: [[.36, .75], [.50, .5], [.78, .5], [1.0, .6]]
    }
  },
  // Down across him from the right shoulder; then the hips turn back and tear it up the way it came.
  double: {
    strikes: 'longsword', contact: .30, again: .62, seconds: 1.24,
    times: [0, .04, .08, .12, .165, .21, .24, .26, .28, .30, .32, .35, .39, .44, .49, .53, .56, .58, .60, .62, .64, .67, .72, .79, .87, .96, 1.05, 1.15],
    keys: {
      x: [[.12, -.16], [.21, -.14], [.30, .30], [.38, .42], [.50, .36], [.62, .58], [.72, .64], [.86, .50], [1.06, .06]],
      z: [[.10, 1.18], [.20, 1.24], [.30, 1.06], [.38, .98], [.50, .94], [.62, 1.16], [.72, 1.28], [.88, 1.22]],
      hips: [[.12, .62], [.20, .66], [.285, -.38], [.37, -.62], [.50, -.70], [.60, .40], [.71, .74], [.88, .62]],
      chest: [[.12, 1.00], [.21, 1.10], [.30, -.24], [.39, -1.00], [.51, -1.10], [.62, .28], [.73, 1.04], [.88, .90]],
      lean: [[.12, -.08], [.21, -.12], [.30, .26], [.38, .40], [.50, .44], [.62, .14], [.72, -.12], [.88, -.02]],
      bank: [[.21, -.10], [.32, .10], [.50, .12], [.64, -.06], [.76, -.10]],
      handTurn: [[.12, .80], [.21, 1.05], [.30, -.12], [.37, -.95], [.50, -1.25], [.57, -.95], [.62, -.38], [.71, .10], [.86, .10]],
      handLift: [[.12, .34], [.21, .68], [.30, -.10], [.37, -.66], [.50, -.78], [.57, -.62], [.62, -.16], [.71, .62], [.86, .52], [1.04, .16]],
      reach: [[.12, .60], [.21, .70], [.30, .97], [.38, .86], [.50, .70], [.62, .92], [.72, .76], [.88, .66]],
      bladeTurn: [[0, ROOF[0]], [.12, 2.72], [.22, 2.75], [.26, 1.70], [.30, -.14], [.34, -1.05], [.40, -1.75], [.51, -2.05], [.56, -1.50], [.62, -.06], [.66, .75], [.74, 1.40], [.88, 1.10], [1.05, .20]],
      bladeLift: [[0, ROOF[1]], [.12, .98], [.22, .60], [.30, .04], [.36, -.36], [.44, -.42], [.53, -.44], [.58, -.30], [.62, .10], [.67, .62], [.76, .95], [.88, 1.20], [1.05, 1.66]],
      edge: [[.18, 0], [.25, 1], [.40, 1], [.47, .4], [.55, 1], [.70, 1], [.86, 0]],
      leadX: [[.06, .56], [.14, .46], [.19, .48], [.285, .96], [.48, .96], [.595, 1.18], [.84, 1.18], [1.04, .56]],
      leadZ: [[.06, 0], [.10, .06], [.14, 0], [.19, .02], [.24, .14], [.285, 0], [.48, 0], [.54, .08], [.595, 0], [.84, 0], [.94, .12], [1.04, 0]],
      rearX: [[.26, -.60], [.38, -.40], [.54, -.40], [.68, -.18], [.88, -.18], [1.10, -.60]],
      rearZ: [[.26, 0], [.32, .08], [.38, 0], [.54, 0], [.61, .09], [.68, .02], [.88, 0], [.99, .10], [1.10, 0]],
      open: [[.14, .6], [.30, .5], [.84, .4], [1.06, .6]]
    }
  },
  // Over the shoulder and down the line: the hilt goes back beside his ear with the point already on the man, he coils behind it, and then
  // the front foot goes out and both arms send it into his chest from above.
  thrust: {
    strikes: 'longsword', contact: .34, seconds: .98, speed: 24,
    times: [0, .04, .08, .13, .18, .23, .27, .295, .32, .34, .36, .39, .43, .49, .56, .64, .72, .81, .90],
    keys: {
      x: [[.13, -.20], [.24, -.26], [.34, .50], [.41, .66], [.54, .62], [.76, .12]],
      z: [[.12, 1.18], [.24, 1.16], [.34, 1.06], [.41, .98], [.54, 1.00], [.78, 1.18]],
      hips: [[.13, .70], [.24, .84], [.33, -.20], [.41, -.40], [.56, -.34]],
      chest: [[.14, 1.00], [.25, 1.14], [.34, -.02], [.42, -.26], [.56, -.20]],
      lean: [[.13, -.04], [.24, -.10], [.34, .30], [.42, .44], [.56, .38], [.76, .10]],
      handTurn: [[.14, .02], [.24, .16], [.34, -.40], [.42, -.44], [.56, -.38], [.78, -.16]],
      handLift: [[.13, .50], [.24, .66], [.34, .08], [.42, -.02], [.56, .02]],
      reach: [[.14, .56], [.24, .52], [.34, .92], [.42, .95], [.56, .88], [.78, .52]],
      bladeTurn: [[.14, -.16], [.24, -.12], [.34, -.02], [.56, -.04]],
      bladeLift: [[.07, 1.50], [.15, .10], [.24, -.08], [.34, -.12], [.42, -.10], [.58, .06], [.74, 1.00]],
      leadX: [[.05, .56], [.13, .46], [.23, .48], [.33, 1.30], [.60, 1.30], [.80, .56]],
      leadZ: [[.05, 0], [.09, .06], [.13, 0], [.22, 0], [.275, .18], [.33, 0], [.60, 0], [.70, .12], [.80, 0]],
      rearX: [[.29, -.60], [.42, -.36], [.62, -.36], [.86, -.60]],
      rearZ: [[.29, 0], [.35, .09], [.42, .04], [.62, .03], [.75, .09], [.86, 0]],
      open: [[.14, .6], [.34, .3], [.60, .3], [.82, .6]]
    }
  },
  // Too near for the blade: both hands heave the hilt up beside his head, and the round iron of the pommel goes into the other's face.
  pommel: {
    strikes: 'longsword', contact: .25, seconds: .76, speed: 34,
    times: [0, .035, .07, .105, .14, .17, .195, .215, .235, .25, .27, .295, .33, .38, .44, .51, .59, .68],
    keys: {
      x: [[.11, -.14], [.17, -.14], [.25, .42], [.31, .54], [.42, .50], [.60, .08]],
      z: [[.10, 1.16], [.17, 1.18], [.25, 1.24], [.32, 1.16], [.44, 1.16]],
      hips: [[.11, .74], [.17, .80], [.24, -.16], [.31, -.34], [.44, -.28]],
      chest: [[.12, 1.06], [.175, 1.14], [.25, -.04], [.32, -.36], [.44, -.30]],
      lean: [[.11, -.10], [.175, -.16], [.25, .24], [.32, .36], [.44, .26]],
      handTurn: [[.11, .10], [.175, .16], [.25, -.36], [.32, -.38], [.44, -.34]],
      handLift: [[.10, .42], [.175, .62], [.25, .16], [.32, .04], [.44, -.14]],
      reach: [[.10, .46], [.175, .50], [.25, .86], [.32, .92], [.44, .78], [.60, .50]],
      bladeTurn: [[.10, .06], [.18, .16], [.44, .20]],
      bladeLift: [[.08, 2.30], [.16, 2.72], [.21, 2.86], [.25, 2.98], [.32, 3.05], [.42, 2.76], [.56, 2.30]],
      leadX: [[.07, .56], [.13, .52], [.235, 1.00], [.44, 1.00], [.60, .56]],
      leadZ: [[.07, 0], [.17, .13], [.235, 0], [.44, 0], [.52, .11], [.60, 0]],
      rearX: [[.20, -.60], [.31, -.36], [.48, -.36], [.66, -.60]],
      rearZ: [[.20, 0], [.26, .09], [.31, 0], [.48, 0], [.57, .08], [.66, 0]],
      open: [[.16, .6], [.25, .5], [.44, .5], [.62, .6]]
    }
  },
  // The great left pauldron is a weapon too: the left hand lets go, he sinks behind it, the sword trailing in the other, and walks through him.
  charge: {
    strikes: 'shoulder', contact: .30, seconds: .90, speed: 20,
    times: [0, .04, .08, .12, .16, .20, .235, .26, .28, .30, .32, .35, .39, .45, .52, .60, .69, .79],
    keys: {
      x: [[.11, -.20], [.19, -.20], [.30, .62], [.38, .84], [.52, .78], [.74, .12]],
      z: [[.11, 1.02], [.19, 1.00], [.30, 1.16], [.39, 1.10], [.54, 1.10]],
      hips: [[.11, .60], [.19, .70], [.30, .95], [.40, 1.00], [.56, .80]],
      chest: [[.12, .70], [.20, .84], [.30, 1.34], [.40, 1.44], [.56, 1.10]],
      lean: [[.11, .30], [.20, .34], [.30, .40], [.39, .44], [.54, .26]],
      bank: [[.20, .06], [.30, -.12], [.42, -.10]], nod: [[.12, -.02], [.30, -.08], [.44, -.04]],
      both: [[.02, 1], [.09, 0], [.60, 0], [.77, 1]],
      handTurn: [[.12, .90], [.20, 1.60], [.30, 2.10], [.42, 2.20], [.60, 1.20]], handLift: [[.12, -.50], [.20, -.80], [.30, -.70], [.42, -.60], [.66, -.70]], reach: [[.12, .70], [.20, .88], [.42, .90], [.66, .80]],
      bladeTurn: [[0, ROOF[0]], [.20, 2.50], [.42, 2.40], [.64, 2.50], [.90, ROOF[0]]], bladeLift: [[0, ROOF[1]], [.12, .50], [.20, .02], [.42, -.04], [.62, .16], [.90, ROOF[1]]],
      shieldX: [[.12, .46], [.20, .40], [.30, .92], [.40, 1.08], [.56, .92], [.70, .46]], shieldY: [[.12, .20], [.20, .34], [.30, .46], [.42, .48], [.58, .36], [.70, .10]], shieldZ: [[.12, 1.60], [.20, 1.58], [.30, 1.70], [.42, 1.64], [.58, 1.62]],
      shieldTurn: [[.12, .8], [.42, 1.0]], shieldTilt: [[.12, .9], [.42, .9]],
      leadX: [[.08, .56], [.14, .50], [.28, 1.14], [.54, 1.14], [.74, .56]],
      leadZ: [[.08, 0], [.21, .15], [.28, 0], [.54, 0], [.64, .11], [.74, 0]],
      rearX: [[.24, -.60], [.38, .16], [.52, .16], [.66, -.30], [.78, -.60]],
      rearZ: [[.24, 0], [.31, .16], [.38, 0], [.52, 0], [.66, .12], [.78, 0]],
      open: [[.14, .6], [.30, .4], [.54, .4], [.76, .6]]
    }
  }
};
Object.assign(blows, Object.fromEntries(Object.entries(learned.blows).map(([name, blow]) => [name, blow.travels ? learned.grounded(blow, guard) : blow])));
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'knight', kit, shape: 'arc' });
const caught = stops(blows, guard, ROOF);
for (const clip of Object.values(caught)) Object.assign(clip, { weapon: 'knight', kit });

// Warding: out of the roof the strong of his blade, the half next to the hilt, meets the blow at `contact`, before his body and at a slant, and leads it
// off to the side it came from. Where exactly the two blades touch, and how far his is driven back, the page adds (live-ward.js).
const times = [0, .03, .06, .09, .12, .15, .18, .22, .27, .33, .40, .47, .54], feet = {
  leadX: [[.02, .56], [.12, .50], [.40, .50], [.54, .56]], leadZ: [[.02, 0], [.07, .05], [.12, 0], [.40, 0], [.47, .05], [.54, 0]]
};
const guards = {
  // A cut from his left, where most men's sword arm is: the hilt low before him, the blade up across the way it comes.
  brace: {
    x: [[.13, -.08], [.24, -.12], [.40, -.06]], z: [[.13, 1.10], [.24, 1.08], [.42, 1.16]], hips: [[.13, -.10], [.26, -.22], [.42, .14]], chest: [[.13, -.42], [.26, -.60], [.42, .10]],
    lean: [[.13, .15], [.26, .08]], bank: [[.13, -.04], [.26, .06]], nod: [[.13, -.02]],
    handTurn: [[.14, -1.11], [.18, -1.13], [.28, -1.22], [.44, -.42]], handLift: [[.14, -.49], [.28, -.42], [.44, -.12]], reach: [[.14, .91], [.28, .84], [.44, .54]],
    bladeTurn: [[.12, -.90], [.18, -.94], [.28, -1.30], [.44, -.60]], bladeLift: [[.06, 1.70], [.14, 1.21], [.18, 1.16], [.28, .92], [.44, 1.60]]
  },
  // And one from his right, back across the other way.
  'brace:right': {
    x: [[.13, -.08], [.24, -.12], [.40, -.06]], z: [[.13, 1.14], [.24, 1.10], [.42, 1.16]], hips: [[.13, .45], [.26, .56], [.42, .36]], chest: [[.13, .65], [.26, .88], [.42, .58]],
    lean: [[.13, .05], [.26, .02]], bank: [[.13, .04], [.26, -.06]], nod: [[.13, -.02]],
    handTurn: [[.14, -.14], [.18, -.12], [.28, .04], [.44, -.06]], handLift: [[.14, -.39], [.28, -.36], [.44, -.10]], reach: [[.14, .92], [.28, .86], [.44, .54]],
    bladeTurn: [[0, ROOF[0]], [.12, .80], [.18, .84], [.28, 1.30], [.42, 2.40], [.60, ROOF[0]]], bladeLift: [[0, ROOF[1]], [.07, 1.40], [.14, 1.22], [.18, 1.18], [.28, .98], [.42, 1.22], [.60, ROOF[1]]]
  },
  // A thrust: he winds into the plough, his point stays on the other man, and the hilt goes across and takes the blade with it.
  'brace:deflect': {
    x: [[.13, -.04], [.26, .02], [.40, 0]], z: [[.13, 1.12], [.26, 1.10], [.42, 1.16]], hips: [[.13, .05], [.26, -.10], [.42, .18]], chest: [[.13, .02], [.26, -.26], [.42, .28]],
    lean: [[.13, .10], [.26, .14]], bank: [[.13, 0], [.26, .08]], nod: [[.13, 0]],
    handTurn: [[.14, -.86], [.18, -.92], [.27, -1.08], [.44, -.38]], handLift: [[.14, -.39], [.27, -.37], [.44, -.12]], reach: [[.14, .87], [.27, .88], [.44, .54]],
    bladeTurn: [[.14, -.34], [.18, -.34], [.27, -.16], [.44, -.24]], bladeLift: [[.06, 1.20], [.14, .34], [.27, .30], [.44, 1.36]]
  },
  // A blow from above: he goes in under it, the hilt out before his brow and the blade hanging aslant to his left like a roof, and it slides down there.
  'brace:high': {
    x: [[.13, -.02], [.24, -.10], [.40, -.04]], z: [[.13, 1.10], [.20, 1.00], [.30, 1.02], [.44, 1.16]], hips: [[.13, .40], [.28, .24]], chest: [[.13, .60], [.28, .36], [.44, .46]],
    lean: [[.13, .02], [.22, .08], [.40, .06]], bank: [[.13, -.06], [.28, .10]], nod: [[.13, .02], [.30, .02]],
    handTurn: [[.14, -.32], [.28, -.26], [.44, -.18]], handLift: [[.14, .62], [.20, .56], [.30, .52], [.46, .16]], reach: [[.14, .91], [.20, .82], [.30, .80], [.46, .50]],
    bladeTurn: [[.13, -1.12], [.20, -1.18], [.30, -1.40], [.46, -.60]], bladeLift: [[.07, .90], [.14, -.27], [.20, -.34], [.30, -.42], [.44, .90]]
  }
};
for (const [name, keys] of Object.entries(guards)) guards[name] = { contact: .14, seconds: .60, eases: .03, times, keys: { ...feet, ...keys } };
for (const [name, step] of Object.entries(learned.steps)) guards[name] = learned.grounded(step, guard);

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
// He stays a while in the roof; then the blade sinks forward through the ox until its point looks the other man in the face, on down into
// the plough, and up to his shoulder again. A guard is a place to pass through. Under it he breathes and shifts his weight.
function idle(count = 32) {
  const seconds = 5.6, deep = (t, late = 0) => round(3 * (t - late)), stations = [[0, guard], [.34, guard], [.50, ox], [.58, ox], [.72, plough], [.82, plough], [1, guard]];
  const way = Object.fromEntries(Object.keys(ox).map(key => [key, curve(stations.map(([t, held]) => [t, held[key]]))]));
  // How far he has come out of the roof: he turns his chest to the man and goes a little lower behind the point.
  const out = curve([[0, 0], [.34, 0], [.50, 1], [.82, 1], [1, 0]]);
  // A loop that says how long it takes keeps its own time on the page.
  return { ...cycle('knight:idle', seconds, count, t => [{
    ...guard, ...Object.fromEntries(Object.entries(way).map(([key, at]) => [key, at(t)])), anchor: 0, x: .055 * wave(t) + .05 * out(t), z: guard.z - .022 * deep(t) - .06 * out(t),
    hips: guard.hips + .06 * wave(t, .03), chest: guard.chest + .08 * wave(t, .10) + .14 * out(t), lean: guard.lean + .026 * deep(t, .06) + .05 * out(t), bank: .045 * wave(t, .04), nod: guard.nod + .015 * deep(t, .10),
    handLift: way.handLift(t) - .035 * deep(t, .09), bladeLift: way.bladeLift(t) + .045 * deep(t, .14)
  }, .045 * wave(t)], { wind: breeze(1.0, seconds, 3, .5), who: 'knight', hangs: HANGS }), seconds };
}
// Long heavy strides with the sword upright at his shoulder in both hands; every footfall goes through the plates.
function run(count = 12) {
  const { strideLength } = loadSprites(), seconds = .68;
  return cycle('knight:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .40, swung = late => .26 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.24, stance: .24, open: .15, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.31 - .07 * drop(.08), hips: .38 * swing, chest: .34 - .22 * swing, lean: .26 + .05 * drop(.12), bank: .06 * wave(t), nod: 0,
      handTurn: -.14 + .08 * swing, handLift: -.10 + .06 * drop(.18), reach: .40, bladeTurn: -.34, bladeLift: 2.10 + .07 * drop(.22)
    }, .06 * wave(t)];
  }, {
    wind: breeze(strideLength / seconds * 1.1, seconds, 2, .20), who: 'knight', hangs: HANGS,
    dress: t => ({ sway: .30, loose: shaken(kit.clothes, -.026 * round(2 * (t - .2))) })
  });
}

// Both hands stay on the grip when he is cut across, so they can not fly as wide as a single one.
const turned = { ...wounds['hurt:turn'], gives: { ...wounds['hurt:turn'].gives, chest: [[.03, -.35], [.10, -.78], [.17, -.70], [.31, -.18]], handTurn: [[.05, .02], [.16, -.10], [.34, 0]], bladeTurn: [[.06, .2], [.19, .5], [.36, .2]] } };
// The kick is everyone's, but he has to let go for it to keep his balance.
const kick = { ...moves.kick, gives: { ...moves.kick.gives, both: [[.03, 0], [.10, -1], [.38, -1], [.55, 0]] } };

// The last pose of a move is the guard itself. Ending before that, he stood still for a blink with the sword half way up.
const home = move => move.stays || move.times.at(-1) >= move.seconds ? move : { ...move, times: [...move.times, move.seconds] };
const homes = moves => Object.fromEntries(Object.entries(moves).map(([name, move]) => [name, home(move)]));
// What the page wants to know of a clip besides its poses: when its second half lands, and how far it takes him.
const told = clip => { const { again, travel } = blows[clip.name.slice(7)] ?? guards[clip.name.slice(7)] ?? {}; return { ...clip, ...again && { again }, ...travel && { travel: clip.times.map((_, i) => travel[i] ?? travel.at(-1)) } }; };
const samples = () => [
  ...describe(Object.entries(homes(blows)).map(([name, blow]) => [`knight:${name}`, blow])), ...describe(Object.entries(homes(caught)).map(([name, clip]) => [`knight:caught:${name}`, clip])), idle(), run(), ...learned.walks(guard, HANGS),
  ...reactions('knight', 'knight:', homes({ dash: moves.dash, 'hurt:fold': moves['hurt:fold'], 'hurt:rock': moves['hurt:rock'], 'hurt:drag': moves['hurt:drag'], 'hurt:knee': moves['hurt:knee'], ...guards, ...wounds, 'hurt:turn': turned, kick }))
].map(told).map(cleared);

module.exports = { samples, blows, caught, guards, guard, kit, HANGS };
