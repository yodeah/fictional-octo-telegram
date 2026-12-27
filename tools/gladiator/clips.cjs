// Every clip of every fighter in the showcase, by the name it is baked under.
const blows = require('./blows.cjs'), moves = require('./moves.cjs'), close = require('./close.cjs'), flail = require('./flail.cjs'), arbalest = require('./arbalest.cjs'), reactions = require('./reactions.cjs');

// The blows and runs animated first go by older names.
const renamed = { slash: 'gladius:slash', slam: 'gladius:slam', stab: 'gladius:stab', run: 'gladius:run', hammer: 'maul:slam', 'hammer:run': 'maul:run' };
// Which sheet a clip is on: what he stands and goes in, what he strikes with, and what is done to him. A bout asks for the
// last only now and then.
const sheets = { stand: /^(idle|run|dash|brace)$/, struck: /^(hurt|reel|stun|dead)/ };
const sheetOf = name => Object.keys(sheets).find(sheet => sheets[sheet].test(name)) ?? 'blows';

let known;
const all = () => known ??= [
  ...[...blows.samples(), ...moves.samples()].filter(clip => renamed[clip.name]).map(clip => ({ ...clip, name: renamed[clip.name] })), ...close.samples(), ...flail.samples(), ...arbalest.samples(),
  ...reactions.samples('gladius'), ...reactions.samples('maul'), ...reactions.samples('flail'), ...reactions.samples('arbalest', 'arbalest:', { kick: null })
];

const round = v => Math.round(v * 100) / 100 + 0;

/** One fighter's clips under their own short names, each with its sheet. `marks` says how far ahead of his place on the sand
 * his hips are in each pose, and where his head is, for a page to stand him by and hang his name over. */
const of = fighter => all().filter(clip => clip.name.startsWith(`${fighter}:`)).map(clip => {
  const name = clip.name.slice(fighter.length + 1);
  const marks = clip.poses.map(({ joints: { hipL, hipR, head } }) => [(hipL[0] + hipR[0]) / 2, ...head].map(round));
  return { ...clip, name, sheet: sheetOf(name), marks };
});

module.exports = { all, of };
