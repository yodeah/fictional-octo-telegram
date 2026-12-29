// A halting guard. The sword still snaps through the last tenth of a second of the stroke.
const { samples: legionary } = require('./gladius.cjs');
const attacks = ['slash', 'stab', 'rising', 'chop', 'kick'];
const round = t => Math.round(t * 1000) / 1000;

function samples() {
  return legionary().filter(clip => !/:(slam|rim|shove)$/.test(clip.name)).map(clip => {
    const name = clip.name.replace('gladius:', 'skeleton:');
    if (!attacks.includes(name.split(':')[1])) return { ...clip, name };
    const { contact, seconds, impact } = clip, windup = contact + .22;
    const times = clip.times.map(t => round(t + .22 * Math.min(1, t / (contact - .1)) + .2 * Math.max(0, (t - contact) / (seconds - contact))));
    return { ...clip, name, times, contact: round(windup), seconds: round(seconds + .42),
      impact: { ...impact, push: impact.push * .55, stagger: impact.stagger * .5, freeze: impact.freeze * .7 } };
  });
}
module.exports = { samples };
