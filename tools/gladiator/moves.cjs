// The rest of what a bout needs beside the big blows: running under a load, a stab, and today's own poses for
// everything between, for the man with sword and shield and the one with the maul.
const { samples: posed, loadSprites } = require('./poses.cjs');
const { skeleton, describe, blows, guard, hammerGuard, circle } = require('./blows.cjs');

const between = [['dash', null, 3], ['hurt', null, 3], ['stun', null, 4], ['brace', null, 1], ['windup', 'kick', 2], ['active', 'kick', 3], ['recover', 'kick', 2]];
const jab = [['windup', 'thrust', 2], ['active', 'thrust', 3], ['recover', 'thrust', 2]];
const round = turns => Math.cos(turns * 2 * Math.PI);

// One stride: the feet travel as the game moves them, so they never slide. The left lands at the half, the right at
// the start. Each landing drops the body, and what it carries lands a moment later.
function run(heavy, count = 12) {
  const { strideLength } = loadSprites();
  return Array.from({ length: count }, (_, i) => {
    const t = i / count, reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .25;
    const drop = late => round(2 * (t - late)), swing = round(t - .5), after = round(t - .58);
    const c = {
      ...heavy ? hammerGuard : guard, x: 0, anchor: 0, stance: .25,
      leadX: .12 + reach, leadZ: Math.max(0, lift), rearX: -.12 - reach, rearZ: Math.max(0, -lift),
      z: heavy ? 1.02 - .055 * drop(.08) : 1.10 - .042 * drop(.08), hips: .26 * swing,
      ...heavy ? {
        // Shouldered, both hands on the short end: he bends under it and rolls over each foot.
        chest: .34 - .12 * swing, lean: .36 + .05 * drop(.12), bank: -.12 + .07 * Math.sin(t * 2 * Math.PI), nod: .04,
        handX: .52, handY: .30, handZ: 1.53 - .05 * drop(.14), plane: .10, heft: Math.PI - .62 + .07 * drop(.18), slide: -.34
      } : {
        chest: .22 - .34 * swing, lean: .30 + .03 * drop(.12), bank: .03 * Math.sin(t * 2 * Math.PI), nod: 0,
        handTurn: 1.75 - .55 * after, handLift: -.95 + .12 * after, reach: .84, bladeTurn: 2.75 - .25 * round(t - .64), bladeLift: -.18 + .14 * drop(.2),
        shieldX: .66 - .10 * after, shieldY: -.52, shieldZ: 1.30 - .05 * drop(.17), shieldTurn: -.10, shieldTilt: .10 + .07 * drop(.2)
      }
    };
    const joints = skeleton(c, (heavy ? .08 : .04) * Math.sin(t * 2 * Math.PI)), give = -.022 * drop(.2);
    const side = heavy ? circle(c.plane, c.heft - Math.PI / 2) : [-.3, .2, .93];
    return {
      joints: { ...joints, side }, sway: .48 + .10 * drop(.2), drift: .12 * Math.sin((t - .1) * 2 * Math.PI), swirl: .22 * round(t - .4), stride: 0,
      loose: Object.fromEntries(['helmet', 'pauldron', 'manica', 'baldric', 'belt', 'greave'].map(name => [name, [0, 0, name === 'greave' ? 0 : give]])),
      board: [c.shieldTurn ?? 0, c.shieldTilt ?? 0], weapon: heavy ? 'maul' : 'gladius'
    };
  });
}

function samples() {
  const maul = { weapon: 'maul', shield: null };
  const hammer = posed([...between, ...jab], maul).clips.map(clip => ({ ...clip, name: `hammer:${clip.name}`, poses: clip.poses.map(pose => ({ ...pose, weapon: 'maul' })) }));
  return [
    { name: 'run', loop: true, poses: run(false) }, { name: 'hammer:run', loop: true, poses: run(true) },
    ...describe([['stab', blows.stab]]), ...posed(between).clips, ...hammer
  ];
}

module.exports = { samples, run };
