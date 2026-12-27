// The champion's joints for the clips the gladiator is baked in, straight from the game's rig.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const engine = join(__dirname, '../../idle/public/engine');

// The engine's sprite files, loaded in the page's order without a browser.
function loadSprites() {
  const page = readFileSync(join(engine, '../sprite-preview.html'), 'utf8');
  const files = [...page.matchAll(/engine\/((?:data|sim|sprites)[\w-]*\.js)"/g)].map(match => match[1]);
  const scope = { document: { createElement: () => ({ getContext: () => ({}) }) }, performance };
  scope.window = scope;
  createContext(scope);
  for (const file of files) runInContext(readFileSync(join(engine, file), 'utf8'), scope, { filename: file });
  return scope.HadesSprites;
}

const loops = ['idle', 'run', 'stun'];
// Pictures per clip. Fewer than the painted champion's, to keep the sheets small.
const clips = [
  ['idle', null, 4], ['run', null, 12], ['dash', null, 4], ['hurt', null, 3], ['stun', null, 4], ['brace', null, 1],
  ...['arc', 'thrust', 'kick', 'bash'].flatMap(shape => [['windup', shape, 3], ['active', shape, 4], ['recover', shape, 3]])
];

// The fall is the staggered body tipped over backward: how far, picture by picture.
const falls = [.06, .22, .46, .72, 1, .96, 1];

// The champion's usual clips, or others for what he is holding.
function samples(wanted = clips, holding = { weapon: 'gladius', shield: 'scutum' }) {
  const { rig, DIRECTIONS } = loadSprites();
  const spec = { team: 0, kit: 'murmillo', rig: 'original', cracks: 0, ...holding };
  const struck = rig(spec, 0, 'hurt', null, .3);
  const dead = { name: 'dead', loop: false, poses: falls.map(fall => ({
    // The sword arm opens as he goes down, so the blade ends flat on the sand.
    joints: { ...struck.j, aim: struck.j.aim.map((v, i) => v + ([-.1, .85, 1.08][i] - v) * fall) },
    sway: struck.p.sway, stride: 0, fall
  })) };
  return {
    directions: DIRECTIONS,
    clips: [...wanted.map(([anim, shape, count]) => ({
      name: shape ? `${anim}:${shape}` : anim,
      loop: loops.includes(anim),
      poses: Array.from({ length: count }, (_, i) => {
        const { j, p } = rig(spec, 0, anim, shape, loops.includes(anim) ? i / count : count > 1 ? i / (count - 1) : 0);
        return { joints: j, sway: p.sway, stride: p.stride };
      })
    })), dead]
  };
}

module.exports = { samples, clips, loadSprites };
