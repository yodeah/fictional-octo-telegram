// Corvin, the black knight: a sword with a grip for a hand and a half. He carries it in one hand; for the heavy blows the left one
// comes to the grip, and that is seen before each of them. Told in the form of blades.cjs.
const { kits, describe, add } = require('./blows.cjs');
const { hang, breeze, things } = require('./cloth.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { cycle, wounds } = require('./axe.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reactions } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');

// Upright and in no hurry, the point low before the other man's knees, the left hand free by his belt. `both` is how far that hand is
// on the grip and `slide` where it takes it, behind the right one (blows.cjs); while it is free, `shieldX` to `shieldTilt` say where it is.
const guard = {
  x: 0, z: 1.28, hips: .30, chest: .46, lean: .06, bank: 0, nod: -.10,
  handTurn: .42, handLift: -.86, reach: .90, bladeTurn: -.34, bladeLift: -.20, edge: 0,
  shieldX: .34, shieldY: -.62, shieldZ: 1.30, shieldTurn: -.20, shieldTilt: .35, both: 0, slide: -.20,
  leadX: .56, leadY: -.30, leadZ: 0, rearX: -.60, stance: .32, rearZ: 0, open: .9, spin: 0, spinX: 0, spinY: 0
};
// From the grip to the point, in lengths of `aim`.
const LENGTH = 1.02;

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
  // The sword swings up past his right ear as the left hand comes to the grip; he stands tall under it, both elbows out, and
  // then hips, back and arms go down after one another until the point is in the sand behind the man.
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
      handTurn: [[.12, .06], [.24, -.40], [.42, -.55], [.52, -.52], [.62, -.55], [.84, -.50], [1.06, .10]],
      handLift: [[.10, -.70], [.20, .20], [.31, 1.05], [.43, 1.12], [.48, .72], [.52, .10], [.58, -.62], [.82, -.60], [1.08, -.80]],
      reach: [[.12, .72], [.30, .62], [.43, .60], [.52, .92], [.60, .95], [.84, .90]],
      bladeTurn: [[.12, .15], [.30, .10], [.44, .04], [.52, 0], [.62, 0], [.90, -.10]],
      bladeLift: [[.10, .55], [.20, 1.30], [.31, 2.20], [.43, 2.52], [.47, 2.05], [.50, 1.00], [.52, .16], [.56, -.36], [.62, -.50], [.84, -.44], [1.02, -.30]],
      edge: [[.38, 0], [.45, 1], [.62, 1], [.80, 0]],
      both: [[.05, 0], [.17, 1], [.88, 1], [1.06, 0]],
      shieldX: [[.12, .55], [.88, .80], [1.06, .60]], shieldY: [[.12, -.30], [.88, -.20], [1.06, -.45]], shieldZ: [[.12, 1.62], [.88, 1.15]], shieldTilt: [[.12, .9], [.88, 0]],
      leadX: [[.14, .56], [.28, .42], [.40, .44], [.505, 1.16], [.86, 1.16], [1.08, .56]],
      leadZ: [[.14, 0], [.21, .10], [.28, .04], [.40, .16], [.505, 0], [.86, 0], [.97, .13], [1.08, 0]],
      rearX: [[.04, -.60], [.14, -.70], [.50, -.70], [.62, -.46], [.92, -.46], [1.14, -.60]],
      rearZ: [[.04, 0], [.09, .05], [.14, 0], [.48, 0], [.56, .12], [.63, .04], [.92, .02], [1.04, .08], [1.14, 0]],
      open: [[.16, .9], [.44, .5], [.60, .4], [.86, .4], [1.10, .9]]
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
      handTurn: [[.14, .85], [.36, 1.06], [.43, .20], [.46, -.42], [.55, -1.70], [.74, -1.62], [.96, -.20]],
      handLift: [[.12, -.42], [.36, -.36], [.46, -.30], [.56, -.26], [.76, -.44], [.98, -.80]],
      reach: [[.12, .66], [.36, .66], [.46, .92], [.56, .72], [.78, .72]],
      bladeTurn: [[.14, 1.55], [.36, 2.75], [.40, 2.10], [.43, 1.05], [.46, .02], [.49, -.90], [.56, -2.20], [.74, -2.12], [.96, -.80]],
      bladeLift: [[.12, .10], [.36, .10], [.46, .02], [.56, .02], [.74, -.04], [.98, -.20]],
      edge: [[.28, 0], [.38, 1], [.58, 1], [.76, 0]],
      both: [[.03, 0], [.14, 1], [.78, 1], [.96, 0]],
      shieldX: [[.12, .60], [.80, .30]], shieldY: [[.12, -.10], [.80, -.70]], shieldZ: [[.12, 1.42], [.80, 1.36]], shieldTurn: [[.12, .5], [.80, -1.0]],
      leadX: [[.20, .56], [.31, .52], [.425, 1.04], [.78, 1.04], [.98, .56]],
      leadZ: [[.20, 0], [.33, .12], [.425, 0], [.78, 0], [.88, .12], [.98, 0]],
      rearX: [[.04, -.60], [.14, -.76], [.44, -.76], [.60, -.42], [.82, -.42], [1.04, -.60]],
      rearZ: [[.04, 0], [.09, .06], [.14, 0], [.43, 0], [.52, .10], [.60, 0], [.82, 0], [.93, .08], [1.04, 0]],
      open: [[.36, 1.0], [.50, .5], [.78, .5], [1.0, .9]]
    }
  },
  // One hand sends it down across him from the right shoulder. As it swings through, the left catches the grip, the hips turn back,
  // and both together tear it up the way it came.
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
      handTurn: [[.12, 1.35], [.21, 1.60], [.30, -.06], [.37, -.95], [.50, -1.25], [.57, -.95], [.62, -.38], [.71, .10], [.86, .10]],
      handLift: [[.12, .55], [.21, .68], [.30, -.10], [.37, -.66], [.50, -.78], [.57, -.62], [.62, -.16], [.71, .62], [.86, .52], [1.04, -.60]],
      reach: [[.12, .86], [.21, .82], [.30, .97], [.38, .86], [.50, .70], [.62, .92], [.72, .76], [.88, .74]],
      bladeTurn: [[.12, 1.90], [.22, 2.75], [.26, 1.70], [.30, -.14], [.34, -1.05], [.40, -1.75], [.51, -2.05], [.56, -1.50], [.62, -.06], [.66, .75], [.74, 1.40], [.88, 1.25], [1.05, 0]],
      bladeLift: [[.12, .90], [.22, .60], [.30, .04], [.36, -.36], [.44, -.42], [.53, -.44], [.58, -.30], [.62, .10], [.67, .62], [.76, .95], [.88, .80], [1.05, 0]],
      edge: [[.18, 0], [.25, 1], [.40, 1], [.47, .4], [.55, 1], [.70, 1], [.86, 0]],
      both: [[.37, 0], [.49, 1], [.84, 1], [1.0, 0]],
      shieldX: [[.12, .56], [.21, .60], [.30, .20], [.37, .24], [.49, .48], [.90, .90], [1.05, .60]], shieldY: [[.12, -.60], [.21, -.62], [.30, -.86], [.37, -.84], [.49, -.70], [.90, -.10], [1.05, -.45]],
      shieldZ: [[.12, 1.55], [.21, 1.60], [.30, 1.42], [.49, 1.16], [.90, 1.90], [1.06, 1.45]], shieldTurn: [[.21, 0], [.37, -.9], [.49, -1.6], [.90, .6]], shieldTilt: [[.21, .4], [.49, -.3], [.90, .7]],
      leadX: [[.06, .56], [.14, .46], [.19, .48], [.285, .96], [.48, .96], [.595, 1.18], [.84, 1.18], [1.04, .56]],
      leadZ: [[.06, 0], [.10, .06], [.14, 0], [.19, .02], [.24, .14], [.285, 0], [.48, 0], [.54, .08], [.595, 0], [.84, 0], [.94, .12], [1.04, 0]],
      rearX: [[.26, -.60], [.38, -.40], [.54, -.40], [.68, -.18], [.88, -.18], [1.10, -.60]],
      rearZ: [[.26, 0], [.32, .08], [.38, 0], [.54, 0], [.61, .09], [.68, .02], [.88, 0], [.99, .10], [1.10, 0]],
      open: [[.14, .8], [.30, .5], [.84, .4], [1.06, .9]]
    }
  },
  // One arm and all the steel there is: drawn back beside his ribs, then the front foot shoots out and he is one line from heel to point.
  thrust: {
    strikes: 'longsword', contact: .32, seconds: .96, speed: 24,
    times: [0, .04, .08, .13, .18, .23, .26, .28, .30, .32, .34, .37, .41, .47, .54, .62, .70, .79, .88],
    keys: {
      x: [[.12, -.22], [.23, -.26], [.32, .56], [.39, .74], [.52, .70], [.74, .14]],
      z: [[.11, 1.14], [.23, 1.10], [.32, 1.02], [.39, .92], [.52, .94], [.76, 1.20]],
      hips: [[.12, .80], [.23, .90], [.31, -.55], [.39, -.80], [.54, -.74]],
      chest: [[.13, 1.05], [.235, 1.15], [.32, -.70], [.40, -1.05], [.54, -1.0]],
      lean: [[.12, .06], [.23, .04], [.32, .34], [.40, .46], [.54, .40], [.74, .10]],
      handTurn: [[.12, 1.90], [.23, 2.20], [.275, .90], [.32, -.12], [.40, -.16], [.54, -.10]],
      handLift: [[.12, -.72], [.23, -.66], [.32, -.14], [.40, -.10], [.54, -.20], [.74, -.80]],
      reach: [[.12, .62], [.23, .58], [.32, .97], [.40, .985], [.54, .92]],
      bladeTurn: [[.12, -.16], [.23, -.18], [.32, -.14], [.54, -.10]],
      bladeLift: [[.12, .06], [.23, .08], [.32, .06], [.42, .02], [.56, .08]],
      shieldX: [[.12, .72], [.23, .86], [.32, -.02], [.40, -.40], [.54, -.38], [.76, .20]], shieldY: [[.12, -.42], [.23, -.36], [.32, -.80], [.40, -.86], [.76, -.66]],
      shieldZ: [[.12, 1.62], [.23, 1.70], [.32, 1.70], [.40, 1.72], [.54, 1.66]], shieldTurn: [[.23, 0], [.40, -1.6], [.54, -1.5]], shieldTilt: [[.23, .6], [.40, .5]],
      leadX: [[.05, .56], [.13, .44], [.22, .46], [.31, 1.36], [.58, 1.36], [.78, .56]],
      leadZ: [[.05, 0], [.09, .06], [.13, 0], [.21, 0], [.26, .18], [.31, 0], [.58, 0], [.68, .12], [.78, 0]],
      rearX: [[.27, -.60], [.40, -.34], [.60, -.34], [.84, -.60]],
      rearZ: [[.27, 0], [.33, .09], [.40, .04], [.60, .03], [.73, .09], [.84, 0]],
      open: [[.13, .8], [.32, .3], [.58, .3], [.80, .9]]
    }
  },
  // Too near for the blade: both hands heave the hilt up beside his head, and the round iron of the pommel goes into the other's face.
  pommel: {
    strikes: 'longsword', contact: .25, seconds: .76, speed: 34,
    times: [0, .035, .07, .105, .14, .17, .195, .215, .235, .25, .27, .295, .33, .38, .44, .51, .59, .68],
    keys: {
      x: [[.11, -.14], [.17, -.14], [.25, .42], [.31, .54], [.42, .50], [.60, .08]],
      z: [[.10, 1.16], [.17, 1.18], [.25, 1.24], [.32, 1.16], [.44, 1.16]],
      hips: [[.11, .70], [.17, .74], [.24, -.16], [.31, -.34], [.44, -.28]],
      chest: [[.12, .90], [.175, .96], [.25, -.04], [.32, -.36], [.44, -.30]],
      lean: [[.11, -.04], [.175, -.08], [.25, .22], [.32, .34], [.44, .26]],
      handTurn: [[.11, -.10], [.175, -.12], [.25, -.36], [.32, -.38], [.44, -.34]],
      handLift: [[.10, -.10], [.175, .10], [.25, .02], [.32, -.06], [.44, -.20]],
      reach: [[.10, .52], [.175, .48], [.25, .84], [.32, .90], [.44, .78]],
      bladeTurn: [[.10, .30], [.18, .16], [.44, .20]],
      bladeLift: [[.08, 1.05], [.16, 2.05], [.21, 2.55], [.25, 2.95], [.32, 3.05], [.42, 2.70], [.54, 1.20]],
      both: [[.02, 0], [.10, 1], [.46, 1], [.60, 0]],
      shieldX: [[.10, .60], [.46, .90]], shieldY: [[.10, -.25], [.46, -.20]], shieldZ: [[.10, 1.70], [.46, 1.80]], shieldTilt: [[.10, 1.2], [.46, 1.2]],
      leadX: [[.07, .56], [.13, .52], [.235, 1.00], [.44, 1.00], [.60, .56]],
      leadZ: [[.07, 0], [.17, .13], [.235, 0], [.44, 0], [.52, .11], [.60, 0]],
      rearX: [[.20, -.60], [.31, -.36], [.48, -.36], [.66, -.60]],
      rearZ: [[.20, 0], [.26, .09], [.31, 0], [.48, 0], [.57, .08], [.66, 0]],
      open: [[.16, .8], [.25, .5], [.44, .5], [.62, .9]]
    }
  },
  // The great left pauldron is a weapon too: he sinks behind it, the sword trailing in one hand, and walks through him.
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
      handTurn: [[.12, 1.60], [.30, 2.10], [.42, 2.20], [.60, 1.20]], handLift: [[.12, -.85], [.30, -.70], [.42, -.60]], reach: [[.12, .88], [.42, .90]],
      bladeTurn: [[.12, .90], [.30, 1.70], [.42, 1.95], [.60, .70]], bladeLift: [[.12, -.24], [.30, -.12], [.42, -.06], [.60, -.18]],
      shieldX: [[.12, .34], [.20, .40], [.30, .98], [.40, 1.14], [.56, .84]], shieldY: [[.12, -.18], [.30, .10], [.42, .12], [.58, -.30]], shieldZ: [[.12, 1.42], [.30, 1.46], [.42, 1.40]],
      shieldTurn: [[.12, .8], [.42, 1.0]], shieldTilt: [[.12, .9], [.42, .9]],
      leadX: [[.08, .56], [.14, .50], [.28, 1.14], [.54, 1.14], [.74, .56]],
      leadZ: [[.08, 0], [.21, .15], [.28, 0], [.54, 0], [.64, .11], [.74, 0]],
      rearX: [[.24, -.60], [.38, .16], [.52, .16], [.66, -.30], [.78, -.60]],
      rearZ: [[.24, 0], [.31, .16], [.38, 0], [.52, 0], [.66, .12], [.78, 0]],
      open: [[.14, .8], [.30, .4], [.54, .4], [.76, .9]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'knight', kit, shape: 'arc' });

// Both hands on the grip and the blade slanting before his face; the blow drives it back at him and he turns it off to the side.
const guards = {
  brace: {
    seconds: .48, eases: .03, times: [0, .025, .05, .08, .12, .18, .25, .33, .41],
    keys: {
      x: [[.03, .02], [.09, -.18], [.17, -.10], [.28, -.08]], z: [[.03, 1.12], [.09, 1.02], [.17, 1.08], [.28, 1.10]], hips: [[.04, .24], [.28, .24]], chest: [[.03, .16], [.10, .30], [.28, .22]],
      lean: [[.03, .14], [.09, -.02], [.17, .10], [.28, .10]], nod: [[.03, .06], [.10, .08], [.28, .06]],
      handTurn: [[.025, -.42], [.28, -.40]], handLift: [[.025, -.12], [.09, .02], [.28, -.10]], reach: [[.025, .74], [.09, .56], [.17, .70], [.28, .70]],
      bladeTurn: [[.025, -.95], [.09, -1.25], [.28, -1.05]], bladeLift: [[.025, .95], [.09, 1.15], [.28, 1.0]], both: [[.025, 1], [.30, 1], [.42, 0]],
      shieldX: [[.025, .60], [.30, .60]], shieldY: [[.025, -.15], [.30, -.20]], shieldZ: [[.025, 1.60], [.30, 1.55]], shieldTilt: [[.025, .9], [.30, .9]]
    }
  }
};

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
// Plate does not fidget: he breathes under it, shifts his weight, and the point draws a slow line from one of your knees to the other.
function idle() {
  const seconds = 2, deep = (t, late = 0) => round(2 * (t - late));
  return cycle('knight:idle', seconds, 10, t => [{
    ...guard, anchor: 0, x: .035 * wave(t), z: guard.z - .018 * deep(t), hips: guard.hips + .03 * wave(t, .03), chest: guard.chest + .06 * wave(t, .10), lean: guard.lean + .025 * deep(t, .06), bank: .03 * wave(t, .04),
    handTurn: guard.handTurn + .05 * wave(t, .14), handLift: guard.handLift + .025 * deep(t, .10), bladeTurn: guard.bladeTurn + .16 * wave(t, .20), bladeLift: guard.bladeLift + .05 * deep(t, .18),
    shieldZ: guard.shieldZ - .02 * deep(t, .08), shieldX: guard.shieldX + .02 * wave(t, .1)
  }, .035 * wave(t)], { wind: breeze(1.0, seconds, 1, .5), who: 'knight', hangs: HANGS });
}
// Long heavy strides with the sword trailing low behind him in one hand; every footfall goes through the plates.
function run(count = 12) {
  const { strideLength } = loadSprites(), seconds = .68;
  return cycle('knight:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .40, swung = late => .26 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.24, stance: .24, open: .15, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.31 - .07 * drop(.08), hips: .38 * swing, chest: .20 - .34 * swing, lean: .30 + .05 * drop(.12), bank: .06 * wave(t), nod: 0,
      handTurn: 1.95 - .25 * round(t - .57), handLift: -.72 + .06 * drop(.18), reach: .92, bladeTurn: 2.55 - .14 * round(t - .63), bladeLift: -.02 + .08 * drop(.22),
      shieldX: .26 + .34 * round(t - .06), shieldY: -.60, shieldZ: 1.44 - .05 * drop(.17) + .08 * round(t - .06), shieldTurn: -.1, shieldTilt: .75
    }, .06 * wave(t)];
  }, {
    wind: breeze(strideLength / seconds * 1.1, seconds, 2, .20), who: 'knight', hangs: HANGS,
    dress: t => ({ sway: .30, loose: shaken(kit.clothes, -.026 * round(2 * (t - .2))) })
  });
}

const samples = () => [
  ...describe(Object.entries(blows).map(([name, blow]) => [`knight:${name}`, blow])).map(clip => ({ ...clip, ...blows[clip.name.slice(7)].again && { again: blows[clip.name.slice(7)].again } })),
  idle(), run(), ...reactions('knight', 'knight:', { ...guards, ...wounds })
];

module.exports = { samples, blows, guards, guard, kit, HANGS };
