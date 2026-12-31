// Isidor, the wizard: a tall staff that he plants beside him, swings and wards with in both hands, and casts with in one. Told in the form of
// knight.cjs, whose strokes with a long weapon he shares, as he shares the crossbow man's dagger.
const { kits, describe, curve, add } = require('./blows.cjs');
const { hang, breeze, things } = require('./cloth.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { cycle, wounds } = require('./axe.cjs');
const { shaken } = require('./flail.cjs');
const { samples: reactions, moves } = require('./reactions.cjs');
const { loadSprites } = require('./poses.cjs');
const arbalest = require('./arbalest.cjs'), knight = require('./knight.cjs');

// Upright, the staff's foot in the sand to his right and the lantern beside his face; the left hand is open before his belt. For a stroke it
// comes to the staff (`both`), behind the right one (`slide`).
const guard = {
  x: 0, z: 1.42, hips: .25, chest: .35, lean: 0, bank: 0, nod: 0,
  handTurn: .40, handLift: -1.088, reach: .937, bladeTurn: 0, bladeLift: 1.50, edge: 0,
  shieldX: .40, shieldY: -.52, shieldZ: 1.40, shieldTurn: .30, shieldTilt: .55, both: 0, slide: -.42,
  leadX: .30, leadY: -.24, leadZ: 0, rearX: -.32, stance: .30, rearZ: 0, open: .25, spin: 0, spinX: 0, spinY: 0
};
// Told the other way round over the pole, for a stroke that begins with a turn: the same way for him as `ROOF` is for the knight.
const over = c => [c.bladeTurn + Math.PI, Math.PI - c.bladeLift], ROOF = over(knight.guard), OVER = over(guard);
// How far the staff reaches past the right hand (`TOP` in wizard.py).
const LENGTH = 1.42;

const HANGS = {
  // To the calves, and light enough to fly when he runs.
  cloak: { ...things.cloak, gap: .172, wide: row => .115 * (1 + .105 * row), heavy: 1.4, kilos: 3.2 },
  braid: { columns: 1, rows: 8, gap: .112, air: 1.9, kilos: .6, heavy: 1, tops: .06, skin: .22, start: [-1, 0, -.5], root: ({ ahead }, { head }) => add(add(head, ahead, -.20), [0, 0, 1], .02) }
};
const kit = kits.wizard = {
  guard, clothes: wardrobe.wizard, length: LENGTH / 1.38, smear: 30, face: [.35, .25, .90],
  loads: j => [[held.staff, add(j.handR, j.aim, .15)]],
  drape: track => hang(track, HANGS)
};

// Somebody's stroke with both hands, out of his own guard and back into it. `feed` is how far the staff runs forward through his hands meanwhile,
// which is what gives it its reach.
function borrowed({ keys, seconds, contact, ...blow }, { feed, comes = .12, goes = .26, ...own }) {
  const mine = ([time, value]) => [time, value === ROOF[0] ? OVER[0] : value === ROOF[1] ? OVER[1] : value];
  return { ...blow, seconds, contact, feed, keys: { ...Object.fromEntries(Object.entries(keys).map(([key, track]) => [key, track.map(mine)])), both: [[.02, 0], [comes, 1], [seconds - goes, 1], [seconds - .04, 0]], ...own } };
}
const runsOut = ({ contact, seconds }, far) => [[contact * .55, 0], [contact - .02, far], [contact + .22, far], [seconds - .16, 0]];

// The crossbow man's thrust with the dagger, done with the left hand: the same keys seen in a mirror, while the right one holds on to the staff.
const across = track => track.map(([time, value]) => [time, -value]);
function mirrored({ keys: k, times, contact, seconds, eases, speed, drawn }) {
  return {
    strikes: 'dagger', shape: 'thrust', speed, contact, seconds, eases, times, knife: drawn,
    keys: {
      ...Object.fromEntries(['x', 'z', 'lean', 'nod', 'leadX', 'leadZ', 'rearX', 'rearZ'].map(key => [key, k[key]])),
      hips: across(k.hips), chest: across(k.chest), bank: across(k.bank),
      shieldX: k.handX, shieldY: across(k.handY), shieldZ: k.handZ, shieldTurn: across(k.bladeTurn), shieldTilt: k.bladeLift,
      handLift: [[.10, -.80], [.60, -.92]], bladeLift: [[.12, 1.36], [.32, 1.22], [.56, 1.40]]
    }
  };
}

const { cleave, sweep, thrust } = knight.blows;
const blows = {
  // Up over his head in both hands and down, the lantern through helmet and all.
  // His knees, and how high his hands go over his head, are his own: no plate is in his way.
  smash: borrowed(cleave, { feed: runsOut(cleave, .50), open: [[.16, .9], [.44, .5], [.60, .4], [.86, .4], [1.10, .9]], handLift: [[.10, -.26], [.20, .24], [.31, 1.05], [.43, 1.12], [.48, .72], [.52, .10], [.58, -.62], [.82, -.60], [1.04, -.52]],
    reach: [[.12, .44], [.30, .62], [.43, .60], [.52, .92], [.60, .95], [.84, .90], [1.06, .66]], bladeLift: [[.10, 1.84], [.20, 2.04], [.31, 2.34], [.43, 2.44], [.47, 2.05], [.50, 1.08], [.52, .34], [.56, 0], [.62, -.14], [.84, -.08], [1.02, .50], [1.18, 1.30]] }),
  sweep: borrowed(sweep, { feed: runsOut(sweep, .45), open: [[.36, 1.0], [.50, .5], [.78, .5], [1.0, .9]], bladeLift: [[0, OVER[1]], [.14, .74], [.36, .20], [.46, .08], [.56, .08], [.74, .14], [.92, .90]] }),
  jab: borrowed(thrust, { feed: runsOut(thrust, .35), open: [[.14, .8], [.34, .3], [.60, .3], [.82, .9]] }),
  dagger: mirrored(arbalest.blows.dagger),
  // Fire: the staff goes up and back while his left hand finds the man, the light in it swells, and then it comes down and points, and what was in it is gone.
  fire: {
    strikes: 'flame', speed: 36, shape: 'thrust', contact: .62, seconds: 1.30, eases: .05,
    times: [0, .06, .12, .18, .25, .32, .40, .48, .53, .56, .585, .605, .62, .64, .67, .72, .80, .90, 1.00, 1.10, 1.20],
    keys: {
      x: [[.20, -.14], [.48, -.20], [.62, .24], [.72, .34], [.95, .26], [1.18, .03]], z: [[.18, 1.33], [.48, 1.45], [.62, 1.22], [.72, 1.14], [.95, 1.18], [1.18, 1.39]],
      hips: [[.20, .55], [.49, .70], [.61, -.08], [.72, -.25], [.96, -.18]], chest: [[.22, .85], [.50, 1.05], [.63, -.12], [.74, -.40], [.98, -.30]],
      lean: [[.20, -.06], [.49, -.18], [.63, .18], [.74, .26], [.98, .18], [1.18, .04]], nod: [[.30, .02], [.62, -.02], [.80, .04]],
      handTurn: [[.20, .35], [.48, .45], [.62, -.08], [.74, -.14], [.98, -.08]], handLift: [[.18, -.20], [.46, .75], [.54, .70], [.63, .04], [.74, -.06], [.98, -.12]], reach: [[.20, .72], [.46, .80], [.63, .96], [.98, .92]],
      bladeTurn: [[.62, 0], [.98, 0]], bladeLift: [[.20, 1.68], [.46, 1.98], [.53, 1.86], [.585, .90], [.62, .10], [.67, .01], [.74, .05], [.95, .06], [1.14, 1.05]],
      edge: [[.50, 0], [.56, 1], [.66, 1], [.80, 0]],
      shieldX: [[.18, .62], [.48, .86], [.62, .10], [.74, -.22], [.98, -.10]], shieldY: [[.18, -.44], [.48, -.22], [.62, -.62], [.74, -.82], [.98, -.74]], shieldZ: [[.18, 1.72], [.48, 2.04], [.62, 1.62], [.74, 1.42], [.98, 1.34]],
      shieldTurn: [[.20, .9], [.48, 1.1], [.74, 1.4]], shieldTilt: [[.20, 1.1], [.48, 1.2], [.74, .3]],
      leadX: [[.40, .30], [.60, .86], [1.00, .86], [1.20, .30]], leadZ: [[.40, 0], [.51, .17], [.60, 0], [1.00, 0], [1.10, .10], [1.20, 0]],
      rearX: [[.05, -.32], [.18, -.56], [1.02, -.56], [1.22, -.32]], rearZ: [[.05, 0], [.11, .07], [.18, 0], [1.02, 0], [1.12, .06], [1.22, 0]]
    }
  },
  // Ice: the staff stays where it is, his left hand draws back to the ribs and then the open palm goes out with the whole shoulder behind it.
  frost: {
    strikes: 'flame', speed: 18, shape: 'thrust', contact: .42, seconds: 1.00, eases: .05,
    times: [0, .05, .10, .15, .20, .26, .31, .35, .38, .40, .42, .45, .50, .56, .64, .74, .84, .93],
    keys: {
      x: [[.22, -.16], [.42, .22], [.58, .28], [.78, .12]], z: [[.22, 1.34], [.42, 1.24], [.58, 1.22], [.88, 1.40]],
      hips: [[.22, -.15], [.42, .60], [.60, .65]], chest: [[.22, -.35], [.42, 1.05], [.60, 1.15]], lean: [[.22, -.10], [.42, .16], [.60, .18]], nod: [[.22, .06], [.42, -.02]],
      shieldX: [[.22, .10], [.33, .28], [.42, 1.20], [.60, 1.24], [.78, .80]], shieldY: [[.22, -.62], [.42, -.22], [.60, -.20]], shieldZ: [[.22, 1.62], [.42, 1.92], [.60, 1.90]],
      shieldTurn: [[.22, .6], [.42, 1.3], [.62, 1.3]], shieldTilt: [[.22, .9], [.42, .2], [.62, .2]],
      leadX: [[.22, .30], [.38, .72], [.70, .72], [.90, .30]], leadZ: [[.22, 0], [.31, .12], [.38, 0], [.70, 0], [.80, .08], [.90, 0]],
      rearX: [[.04, -.32], [.14, -.50], [.74, -.50], [.92, -.32]], rearZ: [[.04, 0], [.09, .06], [.14, 0], [.74, 0], [.83, .05], [.92, 0]]
    }
  },
  // Reach out with the open hand, then draw the stolen light back to his heart.
  siphon: {
    strikes: 'flame', speed: 22, shape: 'thrust', contact: .54, seconds: 1.48, eases: .05,
    times: [0, .06, .12, .18, .24, .30, .36, .42, .47, .50, .54, .58, .64, .72, .82, .90, .96, 1.02, 1.10, 1.20, 1.32, 1.40],
    keys: {
      x: [[.22, -.12], [.42, -.14], [.54, .14], [.78, .18], [1.04, -.12], [1.2, -.10]],
      z: [[.22, 1.28], [.42, 1.32], [.54, 1.38], [.78, 1.38], [1.04, 1.47]],
      hips: [[.22, -.12], [.42, -.24], [.54, .46], [.78, .52], [1.04, .08]],
      chest: [[.26, -.30], [.44, -.45], [.54, .94], [.78, 1.02], [1.04, -.16]],
      lean: [[.24, -.06], [.54, .14], [.78, .16], [1.04, -.16]], nod: [[.46, .06], [1.04, -.12]],
      handLift: [[.12, -.77], [.42, -.62], [.54, -.70], [.80, -.70], [1.20, -.86]],
      shieldX: [[.24, .04], [.44, .08], [.54, 1.12], [.80, 1.16], [1.04, .30], [1.22, .28]],
      shieldY: [[.24, -.68], [.44, -.72], [.54, -.18], [.80, -.16], [1.04, -.12]],
      shieldZ: [[.24, 1.56], [.44, 1.82], [.54, 1.86], [.80, 1.84], [1.04, 1.90]],
      shieldTurn: [[.44, .8], [.54, 1.36], [.80, 1.36], [1.04, .5]], shieldTilt: [[.44, 1.2], [.54, .24], [.80, .24], [1.04, 1.2]],
      leadX: [[.30, .30], [.50, .62], [1.1, .62], [1.34, .30]], leadZ: [[.30, 0], [.40, .1], [.50, 0], [1.1, 0], [1.22, .08], [1.34, 0]]
    }
  },
  // Raise the lantern over his head, then drive the heel of the staff into the sand between his feet.
  sunburst: {
    strikes: 'flame', speed: 32, shape: 'thrust', contact: .66, seconds: 1.36, eases: .04,
    times: [0, .06, .12, .18, .24, .30, .36, .42, .48, .54, .58, .60, .62, .64, .66, .68, .71, .76, .82, .90, 1, 1.12, 1.24],
    keys: {
      x: [[.22, -.14], [.52, -.08], [.66, .14], [.80, .16], [1.12, .04]],
      z: [[.22, 1.28], [.52, 1.54], [.66, 1.16], [.80, 1.14], [1.12, 1.35]],
      hips: [[.24, .54], [.52, .64], [.66, .04]], chest: [[.24, .64], [.52, .68], [.66, -.12]],
      lean: [[.24, -.08], [.52, -.16], [.66, .26], [.80, .22]], nod: [[.52, -.24], [.66, .16], [.82, .10]],
      handTurn: [[.22, .46], [.52, .32], [.66, .14]], handLift: [[.22, -.22], [.52, .98], [.58, .94], [.66, -.62], [.80, -.60], [1.12, -.72]],
      reach: [[.22, .78], [.52, .86], [.66, .74], [.80, .74]], bladeLift: [[.22, 1.52], [.52, 1.66], [.66, 1.48]],
      shieldX: [[.24, .36], [.52, .18], [.66, -.22], [.80, -.18]], shieldY: [[.24, -.76], [.52, -.98], [.66, -.94]],
      shieldZ: [[.24, 1.72], [.52, 2.32], [.66, 1.26], [.80, 1.24]], shieldTilt: [[.52, 1.42], [.66, .10]],
      leadX: [[.14, .30], [.36, .56], [1, .56], [1.24, .30]], leadZ: [[.14, 0], [.24, .10], [.36, 0], [1, 0], [1.12, .08], [1.24, 0]]
    }
  },
  // The storm: he gathers himself, staff and free hand go up, and he leaves the sand and hangs there for as long as it takes. Then all of it comes down at once.
  storm: {
    strikes: 'flame', speed: 62, shape: 'thrust', contact: 2.00, seconds: 3.00, eases: .05,
    times: [0, .08, .16, .24, .32, .40, .48, .56, .66, .76, .88, 1.00, 1.12, 1.24, 1.36, 1.48, 1.60, 1.70, 1.78, 1.84, 1.88, 1.92, 1.95, 1.975, 2.00, 2.025, 2.06, 2.12, 2.20, 2.32, 2.46, 2.60, 2.74, 2.88],
    keys: {
      x: [[.30, -.04], [1.80, -.08], [2.00, .22], [2.12, .30], [2.50, .22], [2.86, .02]],
      z: [[.30, 1.24], [.70, 1.70], [1.05, 1.86], [1.36, 1.80], [1.66, 1.87], [1.86, 1.94], [2.00, 1.16], [2.12, 1.06], [2.50, 1.14], [2.88, 1.40]],
      hips: [[.30, .30], [1.80, .40], [2.00, -.05], [2.50, -.10]], chest: [[.30, .10], [.80, .45], [1.80, .55], [2.00, -.12], [2.14, -.30], [2.50, -.20]],
      lean: [[.30, .22], [.80, -.16], [1.80, -.24], [2.00, .30], [2.14, .40], [2.50, .26], [2.88, .04]], nod: [[.30, .16], [.80, -.18], [1.80, -.22], [2.02, .08], [2.50, .04]],
      handTurn: [[.30, .30], [.80, .45], [1.80, .50], [2.00, -.02], [2.14, -.10], [2.50, -.05]], handLift: [[.28, -1.00], [.80, .95], [1.80, 1.05], [2.00, -.10], [2.14, -.24], [2.50, -.22]],
      reach: [[.30, .74], [.80, .92], [1.80, .94], [2.00, .94], [2.50, .90]], bladeTurn: [[2.00, 0], [2.50, 0]],
      bladeLift: [[.30, 1.45], [.80, 1.62], [1.80, 1.86], [1.90, 1.60], [2.00, .20], [2.06, .02], [2.50, .06], [2.80, 1.05]], edge: [[1.86, 0], [1.94, 1], [2.06, 1], [2.20, 0]],
      shieldX: [[.30, .34], [.80, .34], [1.80, .28], [2.00, .18], [2.50, .10]], shieldY: [[.30, -.30], [.80, -.92], [1.80, -.98], [2.00, -.80], [2.50, -.76]],
      shieldZ: [[.30, 1.30], [.80, 2.62], [1.80, 2.84], [2.00, 1.42], [2.14, 1.20], [2.50, 1.26]], shieldTurn: [[.80, .6], [1.80, .7], [2.10, 1.3]], shieldTilt: [[.80, 1.5], [1.80, 1.5], [2.10, .3]],
      leadX: [[.34, .30], [.80, .12], [1.80, .14], [2.00, .66], [2.52, .66], [2.80, .30]], leadZ: [[.34, 0], [.74, .36], [1.05, .50], [1.36, .44], [1.66, .51], [1.86, .56], [1.99, 0], [2.52, 0], [2.66, .10], [2.80, 0]],
      rearX: [[.34, -.32], [.80, -.24], [1.80, -.30], [2.00, -.56], [2.62, -.56], [2.88, -.32]], rearZ: [[.38, 0], [.76, .30], [1.05, .42], [1.36, .36], [1.66, .43], [1.86, .48], [1.98, 0], [2.62, 0], [2.75, .07], [2.88, 0]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'wizard', kit });

// Warding is the knight's: hands apart on the shaft, and what is between them and the lantern takes the blow.
const guards = Object.fromEntries(['brace', 'brace:right', 'brace:deflect', 'brace:high'].map(name => [name, borrowed(knight.guards[name], { comes: .09, goes: .16 })]));
// Gone. He lifts the staff, stoops as its foot goes into the sand, and at `contact` he is somewhere else, where he straightens up.
guards['brace:blink'] = {
  contact: .20, seconds: .62, eases: .03, times: [0, .03, .06, .09, .12, .15, .175, .20, .225, .26, .31, .38, .46, .54],
  keys: {
    x: [[.10, -.04], [.20, .06], [.34, .04]], z: [[.10, 1.46], [.20, 1.12], [.27, 1.14], [.46, 1.40]], hips: [[.10, .60], [.20, -.05], [.36, .20]], chest: [[.10, .85], [.20, -.25], [.36, .20]],
    lean: [[.10, -.10], [.20, .30], [.28, .26], [.46, .04]], nod: [[.20, .08], [.40, 0]],
    handLift: [[.10, -.66], [.19, -.86], [.28, -.88], [.46, -1.07]], reach: [[.10, .84], [.20, .80], [.46, .88]], bladeLift: [[.10, 1.42], [.20, 1.52], [.46, 1.50]],
    shieldX: [[.10, .62], [.20, .34], [.40, .42]], shieldY: [[.10, -.70], [.20, .04], [.42, -.48]], shieldZ: [[.10, 1.96], [.20, 1.46], [.42, 1.42]]
  }
};

const wave = (t, late = 0) => Math.sin((t - late) * 2 * Math.PI), round = turns => Math.cos(turns * 2 * Math.PI);
// He leans on it a little, breathes, and his left hand never quite rests.
function idle(count = 20) {
  const seconds = 3.6;
  return { ...cycle('wizard:idle', seconds, count, t => [{
    ...guard, anchor: 0, x: .022 * wave(t), z: guard.z - .012 * round(2 * t), hips: guard.hips + .02 * wave(t, .03), chest: guard.chest + .03 * wave(t, .10), lean: guard.lean + .012 * round(2 * (t - .06)), bank: .02 * wave(t, .04),
    handLift: guard.handLift + .012 * round(2 * t), bladeLift: guard.bladeLift + .02 * wave(t, .1),
    shieldX: guard.shieldX + .05 * wave(t, .2), shieldY: guard.shieldY + .04 * wave(2 * t, .1), shieldZ: guard.shieldZ + .06 * wave(t, .3), shieldTilt: guard.shieldTilt + .15 * wave(t, .35)
  }, .02 * wave(t)], { wind: breeze(1.5, seconds, 3, .5), who: 'wizard', hangs: HANGS }), seconds };
}
// Quick and upright, the staff aslant beside him and the cloak out behind.
function run(count = 12) {
  const { strideLength } = loadSprites(), seconds = .66;
  return cycle('wizard:run', seconds, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .40, swung = late => .26 * Math.max(0, Math.sin((t - late) * 2 * Math.PI)) ** 2, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, leadY: -.22, stance: .22, open: .10, leadX: .14 + reach + swung(.10), leadZ: Math.max(0, lift), rearX: -.10 - reach + swung(.60), rearZ: Math.max(0, -lift),
      z: 1.38 - .06 * drop(.08), hips: .36 * swing, chest: .10 - .26 * swing, lean: .24 + .04 * drop(.12), bank: .05 * wave(t), nod: 0,
      handTurn: .42 + .10 * swing, handLift: -.96 + .05 * drop(.18), reach: .80, bladeTurn: .04, bladeLift: .98 + .05 * drop(.22),
      shieldX: .16 + .34 * round(t - .02), shieldY: -.50, shieldZ: 1.42 + .10 * round(t - .02), shieldTurn: .5, shieldTilt: .5
    }, .05 * wave(t)];
  }, { wind: breeze(strideLength / seconds * 1.15, seconds, 2, .20), who: 'wizard', hangs: HANGS, dress: t => ({ sway: .30, loose: shaken(kit.clothes, -.022 * round(2 * (t - .2))) }) });
}

// The staff's way through his hands and the hand that has the dagger belong to a pose too. However low he sinks, its foot stays out of the sand:
// it gives way upward through his hand.
const FOOT = -1.28, SAND = .03, all = { ...blows, ...guards };
function told(clip) {
  const { feed, knife, seconds } = all[clip.name.slice('wizard:'.length)] ?? {}, runs = feed ? curve([[0, 0], ...feed, [seconds, 0]]) : () => 0;
  return { ...clip, poses: clip.poses.map((pose, i) => {
    const { handR, aim } = pose.joints, time = clip.times?.[i], up = aim[2] / Math.hypot(...aim), planned = runs(time), foot = handR[2] + up * (FOOT + planned);
    return { ...pose, feed: planned + (up > .2 ? Math.max(0, SAND - foot) / up : 0), ...knife && time >= knife[0] && time < knife[1] && { knife: true } };
  }) };
}
// Everyone's kick, with less turn in the hips: he stands taller, and his knee would twist.
const kick = { ...moves.kick, gives: { ...moves.kick.gives, hips: moves.kick.gives.hips.map(([at, turn]) => [at, turn * .85]) } };

const samples = () => [
  ...describe(Object.entries(blows).map(([name, blow]) => [`wizard:${name}`, blow])), idle(), run(), ...reactions('wizard', 'wizard:', { ...guards, ...wounds, kick })
].map(told);

module.exports = { samples, blows, guards, guard, kit };
