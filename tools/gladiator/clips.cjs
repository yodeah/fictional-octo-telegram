// Every clip of every fighter in the showcase, by the name it is baked under.
const blows = require('./blows.cjs'), moves = require('./moves.cjs'), close = require('./close.cjs'), flail = require('./flail.cjs'), arbalest = require('./arbalest.cjs'), axe = require('./axe.cjs'), blades = require('./blades.cjs'), reactions = require('./reactions.cjs');

// The blows and runs animated first go by older names.
const renamed = { slash: 'gladius:slash', slam: 'gladius:slam', stab: 'gladius:stab', run: 'gladius:run', hammer: 'maul:slam', 'hammer:run': 'maul:run' };
// Which sheet a clip is on: what he stands and goes in, what he strikes with, and what is done to him. A bout asks for the
// last only now and then, and for `more`, his attacks beside the main ones, while the first bout runs.
const sheets = { stand: /^(idle|run|dash|brace)(:|$)/, struck: /^(hurt|reel|stun|dead)/ };
// Each fighter's main attacks. Whoever is not listed has all of his in one pack.
const main = { axe: ['cleave', 'hook', 'bash'], blades: ['lunge', 'cross', 'leap'] };
const sheetOf = (name, fighter) => Object.keys(sheets).find(sheet => sheets[sheet].test(name)) ?? (main[fighter]?.includes(name) ?? true ? 'blows' : 'more');

// Whose clips come from where, so that one fighter's are made without the others'.
const olds = fighter => [...blows.samples(), ...moves.samples()].filter(clip => renamed[clip.name]?.startsWith(`${fighter}:`)).map(clip => ({ ...clip, name: renamed[clip.name] }));
const makers = {
  gladius: () => [...olds('gladius'), ...close.samples().filter(clip => clip.name.startsWith('gladius:')), ...reactions.samples('gladius')],
  maul: () => [...olds('maul'), ...close.samples().filter(clip => clip.name.startsWith('maul:')), ...reactions.samples('maul')],
  flail: () => [...flail.samples(), ...close.samples().filter(clip => clip.name.startsWith('flail:')), ...reactions.samples('flail')],
  arbalest: () => [...arbalest.samples(), ...close.samples().filter(clip => clip.name.startsWith('arbalest:')), ...reactions.samples('arbalest', 'arbalest:', { kick: null })],
  axe: () => [...axe.samples(), ...reactions.samples('axe', 'axe:', { kick: null, ...axe.guards, ...axe.wounds })],
  blades: () => blades.samples()
};
// Whose pictures are older than these moves: strike a name off with his next bake.
const unbaked = ['gladius', 'maul', 'flail', 'arbalest'], added = /:hurt:(drag|knee)$/;
const known = {}, madeFor = fighter => known[fighter] ??= makers[fighter]().filter(clip => !(unbaked.includes(fighter) && added.test(clip.name)));
/** All clips, or with FIGHTER=axe in the environment only that one's, which is much quicker for a strip. */
const asked = () => process.env.FIGHTER ? [process.env.FIGHTER] : Object.keys(makers);
const all = () => asked().flatMap(madeFor);

const round = v => Math.round(v * 100) / 100 + 0;

/** One fighter's clips under their own short names, each with its sheet. `marks` says how far ahead of his place on the sand
 * his hips are in each pose, and where his head is, for a page to stand him by and hang his name over. */
const of = fighter => madeFor(fighter).map(clip => {
  const name = clip.name.slice(fighter.length + 1);
  const marks = clip.poses.map(({ joints: { hipL, hipR, head } }) => [(hipL[0] + hipR[0]) / 2, ...head].map(round));
  return { ...clip, name, sheet: sheetOf(name, fighter), marks };
});

module.exports = { all, asked, of };
