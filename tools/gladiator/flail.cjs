// The flail man: a handle, a chain and an iron head that answers late. Only the handle is keyed. The head follows by
// its own weight (chain.cjs), so every blow is thrown early, from the legs, and is still pulling at him long after.
const { describe, skeleton, animate, way, add, kits } = require('./blows.cjs');
const { swing } = require('./chain.cjs');
const { held, wardrobe } = require('./weights.cjs');
const { loadSprites } = require('./poses.cjs');

// Half sideways, the small shield well out in front and the handle back by his ear, the head hanging behind his arm.
const guard = {
  x: 0, z: 1.08, hips: .22, chest: .50, lean: .12, bank: 0, nod: .02,
  handTurn: .62, handLift: -.42, reach: .74, bladeTurn: .52, bladeLift: .72, edge: 0,
  shieldX: .92, shieldY: -.40, shieldZ: 1.72, shieldTurn: -.12, shieldTilt: 0,
  leadX: .52, leadZ: 0, rearX: -.58, rearZ: 0
};
const HANDLE = .60;
const endOf = j => add(j.handR, j.aim, HANDLE / 1.38);

const kit = kits.flail = {
  guard, clothes: wardrobe.flail, length: HANDLE, smear: 24,
  loads: (j, hung) => [[held.flail, add(j.handR, j.aim, .2)], [held.ball, hung.points.at(-1)], [held.round, j.handL]],
  hang(track, { seconds = Infinity, settle = seconds * .45, struck }) {
    return swing(track.map(endOf), {
      settle,
      // His own trunk is in the way of it, and so are the legs it is thrown at.
      bodies: i => [{ at: track[i].waist, r: .17, low: 1.1, high: 2.6 }, ...struck?.(i) ?? []]
    });
  }
};
const STEP = 1 / 240;

const blows = {
  // Sunk on the back leg he throws the head round behind him; the legs uncoil under it, the handle comes over and
  // stops, and the head goes on without him, past the shield it was meant for, and takes his arm and back along.
  strike: {
    strikes: 'ball', contact: .35, seconds: .86, settle: .60,
    times: [0, .04, .08, .12, .16, .20, .235, .265, .29, .31, .325, .34, .35, .365, .38, .395, .415, .44, .47, .505, .545, .59, .64, .69, .74, .79, .83],
    keys: {
      x: [[.12, -.24], [.20, -.20], [.32, .36], [.40, .52], [.52, .50], [.66, .26]],
      z: [[.12, .94], [.19, 1.06], [.33, .80], [.41, .74], [.54, .82], [.70, 1.00]],
      hips: [[.12, .72], [.18, .74], [.285, -.34], [.38, -.62], [.52, -.56]],
      chest: [[.14, 1.18], [.205, 1.24], [.315, -.16], [.41, -1.04], [.54, -1.02]],
      lean: [[.13, -.16], [.205, -.22], [.32, .36], [.42, .72], [.54, .64], [.70, .22]],
      bank: [[.15, -.18], [.21, -.16], [.33, .14], [.44, .22], [.56, .14]],
      nod: [[.18, -.06], [.34, .06], [.46, .10], [.60, .04]],
      handTurn: [[.10, 1.45], [.17, 2.10], [.22, 1.76], [.275, .48], [.325, .18], [.42, -.88], [.52, -1.02]],
      handLift: [[.10, -.30], [.17, .50], [.22, .95], [.275, .64], [.325, .39], [.42, -.50], [.54, -.68]],
      reach: [[.12, .84], [.20, .80], [.29, .92], [.34, .97], [.44, .88], [.56, .82]],
      bladeTurn: [[.07, .90], [.14, 2.30], [.195, 2.63], [.24, 1.42], [.285, .02], [.335, .07], [.44, -1.02], [.56, -1.20]],
      bladeLift: [[.07, .15], [.14, .10], [.195, .74], [.24, .94], [.285, .55], [.335, .27], [.44, -.42], [.58, -.30]],
      shieldX: [[.14, 1.02], [.20, .98], [.32, .40], [.42, -.10], [.54, -.02], [.68, .62]],
      shieldY: [[.14, -.22], [.21, -.28], [.32, -.82], [.42, -1.06], [.55, -1.00], [.70, -.62]],
      shieldZ: [[.14, 1.86], [.21, 1.84], [.32, 1.58], [.43, 1.74], [.56, 1.50], [.70, 1.60]],
      shieldTurn: [[.16, -.30], [.22, -.24], [.34, .80], [.44, 1.35], [.56, 1.20], [.70, .20]],
      shieldTilt: [[.16, -.12], [.32, .20], [.44, -.22], [.58, .10]],
      leadX: [[.11, .52], [.19, .66], [.285, 1.12], [.56, 1.12], [.72, .52]],
      leadZ: [[.11, 0], [.19, .26], [.285, 0], [.57, 0], [.64, .12], [.72, 0]],
      rearX: [[.24, -.58], [.40, -.24], [.58, -.24], [.72, -.58]],
      rearZ: [[.20, 0], [.32, .16], [.44, .10], [.50, .02], [.60, .05], [.72, 0]]
    }
  },
  // Low and flat from behind the hip. The chain winds itself round the shins, he throws his weight back on it and the
  // other man's feet come along.
  wrap: {
    strikes: 'ball', contact: .30, seconds: .78, settle: .60,
    struck: i => i * STEP > .24 && i * STEP < .50 ? [{ at: [2.36 - Math.max(0, Math.min(1, (i * STEP - .37) / .12)) * .42, -.02], r: .16, low: 0, high: 1.3 }] : [],
    times: [0, .04, .08, .12, .16, .195, .22, .24, .26, .275, .29, .30, .315, .33, .345, .365, .39, .42, .455, .49, .53, .575, .62, .67, .72, .75],
    keys: {
      x: [[.10, -.20], [.16, -.16], [.27, .36], [.34, .44], [.46, .02], [.56, -.08]],
      z: [[.10, .86], [.17, .88], [.28, .66], [.35, .64], [.46, .86], [.60, 1.02]],
      hips: [[.10, .76], [.15, .78], [.25, -.30], [.33, -.50], [.45, .40], [.56, .50]],
      chest: [[.12, 1.22], [.17, 1.26], [.27, -.05], [.345, -.62], [.46, .60], [.58, .80]],
      lean: [[.12, .34], [.18, .36], [.28, .80], [.345, .86], [.46, -.10], [.56, -.20], [.68, .06]],
      bank: [[.13, .12], [.30, .16], [.46, -.12]],
      handTurn: [[.10, 1.75], [.16, 1.95], [.24, .70], [.30, .05], [.355, -.35], [.46, .45], [.58, .90]],
      handLift: [[.10, -.70], [.17, -.62], [.26, -.62], [.34, -.66], [.46, -.18], [.58, -.30]],
      reach: [[.12, .92], [.18, .92], [.27, .97], [.35, .97], [.46, .70], [.58, .68]],
      bladeTurn: [[.10, 2.2], [.155, 2.7], [.22, 1.3], [.28, .10], [.34, -.55], [.40, -.45], [.47, .10], [.60, .40]],
      bladeLift: [[.10, -.10], [.17, -.10], [.28, -.24], [.36, -.20], [.47, .30], [.60, .62]],
      shieldX: [[.12, 1.00], [.18, .96], [.28, .30], [.35, .10], [.46, 1.00], [.58, 1.04]],
      shieldY: [[.12, -.20], [.28, -.90], [.35, -1.00], [.46, -.55]],
      shieldZ: [[.12, 1.40], [.28, 1.30], [.36, 1.36], [.47, 1.70]],
      shieldTurn: [[.14, -.25], [.28, .85], [.36, 1.05], [.48, -.05]],
      leadX: [[.09, .52], [.16, .66], [.25, 1.16], [.36, 1.16], [.40, 1.10], [.62, .52]],
      leadZ: [[.09, 0], [.16, .16], [.25, 0], [.42, 0], [.52, .12], [.62, 0]],
      rearX: [[.20, -.58], [.31, -.34], [.38, -.34], [.47, -.62], [.62, -.58]],
      rearZ: [[.17, 0], [.25, .10], [.31, 0], [.38, 0], [.43, .12], [.48, 0]]
    }
  },
  // With a man inside the chain's length only the shield is quick enough: a short punch with its boss off the back leg.
  punch: {
    strikes: 'round', contact: .20, seconds: .60, settle: .40,
    times: [0, .03, .06, .09, .12, .145, .165, .18, .20, .215, .235, .26, .29, .33, .37, .42, .47, .52, .57],
    keys: {
      x: [[.09, -.14], [.13, -.12], [.20, .30], [.26, .38], [.38, .32]],
      z: [[.10, .92], [.19, .98], [.26, .88], [.42, .98]],
      hips: [[.09, -.30], [.13, -.32], [.195, .62], [.27, .74], [.40, .60]],
      chest: [[.10, -.36], [.14, -.36], [.20, .98], [.27, 1.22], [.40, 1.00]],
      lean: [[.11, .10], [.20, .38], [.27, .46], [.42, .24]],
      nod: [[.12, .06], [.21, .14], [.34, .04]],
      handTurn: [[.10, .30], [.20, 1.25], [.29, 1.75], [.42, 1.30]],
      handLift: [[.10, -.60], [.22, -.75], [.32, -.55], [.46, -.45]],
      reach: [[.12, .66], [.22, .76], [.32, .86], [.46, .78]],
      bladeTurn: [[.12, .50], [.22, 1.00], [.32, 1.60], [.46, 1.00]],
      bladeLift: [[.12, .80], [.22, .50], [.32, .30], [.46, .60]],
      shieldX: [[.09, .30], [.135, .28], [.20, 1.30], [.225, 1.36], [.32, 1.24], [.46, .98]],
      shieldY: [[.10, -.62], [.14, -.60], [.20, -.06], [.27, -.02], [.42, -.30]],
      shieldZ: [[.10, 1.60], [.14, 1.58], [.20, 1.84], [.27, 1.90], [.42, 1.70]],
      shieldTurn: [[.10, -.35], [.14, -.32], [.20, .36], [.28, .46], [.42, .10]],
      shieldTilt: [[.10, .25], [.19, -.18], [.225, .10], [.30, -.10], [.42, .06]],
      leadX: [[.06, .52], [.12, .60], [.185, .98], [.40, .98], [.54, .52]],
      leadZ: [[.06, 0], [.12, .16], [.185, 0], [.40, 0], [.47, .10], [.54, 0]],
      rearX: [[.18, -.58], [.29, -.36], [.42, -.36], [.53, -.58]],
      rearZ: [[.15, 0], [.21, .12], [.29, .06], [.42, .02], [.53, 0]]
    }
  }
};
for (const blow of Object.values(blows)) Object.assign(blow, { weapon: 'flail', kit, shape: 'arc' });

// The head never quite hangs still: it turns on the end of its chain while he shifts from foot to foot.
function loops() {
  const breathe = t => ({
    ...guard, anchor: 0, x: .03 * Math.sin(t), z: guard.z - .022 * Math.cos(2 * t), lean: guard.lean + .03 * Math.sin(t), bank: .03 * Math.cos(t),
    chest: guard.chest + .06 * Math.sin(t - .4), handLift: guard.handLift + .05 * Math.sin(t - .7), bladeTurn: guard.bladeTurn + .22 * Math.sin(t - .9),
    bladeLift: guard.bladeLift + .12 * Math.cos(t - .9), shieldZ: guard.shieldZ - .03 * Math.cos(2 * t - .6), shieldX: guard.shieldX + .03 * Math.sin(t - .4)
  });
  return [cycle('flail:idle', 1.25, 8, t => breathe(t * 2 * Math.PI))];
}

// A loop's chain has gone round often enough to have forgotten how it started.
function cycle(name, seconds, count, channels, dress = () => ({})) {
  const steps = Math.round(seconds / STEP), turns = 5;
  const track = Array.from({ length: steps * turns }, (_, i) => skeleton(...[channels(i / steps % 1)].flat()));
  const hung = kit.hang(track, {}).slice(-steps);
  return {
    name, loop: true, poses: Array.from({ length: count }, (_, i) => {
      const at = Math.round(i / count * steps), t = i / count, c = [channels(t)].flat()[0];
      return { joints: { ...skeleton(...[channels(t)].flat()), side: way(0, 1.2) }, sway: .06, drift: 0, swirl: 0, stride: 0, loose: {}, board: [c.shieldTurn, c.shieldTilt], weapon: 'flail', chain: hung[at].points, ...dress(t) };
    })
  };
}

// Bent low behind the shield, the handle trailing: at each landing the head drops, and swings through as he pushes off.
function run(count = 12) {
  const { strideLength } = loadSprites(), round = turns => Math.cos(turns * 2 * Math.PI);
  return cycle('flail:run', .66, count, t => {
    const reach = (.25 - Math.abs(t - .5)) * strideLength, lift = Math.sin(t * 2 * Math.PI) * .27, drop = late => round(2 * (t - late)), swing = round(t - .5);
    return [{
      ...guard, x: 0, anchor: 0, stance: .25, leadX: .12 + reach, leadZ: Math.max(0, lift), rearX: -.12 - reach, rearZ: Math.max(0, -lift),
      z: 1.05 - .055 * drop(.08), hips: .30 * swing, chest: .30 - .32 * swing, lean: .42 + .05 * drop(.12), bank: .05 * Math.sin(t * 2 * Math.PI), nod: .04,
      handTurn: 1.95 - .50 * round(t - .58), handLift: -.80 + .14 * round(t - .58), reach: .88, bladeTurn: 2.6 - .35 * round(t - .64), bladeLift: .10 + .18 * drop(.2),
      shieldX: .74 + .12 * round(t - .06), shieldY: -.40, shieldZ: 1.52 - .05 * drop(.17), shieldTurn: -.10 - .12 * round(t - .1), shieldTilt: .16 + .08 * drop(.2)
    }, .05 * Math.sin(t * 2 * Math.PI)];
  }, t => ({ sway: .42 + .10 * round(2 * (t - .2)), drift: .12 * Math.sin((t - .1) * 2 * Math.PI), swirl: .24 * round(t - .4), loose: shaken(kit.clothes, -.024 * round(2 * (t - .2))) }));
}
// Everything strapped to him drops with each step, a moment late.
const shaken = (clothes, give) => Object.fromEntries(Object.keys(clothes).map(name => [name, [0, 0, name === 'greave' ? 0 : give]]));

const samples = () => [...describe(Object.entries(blows).map(([name, blow]) => [`flail:${name}`, blow])), ...loops(), run()];

module.exports = { samples, run, shaken, blows, guard, kit, cycle, endOf };
