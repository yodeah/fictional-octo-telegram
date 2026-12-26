// The sprites the painter is held to. Each scenario is deterministic: its digest is the hash of every
// canvas call it makes and of every sprite's size and place, pinned in fixtures/sprite-traces.json
// from the painter before it was split.
import { seeded } from './render-harness.ts';
import { frame, spritePage, type SpritePage } from './sprite-harness.ts';
import { contactSheetData } from '../tools/contact-sheet-data.ts';
import { uniques, uniqueType } from '../src/rules/uniques.ts';
import { helms, weapons } from '../src/rules/gear.ts';

type Scenario = (page: SpritePage) => void;

const TURN = Math.PI * 2;
/** Toward the camera, across it, away, and between. */
const FACINGS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => i / 8 * TURN + .05);
const SHAPES = ['arc', 'thrust', 'thrust-mid', 'thrust-jab', 'disengage', 'hook', 'slam', 'spin', 'kick', 'bash', 'nova', 'self', 'bolt', 'roll'];
const APPEARANCE = contactSheetData().appearance;

const fighter = (page: SpritePage, kit: string, extra: object = {}) => {
  const k = page.data.kits[kit];
  return { team: 0, kit, armor: k.armor, weapon: k.weapon, spare: k.reserve, shield: k.shield === 'none' ? null : k.shield, cracks: 0, frozen: false, ...extra };
};

/** The contact sheet's poses. */
const POSES: [string, number][] = [['idle', 0], ['windup', .8], ['active', 0], ['recover', 0]];

/** Every weapon and attack in the contact sheet's poses, from the front, side and back. */
const sheet: Scenario = page => {
  let n = 0;
  for (const [weapon, w] of Object.entries<any>(page.data.weapons)) {
    const kit = w.style === 'melee' ? 'murmillo' : 'sagittarius';
    const spec = fighter(page, kit, { weapon, spare: page.data.kits[kit].weapon === weapon ? page.data.kits[kit].reserve : page.data.kits[kit].weapon, shield: w.twoHanded ? null : page.data.kits[kit].shield });
    for (const shape of new Set([w.shape, w.alt?.shape].filter(Boolean) as string[])) {
      for (const [anim, t] of POSES) frame(page, spec, FACINGS[n++ % 8]!, anim, anim === 'idle' ? null : shape, t);
    }
  }
};

/** Every look of a blow on every weapon, through all its frames, on champions and on a shared body. */
const blows: Scenario = page => {
  let n = 0;
  for (const weapon of Object.keys(page.data.weapons)) {
    for (const shape of SHAPES) {
      const kit = ['murmillo', 'sagittarius', 'duelist'][n % 3]!;
      const spec = fighter(page, kit, { weapon, shield: null });
      for (const anim of ['windup', 'active', 'recover']) {
        frame(page, spec, FACINGS[n++ % 8]!, anim, shape, [0, .35, .5, .7, 1][n % 5]!);
      }
    }
    // Windups and recoveries with no shape given, and the last windup frame of a thrust.
    const spec = fighter(page, 'murmillo', { weapon, rig: 'new' });
    frame(page, spec, FACINGS[n++ % 8]!, 'windup', null, 1);
    frame(page, spec, FACINGS[n++ % 8]!, 'windup', 'thrust', 1);
    frame(page, spec, FACINGS[n++ % 8]!, 'active', 'arc', 1);
  }
};

/** Standing, running, dashing, hit, braced, staggered and falling, per weapon and body. */
const moves: Scenario = page => {
  const bodies = ['murmillo', 'sagittarius', 'duelist', 'frostmage', 'executioner'];
  let n = 0;
  for (const weapon of Object.keys(page.data.weapons)) {
    for (const kit of bodies) {
      const shield = [null, 'scutum', 'buckler', 'codex', 'kite', 'round', 'tower'][n % 7]!;
      const spec = fighter(page, kit, { weapon, shield, team: n % 2, cracks: n % 4, rig: n % 3 ? 'new' : 'original' });
      frame(page, spec, FACINGS[n % 8]!, 'idle', null, n % 4 / 4);
      frame(page, spec, FACINGS[(n + 3) % 8]!, 'run', n % 16, n % 7 / 7);
      frame(page, spec, FACINGS[(n + 5) % 8]!, 'dash', n % 2 ? 'roll' : null, n % 5 / 4);
      frame(page, spec, FACINGS[(n + 1) % 8]!, 'hurt', n % 17 || null, n % 3 / 2);
      frame(page, spec, FACINGS[(n + 2) % 8]!, 'brace', null, 0);
      frame(page, spec, FACINGS[(n + 6) % 8]!, 'stun', null, n % 6 / 6);
      frame(page, spec, FACINGS[(n + 7) % 8]!, 'dead', null, [0, .4, .7, 1][n % 4]!);
      n++;
    }
  }
};

/** Every armor on each body it can be worn on, standing and fallen, and every shield. */
const armors: Scenario = page => {
  let n = 0;
  for (const armor of Object.keys(page.data.armors)) {
    for (const kit of ['murmillo', 'sagittarius', 'raider', 'hoplite']) {
      for (const facing of [1, 3, 5, 7]) {
        const spec = fighter(page, kit, { armor, team: n % 2 });
        frame(page, spec, FACINGS[(facing + n % 2) % 8]!, ['idle', 'run', 'windup', 'dead'][n % 4]!, n % 4 === 1 ? n % 16 : 'arc', n % 3 / 2);
        n++;
      }
      frame(page, fighter(page, kit, { armor, appearance: { ...APPEARANCE, bare: false, unarmed: false } }), FACINGS[n % 8]!, 'dead', null, 1);
    }
  }
  for (const kit of Object.keys(page.data.kits)) {
    for (const facing of FACINGS) frame(page, fighter(page, kit, { team: n % 2, frozen: n++ % 9 === 0 }), facing, 'idle', null, 0);
    for (const facing of FACINGS) frame(page, fighter(page, kit), facing, 'dead', null, 1);
  }
  for (const shield of Object.keys(page.data.shields)) {
    for (const facing of FACINGS) for (const cracks of [0, 3]) {
      frame(page, fighter(page, 'duelist', { shield, cracks }), facing, 'idle', null, 0);
      frame(page, fighter(page, 'murmillo', { shield, cracks }), facing, cracks ? 'dead' : 'brace', null, cracks ? 1 : 0);
    }
  }
};

/** The bare shade: each gender and hair, unarmed, from all round. */
const shades: Scenario = page => {
  let n = 0;
  for (const gender of ['Man', 'Woman', 'Nonbinary']) for (const hair of ['Cropped', 'Braided', 'Shaved']) {
    for (const facing of FACINGS) {
      const appearance = { ...APPEARANCE, gender, hair, bare: n % 2 === 0, unarmed: n % 3 === 0 };
      const kit = n % 4 ? 'murmillo' : 'sagittarius';
      frame(page, fighter(page, kit, { armor: 'leather', appearance, rig: n % 5 ? 'original' : 'new', shield: n % 2 ? 'scutum' : null }),
        facing, ['idle', 'run', 'dead', 'windup'][n % 4]!, n % 4 === 1 ? n % 16 : 'thrust', n % 3 / 2);
      n++;
    }
  }
};

/** Every unique helm over the shade's head, from the front, sides and back, standing and fallen. */
const helmets: Scenario = page => {
  const types = [...new Set([...Object.keys(helms), ...uniques.map(u => uniqueType(u.key)!).filter(t => Object.hasOwn(helms, t))]), 'cowl', 'cap', 'galea'];
  let n = 0;
  for (const helm of types) {
    for (const [i, facing] of FACINGS.entries()) {
      const appearance = { ...APPEARANCE, gender: ['Man', 'Woman'][n % 2], hair: ['Cropped', 'Braided', 'Shaved'][n % 3], bare: true, unarmed: false, helm };
      const kit = i % 2 ? 'sagittarius' : 'murmillo';
      frame(page, fighter(page, kit, { armor: i % 3 ? 'leather' : page.data.kits[kit].armor, appearance }), facing, n % 11 === 0 ? 'dead' : 'idle', null, n % 11 === 0 ? 1 : 0);
      n++;
    }
    frame(page, fighter(page, 'sagittarius', { appearance: { ...APPEARANCE, bare: false, unarmed: false, helm } }), FACINGS[2]!, 'dead', null, 1);
    frame(page, fighter(page, 'murmillo', { appearance: { ...APPEARANCE, bare: false, unarmed: false, helm } }), FACINGS[6]!, 'dead', null, 1);
  }
};

/** Unique weapons and the champions' finer gear, gilded and plain, held, slung and fallen. */
const arsenal: Scenario = page => {
  let n = 0;
  for (const [type, gear] of Object.entries(weapons)) {
    if (!gear.base || !Object.hasOwn(page.data.weapons, gear.base)) continue;
    const weapon = gear.base, kit = page.data.weapons[weapon].style === 'melee' ? 'murmillo' : 'sagittarius';
    const spec = fighter(page, kit, { weapon, weaponLook: type, spare: weapon, spareLook: n % 2 ? type : undefined, shield: null });
    for (const [anim, shape, t] of [['idle', null, 0], ['windup', page.data.weapons[weapon].shape, 1], ['active', page.data.weapons[weapon].shape, 0],
      ['recover', page.data.weapons[weapon].shape, .2], ['dead', null, 1], ['stun', null, .3]] as const) {
      frame(page, spec, FACINGS[n++ % 8]!, anim, shape, t);
    }
  }
  for (const weapon of Object.keys(page.data.weapons)) {
    const w = page.data.weapons[weapon];
    for (const tier of [1, 4]) for (const facing of [0, 2, 3, 6]) {
      const kit = n % 2 ? 'murmillo' : 'sagittarius';
      const spec = fighter(page, kit, { weapon, weaponTier: tier, spare: n % 3 ? weapon : ['longbow', 'heavycrossbow', 'rapier', 'gladius', 'bow', 'sling'][n % 6]!, spareTier: tier, shield: null });
      for (const [anim, t] of [['windup', .5], ['windup', 1], ['active', 0], ['active', 1], ['recover', .1], ['recover', .5], ['recover', 1]] as const) {
        frame(page, spec, FACINGS[facing]!, anim, w.shape, t);
      }
      if (w.style === 'melee') for (const t of [.25, 1]) frame(page, spec, FACINGS[facing]!, 'release', w.shape, t);
      frame(page, spec, FACINGS[(facing + 1) % 8]!, 'stun', null, .5);
      frame(page, spec, FACINGS[(facing + 5) % 8]!, 'dead', null, 1);
      n++;
    }
  }
  for (const spare of Object.keys(page.data.weapons)) {
    for (const kit of ['murmillo', 'sagittarius', 'duelist']) {
      frame(page, fighter(page, kit, { spare }), FACINGS[n++ % 8]!, 'idle', null, 0);
      frame(page, fighter(page, kit, { spare }), FACINGS[n % 8]!, 'stun', null, .25);
    }
  }
};

/** The hunt's quarry and the Tollkeeper in their own heads and colors. */
const quarry: Scenario = page => {
  for (const { portrait, fight } of contactSheetData().enemies) {
    for (const [i, facing] of FACINGS.entries()) {
      frame(page, portrait, facing, ['idle', 'run', 'windup', 'dead'][i % 4]!, i % 4 === 1 ? i : 'arc', i % 3 / 2);
      frame(page, fight, facing, ['dead', 'idle', 'recover', 'active'][i % 4]!, 'arc', i % 2);
    }
  }
  for (const enemyLook of ['tollkeeper', 'lurker', 'husk', 'banshee', 'gaoler']) {
    for (const facing of FACINGS) for (const [anim, t] of [['idle', 0], ['dead', 1]] as const) {
      frame(page, fighter(page, 'raider', { enemyLook, team: 1 }), facing, anim, null, t);
    }
  }
};

/** Seeded mixtures of everything above, for combinations no list names. */
const mixed: Scenario = page => {
  const r = seeded(250);
  const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)]!;
  const weapons = Object.keys(page.data.weapons), kits = Object.keys(page.data.kits);
  const armor = Object.keys(page.data.armors), shields = [...Object.keys(page.data.shields), null];
  for (let i = 0; i < 900; i++) {
    const spec = fighter(page, pick(r() < .6 ? ['murmillo', 'sagittarius'] : kits), {
      team: pick([0, 1]), weapon: pick(weapons), spare: pick(weapons), shield: pick(shields), armor: pick(armor), cracks: pick([0, 1, 2, 3]),
      frozen: r() < .08, rig: pick(['original', 'new']), weaponTier: pick([1, 4]), spareTier: pick([1, 4])
    });
    const anim = pick(['idle', 'run', 'dash', 'windup', 'active', 'recover', 'hurt', 'brace', 'stun', 'dead']);
    const shape = anim === 'run' ? Math.floor(r() * 16) : anim === 'hurt' ? Math.floor(r() * 17) : anim === 'idle' ? null : pick(SHAPES);
    frame(page, spec, r() * TURN * 2 - TURN, anim, shape, anim === 'idle' ? r() * 3 - 1 : r() * 1.2);
  }
};

/** Every creature, plain, elite and frozen, in every animation and its spells. */
const creatures: Scenario = page => {
  let n = 0;
  for (const monster of Object.keys(page.sprites.monsters)) {
    for (const [anim, shape, t] of [['idle', null, .25], ['run', 3, .4], ['windup', 'howl', .6], ['windup', 'fire', .9], ['windup', 'slag', .7], ['windup', 'stoke', .5],
      ['windup', 'chain', .5], ['windup', 'light', .5], ['windup', 'judge', .5], ['windup', 'gaze', .5], ['windup', 'arc', .5], ['active', null, .5], ['active', 'howl', .5], ['active', 'fire', .5],
      ['active', 'judge', .3], ['recover', null, .5], ['recover', 'howl', .5], ['recover', 'fire', .5], ['recover', 'gaze', .5], ['hurt', null, .2], ['brace', null, 0],
      ['stun', null, .3], ['dash', null, .5], ['dead', null, .5], ['dead', null, 1]] as const) {
      frame(page, { monster, elite: n % 3 === 0, frozen: n % 7 === 0 }, FACINGS[n++ % 8]!, anim, shape, t);
    }
    for (const facing of FACINGS) {
      frame(page, { monster, elite: false, frozen: false }, facing, 'idle', null, 0);
      frame(page, { monster, elite: true, frozen: false }, facing, 'dead', null, 1);
    }
  }
};

/** Looks worn by a weapon that is not their own, and facings that are not a number. */
const odd: Scenario = page => {
  const all = Object.keys(page.data.weapons);
  const looks = [...Object.entries(weapons).filter(([, gear]) => gear.base).map(([type]) => type), ...all];
  let n = 0;
  for (const look of looks) {
    for (const weapon of ['gladius', 'flail', 'bow', 'longbow', 'sling', 'crossbow', 'staff']) {
      const spec = fighter(page, 'sagittarius', { weapon, weaponLook: look, spare: weapon, spareLook: look, shield: null });
      const [anim, t] = ([['idle', 0], ['windup', .8], ['active', 0], ['stun', .5]] as const)[n % 4]!;
      frame(page, spec, FACINGS[n++ % 8]!, anim, anim === 'idle' || anim === 'stun' ? null : page.data.weapons[weapon].shape, t);
    }
  }
  // Nothing has a length or a side, so every guard against dividing by nothing is taken.
  for (const weapon of all) {
    for (const [anim, shape] of [['idle', null], ['windup', page.data.weapons[weapon].shape], ['stun', null]] as const) {
      frame(page, fighter(page, 'duelist', { weapon, shield: null, spare: weapon }), NaN, anim, shape, .5);
    }
  }
};

/** Rig joints, cut paths and weapon lengths: what the renderer and tools read besides pictures. */
const geometry: Scenario = page => {
  const { sprites } = page;
  page.trace.add(JSON.stringify([sprites.weaponLength, sprites.frames, sprites.looks, sprites.DIRECTIONS, sprites.strideLength, Object.keys(sprites)]));
  let n = 0;
  for (const weapon of Object.keys(page.data.weapons)) {
    for (const [kit, rig] of [['murmillo', 'new'], ['sagittarius'], ['duelist']]) {
      const spec = fighter(page, kit!, { weapon, rig });
      for (const anim of ['idle', 'run', 'dash', 'windup', 'active', 'recover', 'hurt', 'brace', 'stun', 'dead']) {
        const { j } = sprites.rig(spec, FACINGS[n % 8], anim, anim === 'run' ? n % 16 : 'arc', n++ % 5 / 4);
        page.trace.add(JSON.stringify(j));
      }
      for (const shape of ['arc', 'hook', 'thrust']) {
        for (const facing of [.3, 2.5]) {
          const path = sprites.cutPath(spec, facing, shape);
          page.trace.add(JSON.stringify(path));
          if (path) page.trace.add(String(sprites.cutPath(spec, facing, shape) === path));
        }
      }
    }
  }
  page.trace.add(String(sprites.cutPath({ monster: 'ash-hound' }, 0, 'arc')));
};

export const SCENARIOS: { name: string; run: Scenario }[] = Object.entries({
  sheet, blows, moves, armors, shades, helmets, arsenal, quarry, mixed, creatures, odd, geometry
}).map(([name, run]) => ({ name, run }));

export function digest(scenario: { run: Scenario }) {
  const page = spritePage();
  scenario.run(page);
  return { digest: page.trace.digest(), ops: page.trace.ops };
}
