// Every clip of every fighter in the showcase, by the name it is baked under.
const close = require('./close.cjs'), flail = require('./flail.cjs'), arbalest = require('./arbalest.cjs'), axe = require('./axe.cjs'), gladius = require('./gladius.cjs'), maul = require('./maul.cjs'), blades = require('./blades.cjs'), knight = require('./knight.cjs'), wizard = require('./wizard.cjs'), demon = require('./demon.cjs'), bow = require('./bow.cjs'), fists = require('./fists.cjs'), reactions = require('./reactions.cjs');

// Which sheet a clip is on: what he stands and goes in, what he strikes with, and what is done to him. A bout asks for the
// last only now and then, and for `more`, his attacks beside the main ones, while the first bout runs.
const sheets = { stand: /^(idle|run|dash|brace)(:|$)/, struck: /^(hurt|reel|stun|dead)/ };
// Each fighter's main attacks. Whoever is not listed has all of his in one pack.
const main = { gladius: ['slash', 'slam', 'stab'], maul: ['slam', 'side', 'jab'], arbalest: ['shoot', 'butt'], axe: ['cleave', 'hook', 'bash'], blades: ['lunge', 'cross', 'leap'] };
const sheetOf = (name, fighter) => Object.keys(sheets).find(sheet => sheets[sheet].test(name)) ?? (main[fighter]?.includes(name) ?? true ? 'blows' : 'more');

// Whose clips come from where, so that one fighter's are made without the others'.
const makers = {
  skeleton: () => require('./skeleton.cjs').samples(),
  gladius: () => gladius.samples(),
  maul: () => maul.samples(),
  flail: () => [...flail.samples(), ...close.samples().filter(clip => clip.name.startsWith('flail:')), ...reactions.samples('flail')],
  arbalest: () => [...arbalest.samples(), ...close.samples().filter(clip => clip.name.startsWith('arbalest:')), ...reactions.samples('arbalest', 'arbalest:', { kick: null, ...arbalest.wounds })],
  axe: () => [...axe.samples(), ...reactions.samples('axe', 'axe:', { kick: null, ...axe.guards, ...axe.wounds })],
  blades: () => blades.samples(),
  knight: () => knight.samples(),
  wizard: () => wizard.samples(),
  demon: () => demon.samples(),
  bow: () => bow.samples(),
  fists: () => fists.samples()
};
// Who is there as a 3D model only and has no pictures (docs/showcase-plan.md).
const solid = ['knight', 'wizard', 'demon', 'skeleton', 'bow', 'fists'];
// Whose pictures are older than these moves: strike a name off with his next bake.
const unbaked = ['flail'], added = /:hurt:(drag|knee)$/;
const known = {}, madeFor = fighter => known[fighter] ??= makers[fighter]().filter(clip => !(unbaked.includes(fighter) && added.test(clip.name)));
/** All clips, or with FIGHTER=axe in the environment only that one's, which is much quicker for a strip. */
const asked = () => process.env.FIGHTER ? [process.env.FIGHTER] : Object.keys(makers);
const all = () => asked().flatMap(madeFor);

// Moves only the 3D models have in this shape: the pictures get no more bakes (docs/showcase-plan.md).
const ahead = { gladius: /^/, axe: /^(brace|cleave|hook)/, blades: /^caught:/ };

const round = v => Math.round(v * 100) / 100 + 0;

/** One fighter's clips under their own short names, each with its sheet. `marks` says how far ahead of his place on the sand
 * his hips are in each pose, and where his head is, for a page to stand him by and hang his name over. */
const of = fighter => madeFor(fighter).map(clip => {
  const name = clip.name.slice(fighter.length + 1);
  const marks = clip.poses.map(({ joints: { hipL, hipR, head } }) => [(hipL[0] + hipR[0]) / 2, ...head].map(round));
  return { ...clip, name, sheet: sheetOf(name, fighter), marks, ahead: solid.includes(fighter) || !!ahead[fighter]?.test(name) };
});

module.exports = { all, asked, of, solid };
