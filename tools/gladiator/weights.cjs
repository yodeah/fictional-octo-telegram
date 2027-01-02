// What everything on him weighs, and what that does to the body carrying it. Kilograms, a little heavier than
// history, since he has to look loaded at arena size.
const BODY = 85, STEP = 1 / 240, GRAVITY = 14;
const worn = { helmet: 5, pauldron: 4, manica: 3, baldric: 2, belt: 6, greave: 3 };
// The flail man goes light under a pelt and horns; the crossbowman carries a coat of scales, a kettle hat and his bolts.
const wardrobe = {
  murmillo: worn,
  // Next to nothing on his chest: a strap, a broad belt with an iron plate, bracers and boots.
  maul: { harness: 2, belt: 8, manica: 2, greave: 3 },
  flail: { helmet: 6, mantle: 7, harness: 3, manica: 4, belt: 5, greave: 3 },
  arbalest: { helmet: 6, coat: 15, spaulder: 7, quiver: 5, belt: 4, greave: 4 },
  axe: { mail: 10, collar: 4, spaulder: 4, harness: 2, belt: 5, greave: 3 },
  blades: { harness: 2, belt: 3, greave: 3 },
  // Plate from the neck to the toes, and only his head bare.
  knight: { harness: 18, spaulder: 7, manica: 6, belt: 5, greave: 7 },
  // Nothing but a quiver and its belt.
  bow: { quiver: 3, belt: 2, dagger: .9 },
  // Nothing at all.
  fists: {},
  // Cloth from neck to knee, and boots.
  wizard: { coat: 5, belt: 4, greave: 3 },
  // Wool and gilded iron at wrists and shins. What his wings weigh, they carry.
  demon: { coat: 7, belt: 5, manica: 3, greave: 5 }
};
// What hangs loose (cloth.cjs), in kilograms: the lighter, the more the air holds it back.
const cloth = { cloak: 3, braid: .8, skirt: 1.6 };
// The round shield is a third of the tower shield, the buckler half of that again. `ball` is the flail's head, which
// hangs on the chain apart from its handle.
const held = { gladius: 1.4, scutum: 11, maul: 13, flail: 1.6, ball: 4.2, round: 4.5, buckler: 2, arbalest: 12, bolt: .4, axe: 3, sword: 1.5, longsword: 2.4, dagger: .6, staff: 2.8, greatsword: 3, bow: 1.2, shaft: .3, fist: .7 };
const weigh = clothes => Object.values(clothes).reduce((sum, kilos) => sum + kilos, BODY);
const total = weigh(worn);

// A piece hanging on straps: heavy ones answer late and swing slowly, light ones rattle.
function strap(kilos) {
  const pull = (2 * Math.PI * 7 / Math.sqrt(kilos / 3)) ** 2, drag = .55 * Math.sqrt(pull);
  let at = [0, 0, 0], speed = [0, 0, 0];
  return push => {
    speed = speed.map((v, i) => v + (-pull * at[i] - drag * v - push[i]) * STEP);
    at = at.map((v, i) => Math.max(-.045, Math.min(.045, v + speed[i] * STEP)));
    return at;
  };
}

// Eases toward a value that jumps about, as a body with mass must.
function follower(seconds) {
  let at;
  return value => {
    at = at ? at.map((v, i) => v + (value[i] - v) * STEP / seconds) : value;
    return at;
  };
}

// How the body answers its load through a whole blow, step by step. at(time) gives the hand-made pose: where
// each load, the hips, the chest and the head are, and when a foot is off the sand.
function bear(at, seconds, clothes = worn, eases = .08) {
  const total = weigh(clothes);
  const track = Array.from({ length: Math.ceil(seconds / STEP) + 1 }, (_, i) => at(i * STEP));
  // Acceleration, from three steps to either side so the keys' corners don't rattle him.
  const force = (i, spot) => {
    const [a, b, c] = [i - 6, i, i + 6].map(n => spot(track[Math.max(0, Math.min(track.length - 1, n))]));
    return b.map((v, k) => (a[k] - 2 * v + c[k]) / (6 * STEP) ** 2);
  };
  const lever = ({ loads, hips }) => [0, 1].map(k => loads.reduce((sum, [kilos, spot]) => sum + kilos * (spot[k] - hips[k]), 0) / total);
  const rest = lever(track[0]), lean = follower(.045), sink = follower(.03);
  const straps = Object.entries(clothes).map(([name, kilos]) => [name, strap(kilos), { helmet: 'head', belt: 'hips', greave: 'hips', quiver: 'hips' }[name] ?? 'chest']);
  let bounce = 0, bounceSpeed = 0;
  return track.map((now, i) => {
    // The hips go the other way from what the hands hold out, so the weight stays over his feet.
    const [ahead, aside] = lean(lever(now).map((v, k) => (rest[k] - v) * 1.7));
    // Heaving a load up, or stopping it, presses him into the sand; letting it drop lightens him.
    const [press] = sink([now.loads.reduce((sum, [kilos, spot], n) => sum + kilos * force(i, moment => moment.loads[n][1])[2], 0) / (total * GRAVITY)]);
    // Each footfall jars all of it: the knees give and push back.
    const landed = i > 0 && now.feet.some((up, foot) => up < .004 && track[i - 1].feet[foot] >= .004);
    if (landed) bounceSpeed -= .010 * (total + now.loads.reduce((sum, [kilos]) => sum + kilos, 0));
    bounceSpeed += (-900 * bounce - 34 * bounceSpeed) * STEP;
    bounce += bounceSpeed * STEP;
    // Into the blow and out of it he stands as the guard has him.
    const share = Math.min(1, Math.min(i, track.length - 1 - i) * STEP / eases);
    return {
      ahead: ahead * share, aside: aside * share, sink: share * (Math.max(-.05, Math.min(.12, press * .16)) - Math.max(-.09, Math.min(.03, bounce))),
      loose: Object.fromEntries(straps.map(([name, swing, anchor]) => [name, [...swing(force(i, moment => moment[anchor]).map(v => v * .22))]]))
    };
  });
}

// What a hit does to the one who takes it: the weight behind the blow and its speed, against everything he weighs.
// Behind a blade is little more than the arm; behind the shield, the shoulder; the maul brings its own. The flail's
// head flies free of the arm, so only the chain's pull comes with it. A bolt has nobody behind it at all, but it stops
// dead in him and leaves everything it had: `bite` counts for that. So does an arrow off the string, a `shaft`.
const behind = { gladius: 1.2, scutum: 12, maul: 7, ball: 4.4, flail: 6, round: 9, arbalest: 14, bolt: 0, foot: 16, axe: 3.4, sword: 2.6, longsword: 4.4, shoulder: 20, dagger: 2, staff: 5, flame: 9, greatsword: 5, bow: 5, shaft: 0, fist: 8 };
const bite = { bolt: 22, shaft: 22 };
function impact(striker, speed, victim = ['gladius', 'scutum'], clothes = worn) {
  const mass = victim.reduce((sum, item) => sum + held[item], weigh(clothes));
  const jolt = ((held[striker] ?? 0) * (bite[striker] ?? 1) + behind[striker]) * speed / mass;
  return {
    // How far he is driven back, how long he reels, how high he leaves the sand and how long the hit hangs.
    push: .2 * jolt, stagger: .09 * jolt, lift: Math.max(0, jolt - 6.5) * .075, freeze: .03 + .011 * jolt
  };
}

module.exports = { bear, impact, worn, wardrobe, cloth, held, follower, STEP, GRAVITY };
