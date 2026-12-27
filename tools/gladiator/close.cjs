// What the sword and the hammer do with a man already inside their reach, and how they wait. Their lunges are made for a
// sword's length of room; these need none, so nobody has to slide back to use them.
const { animate, describe, skeleton, guard, hammerGuard } = require('./blows.cjs');

const blows = {
  // The tower shield from the knees, upward, with the shoulder in it.
  'gladius:shove': {
    strikes: 'scutum', contact: .20, seconds: .60, eases: .05, times: [0, .03, .06, .09, .12, .145, .165, .18, .20, .215, .235, .26, .29, .33, .38, .43, .49, .55],
    gives: {
      x: [[.09, -.18], [.13, -.16], [.20, .20], [.27, .30], [.40, .22]], z: [[.09, -.28], [.135, -.28], [.20, -.06], [.27, -.12], [.42, -.10]],
      hips: [[.09, -.40], [.13, -.40], [.20, .45], [.28, .52], [.42, .30]], chest: [[.10, -.74], [.14, -.74], [.205, .36], [.28, .58], [.42, .30]],
      lean: [[.10, .22], [.14, .20], [.20, .34], [.27, .42], [.42, .18]], nod: [[.10, .10], [.21, .02], [.30, .06]], bank: [[.12, -.12], [.24, -.08]],
      handTurn: [[.11, .10], [.23, 1.40], [.34, 1.70], [.46, .90]], handLift: [[.11, -.12], [.24, .05], [.40, -.05]], reach: [[.12, -.20], [.30, -.08]],
      bladeTurn: [[.12, .1], [.25, 1.3], [.36, 1.6], [.48, .7]], bladeLift: [[.12, -.2], [.26, -.9], [.40, -.7]],
      shieldX: [[.09, -.42], [.135, -.42], [.20, .34], [.22, .27], [.27, .36], [.42, .16]], shieldY: [[.10, .02], [.20, .32], [.28, .36], [.42, .14]], shieldZ: [[.09, -.26], [.135, -.26], [.20, .16], [.27, .28], [.42, .04]],
      shieldTurn: [[.10, -.28], [.14, -.26], [.20, .32], [.29, .38], [.43, .10]], shieldTilt: [[.10, .32], [.145, .32], [.20, -.20], [.225, .08], [.27, -.16], [.42, .08]],
      leadX: [[.06, 0], [.12, .06], [.185, .40], [.40, .40], [.54, 0]], leadZ: [[.06, 0], [.12, .15], [.185, 0], [.40, 0], [.47, .10], [.54, 0]], rearX: [[.18, 0], [.29, .20], [.42, .20], [.53, 0]], rearZ: [[.15, 0], [.22, .12], [.29, .05], [.42, .02], [.48, .06], [.54, 0]]
    }
  },
  // No room to swing it, so he puts the haft across him and walks through the man.
  'maul:shove': {
    strikes: 'maul', speed: 17, contact: .19, seconds: .60, eases: .05, weapon: 'maul', times: [0, .03, .06, .09, .115, .14, .16, .175, .19, .205, .225, .25, .285, .33, .38, .43, .49, .55],
    gives: {
      x: [[.08, -.14], [.12, -.12], [.19, .32], [.26, .42], [.40, .30]], z: [[.08, -.18], [.125, -.18], [.19, .02], [.26, -.08], [.42, -.04]],
      hips: [[.09, .20], [.125, .20], [.19, -.10], [.28, -.20], [.42, -.10]], chest: [[.09, .22], [.13, .20], [.19, -.34], [.28, -.44], [.42, -.20]],
      lean: [[.09, -.06], [.13, -.06], [.19, .18], [.26, .34], [.42, .10]], nod: [[.10, .06], [.20, .12], [.34, .04]],
      handX: [[.09, -.06], [.125, -.06], [.19, .34], [.26, .40], [.42, .16]], handY: [[.09, .02], [.19, -.14], [.28, -.16], [.42, -.06]], handZ: [[.09, .22], [.125, .24], [.19, .36], [.27, .40], [.42, .12]],
      plane: [[.10, .10], [.20, .30], [.42, .10]], heft: [[.10, 1.50], [.14, 1.60], [.19, 1.44], [.28, 1.30], [.40, 1.0], [.50, .30]], slide: [[.10, .30], [.42, .20]],
      leadX: [[.05, 0], [.11, .08], [.175, .52], [.40, .52], [.54, 0]], leadZ: [[.05, 0], [.11, .15], [.175, 0], [.40, 0], [.47, .10], [.54, 0]], rearX: [[.17, 0], [.28, .24], [.42, .24], [.53, 0]], rearZ: [[.14, 0], [.21, .12], [.28, .05], [.42, .02], [.48, .06], [.54, 0]]
    }
  }
};

// The guard, breathed in and out from the knees, and the weight going slowly from one leg to the other.
function waiting(name, count = 8) {
  const heavy = name === 'maul', rests = heavy ? hammerGuard : guard, usual = animate(heavy ? 'hammer' : 'slash')(0);
  return { name: `${name}:idle`, loop: true, poses: Array.from({ length: count }, (_, i) => {
    const t = i / count, slow = late => Math.sin((t - late) * 2 * Math.PI), deep = late => Math.cos((t - late) * 4 * Math.PI);
    const c = { ...rests, x: rests.x + .028 * slow(0), anchor: rests.x + .02 * slow(.08), z: rests.z - .022 * deep(0), lean: rests.lean + .025 * slow(.06), bank: .03 * slow(0), chest: rests.chest + .05 * slow(.1),
      ...heavy ? { handZ: rests.handZ - .022 * deep(.08), heft: rests.heft - .03 * deep(.12) }
        : { handLift: rests.handLift + .05 * slow(.14), bladeLift: rests.bladeLift + .07 * slow(.2), shieldZ: rests.shieldZ - .024 * deep(.08), shieldTilt: .03 * slow(.15) } };
    return { ...usual, joints: { ...skeleton(c), side: usual.joints.side }, board: heavy ? [0, 0] : [c.shieldTurn, c.shieldTilt], sway: .06 + .03 * slow(.1), drift: .03 * slow(.1), loose: {}, wake: null };
  }) };
}

const samples = () => [...describe(Object.entries(blows)), waiting('gladius'), waiting('maul')];

module.exports = { samples, blows };
