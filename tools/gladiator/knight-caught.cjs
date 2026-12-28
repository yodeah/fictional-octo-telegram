// What becomes of Corvin's blows when a shield stops them (`caught:NAME`, as Kalypso's in blades.cjs). The clip goes on from the very pose in which
// the blade touches: it is thrown back the way it came and takes arms, back and hips along, he catches himself with half a step, and draws the
// sword up into the roof again. That fills all the time he is open, so he never stands still in it.
const { curve } = require('./blows.cjs');

// The feet are everyone's: the back one catches him, the front one comes home, then the back one too. Where they start, the blow says.
const feet = (lead, rear) => ({
  leadX: [[.035, lead], [.32, lead], [.48, .56]], leadZ: [[.035, 0], [.32, 0], [.40, .11], [.48, 0]],
  rearX: [[.02, rear], [.13, rear - .26], [.54, rear - .26], [.70, -.60]], rearZ: [[.02, 0], [.075, .10], [.13, 0], [.54, 0], [.62, .08], [.70, 0]]
});
const body = {
  x: [[.04, .24], [.13, -.08], [.25, -.17], [.45, -.08]], z: [[.04, 1.10], [.13, 1.22], [.24, 1.07], [.45, 1.13]],
  hips: [[.05, .02], [.17, .50], [.40, .42]], nod: [[.05, .06], [.15, -.14], [.36, .02]]
};
const ways = {
  // Bounced off the rim: the hilt flies up before his brow, the blade back over his head, and he arches under it.
  up: {
    ...body, chest: [[.03, .12], [.12, .62], [.22, .80], [.44, .66]], lean: [[.03, .18], [.12, -.24], [.20, -.28], [.38, .10]], bank: [[.13, -.06], [.40, .02]],
    handTurn: [[.06, -.50], [.14, -.36], [.32, -.16]], handLift: [[.05, .70], [.12, 1.08], [.20, .94], [.42, .22]], reach: [[.05, .82], [.14, .66], [.36, .52]],
    bladeTurn: [[.10, -.05], [.32, -.26]], bladeLift: [[.04, 1.10], [.10, 1.95], [.17, 2.34], [.30, 2.50], [.44, 2.30], [.64, 1.88]]
  },
  // Off the face: flung out wide to his right, both arms after it, until he looks over his left shoulder.
  aside: {
    ...body, hips: [[.05, 0], [.17, .82], [.38, .68]], chest: [[.03, .35], [.11, 1.08], [.19, 1.34], [.38, 1.02]], lean: [[.03, .16], [.12, -.12], [.20, -.16], [.38, .10]], bank: [[.12, -.10], [.24, -.12], [.42, 0]],
    handTurn: [[.05, .35], [.12, .85], [.20, 1.02], [.40, .48]], handLift: [[.06, -.12], [.16, -.10], [.34, -.22]], reach: [[.05, .82], [.14, .72], [.34, .58]],
    bladeTurn: [[.04, 1.10], [.10, 2.00], [.17, 2.62], [.26, 2.84]], bladeLift: [[.05, .30], [.12, .56], [.20, .38], [.34, .56], [.56, 1.14]], roof: true
  },
  // A blow from below is beaten down again: the point drops beside his right foot, and he has to haul it all the way up.
  down: {
    ...body, hips: [[.05, .05], [.17, .72], [.38, .62]], chest: [[.03, .32], [.12, .95], [.20, 1.12], [.40, .90]], lean: [[.04, .20], [.14, .22], [.24, .18], [.40, .08]], bank: [[.13, .06], [.40, .02]],
    z: [[.05, 1.04], [.15, .98], [.26, 1.00], [.45, 1.12]],
    handTurn: [[.05, .10], [.13, .48], [.24, .62], [.42, .36]], handLift: [[.05, -.55], [.14, -.72], [.26, -.62], [.42, -.30]], reach: [[.06, .84], [.16, .74], [.36, .58]],
    bladeTurn: [[.04, .75], [.10, 1.40], [.18, 1.95], [.30, 2.35], [.46, 2.70]], bladeLift: [[.04, -.34], [.11, -.52], [.20, -.44], [.32, -.02], [.46, .70], [.60, 1.16]], roof: true
  },
  // A thrust that finds wood: the shock comes up the blade, the hilt jumps back to his chest and the point into the air.
  back: {
    ...body, x: [[.04, .20], [.13, -.10], [.25, -.20], [.45, -.08]], chest: [[.04, .36], [.13, .76], [.24, .90], [.44, .62]], lean: [[.04, .08], [.13, -.18], [.22, -.22], [.40, .08]], bank: [[.13, -.04], [.40, .02]],
    handTurn: [[.05, -.32], [.16, -.26], [.34, -.12]], handLift: [[.05, -.06], [.13, .26], [.26, .04], [.44, -.04]], reach: [[.04, .54], [.13, .44], [.30, .40]],
    bladeTurn: [[.06, .10], [.16, .24], [.34, -.18]], bladeLift: [[.03, .45], [.09, 1.20], [.16, 1.64], [.28, 1.18], [.40, 1.00], [.58, 1.62]]
  }
};
// The left hand goes home to the grip: from the air after the lunge, from the middle of the blade after the half-sword.
const loose = { both: [[.17, 0], [.33, 1]], shieldX: [[.14, .30]], shieldZ: [[.10, 1.70], [.22, 1.50]] }, along = { both: [[.15, 1], [.21, 0], [.32, 0], [.42, 1]], slide: [[.21, .56], [.32, -.20]] };
// Which way each goes, and the moment in the blow at which it touches as a rule.
const stopped = {
  cleave: ['up', .508], withdraw: ['up', .284], sweep: ['aside', .447], double: ['aside', .286], thwart: ['aside', .352, { handLift: [[.06, .50], [.16, .24], [.34, -.10]] }], whirl: ['aside', .595], feint: ['aside', .688, { handLift: [[.06, -.60], [.16, -.42], [.34, -.24]] }], rise: ['down', .373],
  thrust: ['back', .302], answer: ['back', .139], lunge: ['back', .373, loose], halfsword: ['back', .253, along],
  pommel: ['up', .245, { handLift: [[.06, .20], [.14, .34], [.34, .06]], reach: [[.05, .56], [.14, .44], [.32, .40]], bladeTurn: [[.10, .10], [.32, -.20]], bladeLift: [[.06, 2.70], [.16, 2.36], [.34, 2.08]] }]
};
// Made for so long; what comes after the throw is drawn out or drawn together to the time he has.
const TIMES = [0, .03, .065, .10, .135, .17, .23, .31, .40, .50, .60, .70], WHOLE = .80, THROWN = .17, OPEN = .15;

/** The clips, by the names of the blows they belong to. `roof` is the guard told the other way round (knight.cjs). */
function caught(blows, guard, roof) {
  return Object.fromEntries(Object.entries(stopped).map(([name, [way, at, own = {}]]) => {
    const { keys, seconds, contact, once = {} } = blows[name], { roof: round, ...made } = ways[way], lasts = seconds - contact + OPEN, whole = t => t <= THROWN ? t : THROWN + (t - THROWN) * (lasts - THROWN) / (WHOLE - THROWN);
    const from = Object.fromEntries(Object.entries(guard).map(([key, rest]) => [key, curve([...keys[key]?.[0][0] === 0 ? [] : [[0, rest]], ...keys[key] ?? [], ...keys[key]?.at(-1)[0] >= seconds ? [] : [[seconds, once[key] ?? rest]]])(at)]));
    const tracks = { ...made, ...feet(from.leadX, from.rearX), ...own };
    return [name, {
      of: name, at, seconds: Math.round(lasts * 100) / 100, eases: .03, times: TIMES.map(t => Math.round(whole(t) * 1000) / 1000), once: { ...once, ...round && { bladeTurn: roof[0], bladeLift: roof[1] } },
      keys: Object.fromEntries(Object.entries(from).map(([key, spot]) => [key, [[0, spot], ...(tracks[key] ?? []).map(([t, v]) => [whole(t), v])]]))
    }];
  }));
}

module.exports = { caught };
