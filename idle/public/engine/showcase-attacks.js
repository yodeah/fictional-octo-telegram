// Every attack of the showcase's fighters, and who uses which when. The game itself only starts "an attack"; on this page
// one from the fighter's own list takes its place the moment it begins, picked by the distance, by what the other man is
// doing and by what came before, so that nobody ever does the same thing over and over. The clip sets the time.
(function () {
  const { HadesSimCore: Core, HadesSimActions: Actions, HadesShowcaseShield: Shield, HadesShowcaseWard: Ward, HadesShowcaseSteps: Steps, HadesShowcaseOpenings: Openings, HadesShowcaseSpells: Spells, HadesShowcaseGuile: Guile, HadesShowcaseDemon: Demon, HadesData: { weapons: table } } = window;
  const { seeded, clamp, unit, angleDiff, dist, shieldUp } = Core;

  // room     how far ahead the man stands that the picture is drawn for (the index may name another; null for a shot)
  // from, to how near and how far the man may be as it begins; without them, as far as the page can carry it
  // damage, stance   what it takes off his life and his balance
  // hurt     what he is seen doing: fold, turn, rock, drag (hauled forward) or knee (driven down); then: of a second blow
  // falls    how he goes down if he dies of it: back or knees
  // kind     cut, point or blunt: the mark it leaves. guard: how it is met, deflect, high or, by a blade, right (it comes from there); anything else with the shield
  // likes    how much likelier it is if he is guarding, reeling, winding (up), far, near, open (just warded or dodged), about to strike from above, two of them stand close (pair) or anywhere round him (crowd)
  // after    what it follows well
  // needs    what he must see to do it at all; spares: how much less breath it takes than another; gives: how far his feet take him back in it
  // leap     how far he throws himself forward in the windup; back: how far he gives ground in it instead; pull: hauls the man in; lift: how high it throws him;
  // opens    seconds his shield hangs low; bursts: the same, if the shield has stopped it; feints: the moment at which a shield goes up to meet it, though it comes in below; hits: 2 sweeps two men; stops: knocks a windup out of his hands
  // meets    the moment in its clip when the blade touches a raised shield; without it, as it would land. drags: how long before it lands it takes hold of the shield
  // lands    how high above the sand it hits, so that flash and blood begin there; without it, at the belt
  // off      how much farther away a shield stops him than the man behind it would, so that it meets the middle of the blade
  // with     what he strikes with, if not with his weapon (showcase-shield.js has the weights); rides: kilograms of himself that he throws in behind it
  // magic    what kind it is (showcase-spells.js); freezes: how long it locks him in ice; drains: share of damage returned as health; speed: of this shot alone
  // around   goes out from him on every side, so far; only: he begins it by himself and never picks it (showcase-demon.js)
  // casts    takes him so long that he begins it only while nobody is near; any hit breaks it off. rest, first: seconds until he can do it again, and from the beginning of a bout
  const lists = {
    skeleton: {
      slash: { room: 2.6, damage: 8, stance: 12, hurt: 'turn', falls: 'knees' },
      stab: { room: 2.75, damage: 10, stance: 10, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect' },
      rising: { room: 2.4, damage: 8, stance: 15, hurt: 'turn', falls: 'back', guard: 'right' },
      chop: { room: 2.5, damage: 12, stance: 20, hurt: 'rock', falls: 'knees', guard: 'high' },
      kick: { room: 2.1, damage: 4, stance: 12, unblockable: true, opens: .4, hurt: 'fold', falls: 'back', kind: 'blunt', likes: { near: 2 } }
    },
    gladius: {
      slash: { room: 2.6, damage: 13, stance: 28, hurt: 'turn', falls: 'knees', likes: { far: 1.3 }, after: ['shove', 'rim'] },
      slam: { room: 2.5, with: 'scutum', damage: 12, stance: 42, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { winding: 2 } },
      stab: { room: 2.75, damage: 14, stance: 20, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { guarding: 1.8 }, after: ['slam'] },
      rising: { room: 2.4, damage: 14, stance: 30, hurt: 'turn', falls: 'back', guard: 'right', likes: { winding: 1.5 }, after: ['slash', 'stab'] },
      chop: { room: 2.5, damage: 20, stance: 44, hurt: 'rock', falls: 'knees', guard: 'high', likes: { reeling: 3 }, after: ['rising', 'kick'] },
      rim: { room: 2.3, leap: .4, with: 'scutum', damage: 10, stance: 40, hurt: 'turn', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2, winding: 2 } },
      shove: { room: 1.75, leap: .5, with: 'scutum', damage: 7, stance: 34, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2 } },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    },
    maul: {
      slam: { room: 2.85, reach: 2.6, radius: 1.2, damage: 41, stance: 52, heavy: true, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'high', likes: { reeling: 2, far: 1.5 } },
      side: { room: 2.8, damage: 38, stance: 46, heavy: true, hits: 2, hurt: 'turn', falls: 'back', kind: 'blunt', likes: { pair: 5 }, after: ['jab', 'shove'] },
      up: { room: 2.5, damage: 35, stance: 44, heavy: true, lift: .85, hurt: 'rock', falls: 'back', kind: 'blunt', likes: { reeling: 2 }, after: ['slam', 'side'] },
      jab: { room: 2.1, leap: .5, damage: 16, stance: 28, hurt: 'fold', falls: 'knees', kind: 'blunt', guard: 'deflect', stops: true, likes: { near: 2, winding: 3 } },
      shove: { room: 1.55, leap: .5, damage: 8, stance: 28, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2, winding: 2 } },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5 } }
    },
    flail: {
      strike: { room: 2.8, damage: 23, stance: 34, hurt: 'rock', falls: 'back', kind: 'blunt', likes: { far: 1.3 } },
      wrap: { room: 2.36, damage: 10, stance: 30, unblockable: true, pull: true, hinder: 1.4, hurt: 'drag', falls: 'knees', kind: 'blunt', likes: { guarding: 1.5 } },
      smash: { room: 2.6, damage: 28, stance: 46, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'high', likes: { guarding: 2, reeling: 2 }, after: ['wrap', 'bash'] },
      whirl: { room: 2.7, damage: 13, stance: 24, hits: 2, hurt: 'turn', falls: 'back', kind: 'blunt', then: { damage: 15 }, likes: { pair: 5 }, after: ['strike'] },
      bash: { room: 1.7, leap: .6, with: 'round', damage: 10, stance: 42, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, winding: 2 } },
      punch: { room: 1.45, leap: .4, with: 'flail', damage: 9, stance: 30, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2 } },
      kick: { room: 1.6, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    },
    arbalest: {
      shoot: { room: null, best: 7, from: 3.6, to: 9.8, damage: 35, stance: 38, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { far: 2 } },
      snap: { room: null, best: 4, from: 2.4, to: 9.8, damage: 24, stance: 26, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { winding: 1.5 } },
      dagger: { room: 2.75, from: 1.1, leap: .4, back: 1.3, damage: 21, stance: 18, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', often: 2, likes: { near: 1.5 } },
      backslash: { room: 2.4, from: 1.1, leap: .4, back: 1, damage: 18, stance: 22, hurt: 'turn', falls: 'knees', guard: 'right', often: 1.5, likes: { near: 1.3 }, after: ['dagger'] },
      butt: { room: 1.5, leap: .3, with: 'arbalest', damage: 19, stance: 40, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { winding: 2 } },
      shove: { room: 1.8, leap: .3, with: 'arbalest', damage: 6, stance: 34, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, after: ['backslash'] },
      kick: { room: 2.15, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { guarding: 1.5 } }
    },
    // The archer: as far away as he can. He never `draws` with somebody at his throat: then it is dagger, bow, hand and foot.
    bow: {
      // `high` is where the arrow leaves the bow.
      shoot: { room: null, best: 7, from: 3.4, to: 9.8, high: 2.27, draws: true, damage: 32, stance: 32, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', often: 1.4, likes: { far: 2 } },
      snap: { room: null, best: 4, from: 2.4, to: 9.8, high: 1.68, draws: true, damage: 20, stance: 22, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { winding: 1.5 } },
      dagger: { room: 2.2, from: 1.1, leap: .5, damage: 22, stance: 18, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'high', often: 1.6, likes: { near: 1.5 }, after: ['whip', 'kick'] },
      shove: { room: 1.85, leap: .5, damage: 6, stance: 34, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, often: 1.3, likes: { near: 2, winding: 2 } },
      whip: { room: 2.1, from: 1.1, leap: .4, with: 'bow', damage: 13, stance: 26, hurt: 'turn', falls: 'back', kind: 'blunt', guard: 'right', often: 1.3, likes: { winding: 1.5 }, after: ['dagger', 'shove'] },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    },
    // Bare hands: he has to get inside everybody else's reach, and once he is there one punch brings the next.
    fists: {
      jab: { room: 2.15, lands: 2.34, damage: 5, stance: 12, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, often: 1.3, likes: { far: 1.5, winding: 2.5 } },
      cross: { room: 2.1, lands: 2.3, damage: 12, stance: 24, hurt: 'rock', falls: 'back', kind: 'blunt', often: 1.2, likes: { reeling: 1.5 }, after: ['jab', 'body'] },
      hook: { room: 1.85, leap: .4, lands: 2.38, damage: 13, stance: 28, hurt: 'turn', falls: 'knees', kind: 'blunt', guard: 'right', likes: { near: 1.5 }, after: ['cross', 'body'] },
      body: { room: 1.9, leap: .3, lands: 1.58, damage: 11, stance: 22, hurt: 'fold', falls: 'knees', kind: 'blunt', likes: { guarding: 2, near: 1.3 }, after: ['jab', 'hook'] },
      upper: { room: 1.88, leap: .4, lands: 2.18, damage: 17, stance: 38, lift: .2, hurt: 'rock', falls: 'back', kind: 'blunt', likes: { near: 1.5, reeling: 1.5 }, after: ['body', 'hook'] },
      overhand: { room: 2.02, leap: .6, lands: 2.4, damage: 24, stance: 46, heavy: true, hurt: 'knee', falls: 'knees', kind: 'blunt', guard: 'high', often: .8, likes: { reeling: 3 }, after: ['kick', 'cross'] },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { guarding: 1.5 } }
    },
    axe: {
      cleave: { room: 2.6, damage: 31, stance: 50, heavy: true, hurt: 'rock', falls: 'back', guard: 'high', likes: { reeling: 3, far: 1.3 }, after: ['hook'] },
      backhand: { room: 2.3, damage: 16, stance: 28, hurt: 'turn', falls: 'knees', guard: 'right', likes: { winding: 1.5 }, after: ['cleave', 'bash'] },
      hook: { room: 2.6, drags: .12, damage: 8, stance: 24, unblockable: true, pull: true, opens: 1.1, hurt: 'drag', falls: 'knees', likes: { guarding: 2 } },
      bash: { room: 2.2, leap: .5, with: 'round', damage: 10, stance: 42, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, winding: 2 } },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    },
    blades: {
      lunge: { room: 2.9, leap: .4, meets: .268, damage: 13, stance: 22, hurt: 'fold', then: { damage: 9, hurt: 'turn' }, falls: 'knees', kind: 'point', guard: 'deflect', likes: { far: 2 } },
      cross: { room: 2.2, leap: .6, meets: .254, off: .35, damage: 10, stance: 18, hurt: 'turn', then: { damage: 11 }, falls: 'knees', likes: { reeling: 2.5 }, after: ['hook', 'sweep'] },
      hook: { room: 2.1, leap: .4, drags: .187, damage: 16, stance: 26, unblockable: true, opens: 1.1, stops: true, hurt: 'turn', falls: 'knees', likes: { guarding: 2, near: 1.5 } },
      leap: { room: 2.4, leap: 2, meets: .443, with: ['sword', 'dagger'], rides: 2.4, from: 2.7, damage: 23, stance: 44, hurt: 'rock', falls: 'back', guard: 'high', likes: { far: 2.5 } },
      sweep: { room: 1.9, leap: .5, damage: 9, stance: 34, unblockable: true, stops: true, low: true, hurt: 'knee', falls: 'back', kind: 'blunt', likes: { near: 2, winding: 2 } }
    },
    // Both hands for all but charge, lunge and kick.
    knight: {
      cleave: { room: 2.8, damage: 36, stance: 50, heavy: true, hurt: 'rock', falls: 'knees', guard: 'high', likes: { reeling: 3, far: 1.3 }, after: ['charge', 'pommel'] },
      sweep: { room: 2.8, off: .2, damage: 30, stance: 36, hits: 2, hurt: 'turn', falls: 'back', likes: { pair: 5 }, after: ['thrust'] },
      double: { room: 2.75, damage: 15, stance: 22, hurt: 'turn', then: { damage: 23, stance: 34, hurt: 'rock' }, falls: 'back', likes: { reeling: 1.5 }, after: ['kick'] },
      thrust: { room: 3.05, meets: .31, off: .4, damage: 24, stance: 24, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { far: 1.5, winding: 1.3 } },
      answer: { room: 2.55, back: .6, meets: .19, off: .4, needs: 'open', spares: 12, damage: 18, stance: 26, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { open: 9 } },
      thwart: { room: 2.7, damage: 27, stance: 34, hurt: 'turn', falls: 'back', likes: { above: 6 }, after: ['sweep', 'withdraw'] },
      lunge: { room: 3.3, from: 2.85, meets: .38, off: .8, damage: 30, stance: 28, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { far: 2.5 } },
      withdraw: { room: 2.6, from: 1.1, to: 2.75, gives: .78, damage: 19, stance: 24, hurt: 'rock', falls: 'knees', guard: 'high', often: 1.3, likes: { near: 2, winding: 1.5 } },
      halfsword: { room: 2, to: 2.7, meets: .265, off: .5, leap: .5, damage: 24, stance: 32, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { near: 2, guarding: 2 }, after: ['pommel', 'charge'] },
      rise: { room: 2.6, off: .5, damage: 29, stance: 40, hurt: 'rock', falls: 'back', likes: { reeling: 1.5 }, after: ['withdraw', 'kick'] },
      whirl: { room: 2.7, damage: 40, stance: 52, heavy: true, hits: 2, hurt: 'turn', falls: 'back', often: .6, likes: { pair: 4, reeling: 3 }, after: ['thwart', 'pommel'] },
      pommel: { room: 1.75, to: 2.5, leap: .5, damage: 12, stance: 38, hurt: 'rock', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2, winding: 2 } },
      charge: { room: 1.5, to: 3.1, leap: 1.6, rides: 4, bursts: 1, damage: 13, stance: 44, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { winding: 1.5 } },
      feint: { room: 2.6, off: .3, needs: 'tall', feints: .46, low: true, damage: 17, stance: 24, hurt: 'knee', falls: 'knees', after: ['cleave'] },
      kick: { room: 2.1, leap: .5, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 2 } }
    },
    // Ice and storm whenever he can, and fire from afar; the staff in both hands a pole's length away, and the dagger for whoever is closer.
    wizard: {
      fire: { room: null, magic: 'flame', best: 5.5, from: 3, to: 10, damage: 34, stance: 36, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'deflect', often: 1.5, likes: { far: 2, reeling: 1.5 } },
      frost: { room: null, magic: 'frost', freezes: 1.5, speed: 19, rest: 8, first: 3, best: 5, from: 2.4, to: 10, damage: 14, stance: 4, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'deflect', often: 8 },
      storm: { room: null, magic: 'storm', casts: true, rest: 13, best: 7, from: 2.4, to: 14, damage: 110, stance: 70, unblockable: true, lift: .5, hurt: 'rock', falls: 'back', kind: 'blunt', often: 40 },
      siphon: { room: null, magic: 'siphon', drains: .5, speed: 14, rest: 8, first: 2, best: 5, from: 2.8, to: 10, damage: 28, stance: 16, hurt: 'fold', falls: 'knees', kind: 'blunt', guard: 'deflect', often: 5 },
      sunburst: { room: 0, magic: 'sunburst', around: 3.6, rest: 10, first: 4, best: 2.8, from: 2.6, to: 3.2, damage: 36, stance: 42, unblockable: true, heavy: true, lift: .22, hurt: 'rock', falls: 'back', kind: 'blunt', often: 2, likes: { crowd: 5 } },
      smash: { room: 3.2, from: 2.7, back: .9, off: .3, damage: 33, stance: 48, heavy: true, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'high', likes: { reeling: 3 }, after: ['jab'] },
      sweep: { room: 3.05, from: 2.6, back: .9, off: .3, damage: 25, stance: 36, hits: 2, hurt: 'turn', falls: 'back', kind: 'blunt', likes: { pair: 5 }, after: ['jab', 'smash'] },
      jab: { room: 3.15, from: 2.6, back: 1.2, off: .3, damage: 17, stance: 30, hurt: 'fold', falls: 'back', kind: 'blunt', guard: 'deflect', stops: true, likes: { winding: 2, near: 1.5 } },
      dagger: { room: 2.75, from: 1.1, to: 3, leap: .4, back: 1.3, damage: 36, stance: 26, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', often: 25 },
      kick: { room: 2.1, damage: 6, stance: 30, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    },
    // Made to stand alone against several: he sweeps where two are close, burns off whoever surrounds him, and comes at one of them from behind.
    demon: {
      cleave: { room: 3.05, leap: .3, damage: 37, stance: 52, heavy: true, hurt: 'rock', falls: 'knees', guard: 'high', likes: { reeling: 3, far: 1.3 }, after: ['kick'] },
      reap: { room: 2.9, damage: 27, stance: 40, hits: 3, hurt: 'turn', falls: 'back', likes: { pair: 5, crowd: 2 }, after: ['pierce'] },
      pierce: { room: 3.35, leap: .5, damage: 28, stance: 28, hurt: 'fold', falls: 'knees', kind: 'point', guard: 'deflect', likes: { winding: 2, open: 2 } },
      nova: { room: 0, around: 3.8, best: 2, from: 0, to: 3.2, magic: 'flame', rest: 9, first: 4, damage: 40, stance: 52, heavy: true, unblockable: true, low: true, lift: .35, hurt: 'rock', falls: 'back', kind: 'blunt', often: .8, likes: { crowd: 12 } },
      fire: { room: null, only: true, magic: 'flame', speed: 17, best: 6, from: 3.6, to: 10, damage: 30, stance: 30, hurt: 'rock', falls: 'back', kind: 'blunt', guard: 'deflect' },
      rime: { room: 0, around: 3.9, only: true, magic: 'frost', freezes: 2.6, aside: true, damage: 14, stance: 10, unblockable: true, low: true, hurt: 'rock', falls: 'back', kind: 'blunt' },
      gather: { room: 0, around: 5.8, only: true, magic: 'dark', pull: true, damage: 12, stance: 20, unblockable: true, low: true, hurt: 'drag', falls: 'back', kind: 'blunt' },
      pillars: { room: 0, around: 24, only: true, magic: 'flame', damage: 30, stance: 45, heavy: true, unblockable: true, low: true, lift: .5, hurt: 'rock', falls: 'back', kind: 'blunt' },
      ambush: { room: 2.95, only: true, leap: .9, damage: 88, stance: 90, heavy: true, hurt: 'knee', falls: 'knees', guard: 'high' },
      kick: { room: 2.1, damage: 9, stance: 34, unblockable: true, opens: 1, hurt: 'fold', falls: 'back', kind: 'blunt', stops: true, likes: { near: 1.5, guarding: 1.5 } }
    }
  };
  // Varro's sword without his shield (`armed` in showcase-lineup.js): the same blows, but none that is dealt with the shield.
  lists.lone = Object.fromEntries(Object.entries(lists.gladius).filter(([, blow]) => blow.with !== 'scutum'));
  // How far each may be from his man to begin anything, for the game's own choice of the moment. `alt` is the farthest.
  const reaches = {
    skeleton: { weapon: 'bonesword', like: 'gladius', reach: 2.95, alt: { reach: 2.8 } },
    // Under a name of its own, as the game would parry with a gladius now and then, without a blade to be seen.
    lone: { weapon: 'lonesword', like: 'gladius', reach: 2.95, alt: { reach: 2.8 } },
    gladius: { weapon: 'gladius', reach: 2.95, alt: { reach: 2.8 } }, maul: { weapon: 'maul', reach: 2.6, radius: 1.2, alt: { reach: 1.9 } },
    flail: { weapon: 'flail', reach: 3.2, alt: { reach: 2.75 } }, arbalest: { weapon: 'heavycrossbow', reach: 9.8, alt: {} }, bow: { weapon: 'longbow', reach: 9.8, alt: {} },
    // Under a name of its own, as the Tomb Brute of the catacombs has the fists.
    fists: { weapon: 'barehands', like: 'gladius', reach: 2.5, alt: { reach: 2.5 } },
    axe: { weapon: 'axe', reach: 3, alt: { reach: 2.7 } }, blades: { weapon: 'sword', reach: 3.1, alt: { reach: 4.5, lunge: 0 } },
    // A greatsword under a name of this page's own: the game would parry with that one now and then, without a blade to be seen (`PARRY` in sim-damage.js).
    knight: { weapon: 'longsword', like: 'greatsword', reach: 3.2, alt: { reach: 2.9 } },
    // The game has him keep away as it does a crossbow man. `speed` is that of his fire.
    wizard: { weapon: 'wizardstaff', like: 'heavycrossbow', reach: 9, speed: 16, alt: {} },
    // Under a name of its own for the same reason. His fire does not make a crossbow man of him: he goes for his man like any other with a sword.
    demon: { weapon: 'demonsword', like: 'greatsword', reach: 3.3, alt: { reach: 3 } }
  };
  const who = Object.fromEntries(Object.entries(reaches).map(([fighter, { weapon }]) => [weapon, fighter]));
  const fighterOf = f => who[f.weapon];
  /** What kind of magic a shot is, as `arm` names them, or nothing. */
  const magicOf = (f, weapon) => lists[fighterOf(f)][weapon.split(':')[1]]?.magic;

  const STEP = 1 / 60, ARM = 2.4, CARRY = .9, SLACK = .45, ACTIVE = .1, SPREADS = .30, STRANGE = .9, KINDS = 4, DARING = .4, SETTLED = .12, PATIENCE = 1.3, FLIES = 21, CHANCE = .75, NEAR = 3.2, SMARTS = 1.2, LOOSING = .12, STANDS = .75, HUNT = 6, COMBO = .5, WOOD = .65, CROWD = 3.4;
  // The kick is everyone's; a fighter is known by the others.
  const shared = 'kick';
  const shoots = f => table[f.weapon].style === 'ranged';
  const farthest = ({ room, leap = 0, to = room + CARRY + leap }) => to;
  const nearest = ({ room, from = room - CARRY }) => from;

  /** Puts the reaches and what each attack does into the game's table of weapons, which on this page is this page's own. */
  function arm(weapons) {
    for (const [fighter, { weapon, like = weapon, alt, ...own }] of Object.entries(reaches)) {
      weapons[weapon] ??= { ...weapons[like] };
      Object.assign(weapons[weapon], own, { range: undefined, alt: { ...weapons[weapon].alt, ...alt, range: undefined } });
      for (const [name, blow] of Object.entries(lists[fighter])) {
        for (const [key, one] of [['', blow], ['+', { ...blow, ...blow.then }]]) {
          const deals = { damage: one.damage, stance: one.stance, heavy: !!one.heavy, breaks: false, unblockable: one.unblockable, hinder: one.hinder, interrupt: one.stops, guardBreak: one.opens, block: .25, ...one.speed && { speed: one.speed } };
          // A shot is dealt by the weapon itself, everything else as the weapon's second attack. No dice for those: a shield that is
          // there stops them (`meet`), and `late` goes past one that is not, as does a second half, of which the first has already hit.
          if (blow.room === null) weapons[`${fighter}:${name}${key}`] = { ...weapons[weapon], ...weapons[weapon].style !== 'ranged' && { style: 'ranged', reach: blow.to }, ...deals, push: 0 };
          else for (const [late, block] of key ? [['', -1]] : [['', 1], ['late', -1]]) weapons[`${fighter}:${name}${key}${late}`] = { ...weapons[weapon], alt: { name, push: 0, ...deals, block } };
        }
      }
    }
  }

  /** Directs who does what in one bout. `cast` are the loaded fighters in the duel's order; `seed` is for dice of its own. */
  function wits(duel, cast, seed) {
    const dice = seeded(seed ^ 0x5bd1e995), past = duel.fighters.map(() => []), ducked = duel.fighters.map(() => 0), daring = duel.fighters.map(() => 0), chance = duel.fighters.map(() => 0), firm = [], met = [], beaten = duel.fighters.map(() => -9);
    let armed = false;
    const roomOf = (f, name) => cast[f.index].blows[name].room ?? lists[fighterOf(f)][name].room;
    const variety = f => new Set(past[f.index].filter(name => name !== shared)).size;
    const foesOf = f => duel.fighters.filter(o => o.team !== f.team && !o.dead);
    // The demon goes out of sight, and then nobody has to do with him.
    const demon = Demon.powers(duel, { dice, fighterOf, foesOf, shoots });
    const own = { dice, fighterOf, foesOf, met, reaches, shoots, lineOf: f => lineOf(f, f.action.blow), beats: demon.beats, free: (f, by, breath) => Ward.ready(duel, f, by, breath) };
    const fence = Ward.fence(duel, own), feet = Steps.feet(duel, own), bandOf = (f, o) => Steps.band(fighterOf(f), fighterOf(o), reaches), openings = Openings.watch(duel, foesOf), magic = Spells.spells(duel, { ...own, foesOf: demon.seenBy }), guile = Guile.guile(duel);

    // Whoever stands in ice is not in the way, and it would be a pity to break it.
    const iced = o => o.frozenUntil > duel.time;
    // What he sees of the man before him.
    function sight(f, rival, away) {
      const { action } = rival, facing = Math.abs(angleDiff(rival.facing, Math.atan2(f.y - rival.y, f.x - rival.x))) < 1.25;
      const reeling = rival.stunnedUntil > duel.time;
      return {
        guarding: shieldUp(rival) && facing && !action && !reeling && rival.guardDownUntil <= duel.time,
        walled: guile.walled(rival), tall: guile.tall(rival), reeling: reeling || !!action && action.t > action.windup + action.active,
        open: duel.time < chance[f.index], above: !!action?.blow && action.t < action.windup && lineOf(rival, action.blow).guard === 'high',
        winding: !!action && action.t < action.windup, far: away > 2.9, near: away < 2, crowd: foesOf(f).filter(o => dist(f, o) < CROWD && !iced(o)).length > 1,
        pair: foesOf(f).some(o => o !== rival && !iced(o) && dist(f, o) < 3.4 && Math.abs(angleDiff(Math.atan2(o.y - f.y, o.x - f.x), Math.atan2(rival.y - f.y, rival.x - f.x))) < 1.1)
      };
    }

    // Somebody has him by the throat: whoever stands next to him, strikes at him from near, or has just hit him from there.
    const pressed = f => foesOf(f).some(o => {
      const away = dist(f, o), a = o.action, strikes = a?.blow && a.room !== null && a.rival === f.index && a.t <= a.windup + a.active;
      return away < ARM || away < NEAR && (strikes || duel.time < beaten[f.index] + SMARTS);
    });
    /** He hears of every hit: one from near is not forgotten at once. */
    function hear({ type, who, by, style }) {
      if (type === 'hit' && by !== undefined && style !== 'ranged' && style !== 'magic' && dist(duel.fighters[who], duel.fighters[by]) < NEAR) beaten[who] = duel.time;
    }
    // He gives up drawing when somebody gets to him, unless the arrow is as good as gone and nobody has hit him.
    function relents(f, a) {
      if (!lists[fighterOf(f)][a.blow].draws || a.t >= a.windup || !pressed(f)) return false;
      if (a.windup - a.t < LOOSING && beaten[f.index] < duel.time - a.t) return false;
      past[f.index].pop();
      f.action = null;
      f.readyAt = duel.time + STEP;
      return true;
    }

    function choose(f, rival) {
      const own = lists[fighterOf(f)], clips = cast[f.index], before = past[f.index], away = dist(f, rival), last = before.at(-1);
      const seen = sight(f, rival, away);
      const able = name => {
        const { needs, gives, only, around } = own[name];
        // Keep the dagger available at arm's length even when the wave is ready.
        if (only || around && away < nearest(own[name])) return false;
        return (!needs || seen[needs]) && (!gives || feet.back(f, rival, gives)) && magic.may(f, rival, name, own[name]);
      };
      const have = Object.keys(own).filter(name => clips.loaded(name) && able(name)), off = name => Math.max(nearest(own[name]) - away, away - farthest(own[name]), 0);
      // Nobody aims at a man within arm's reach, nor draws a bow with anybody at his throat.
      const close = have.filter(name => own[name].room !== null), open = close.length && (away < ARM || have.some(name => own[name].draws) && pressed(f)) ? close : have;
      const fresh = open.filter(name => name !== last || name !== before.at(-2));
      // A man in ice has time for him to call the storm, and whoever would shoot him out of it otherwise has to be in ice.
      const long = fresh.find(name => own[name].casts && off(name) <= 0);
      if (long && rival.frozenUntil > duel.time && (shoots(rival) || dice() < COMBO)) return long;
      // A staggered man: the hardest blow that still gets there in time.
      const left = openings.left(f, rival), sure = fresh.filter(name => off(name) <= 0 && clips.blows[name].contact + (own[name].room === null ? away / (own[name].speed ?? reaches[fighterOf(f)].speed ?? FLIES) : 0) <= left - Openings.SPARE);
      if (sure.length) return pick(sure, name => own[name].damage ** 2 / (1 + before.slice(-6).filter(other => other === name).length));
      // Had enough of that shield, he tries one of his tricks, if he can reach him with it.
      const tricks = guile.fed(f, rival) ? fresh.filter(name => Guile.trick(own[name]) && off(name) <= STRANGE / 2) : [];
      const fits = tricks.length ? tricks : [0, STRANGE].map(slack => fresh.filter(name => off(name) <= slack)).find(names => names.length);
      // Whoever has only one thing to throw throws it again. Else nothing reaches, as when somebody has just vanished: the one that misses by least, but not that one for ever either.
      if (!fits) return open.find(name => own[name].room === null && off(name) <= 0) ?? (fresh.length ? fresh : open).reduce((a, b) => off(b) < off(a) ? b : a);
      const kinds = variety(f);
      const weights = fits.map(name => {
        const { room, best = room, often = 1, likes = {}, after = [] } = own[name], used = before.filter(other => other === name).length;
        let weight = often / (1 + used * .7) / (1 + Math.abs(away - best) * .35);
        for (const [when, more] of Object.entries(likes)) if (seen[when]) weight *= more ** (f.tactics ?? 1);
        if (after.includes(last)) weight *= 2.5 ** (f.tactics ?? 1);
        if (name === last) weight *= .12;
        weight *= guile.worth(f, rival, own[name]) ** (f.tactics ?? 1);
        if (name === shared && !seen.walled) weight *= .5;
        else if (name !== shared && !used && kinds < KINDS) weight *= 1 + before.length;
        return weight;
      });
      return pick(fits, (_, i) => weights[i]);
    }

    // One of them by chance, each as likely as it weighs.
    function pick(names, weigh) {
      const weights = names.map(weigh);
      let left = dice() * weights.reduce((sum, weight) => sum + weight, 0);
      return names[Math.max(0, weights.findIndex(weight => (left -= weight) < 0))];
    }

    /** The game has just begun an attack of his: one of his own takes its place. */
    function begin(f) {
      const a = f.action;
      if (!a || a.blow) return;
      const foes = foesOf(f).sort((p, q) => dist(f, p) - dist(f, q));
      if (!foes.length) return;
      let rival = foes.includes(f.target) ? f.target : foes[0];
      const fighter = fighterOf(f), own = lists[fighter];
      // Whoever shoots first deals with the one who stands next to him.
      if (shoots(f) && dist(f, foes[0]) < ARM && rival !== foes[0]) {
        rival = f.target = foes[0];
        f.retargetAt = duel.time + 1;
        a.angle = f.facing = Math.atan2(rival.y - f.y, rival.x - f.x);
      }
      const name = demon.wish(f) ?? choose(f, rival), blow = own[name], room = roomOf(f, name), { contact, seconds, again } = cast[f.index].blows[name];
      past[f.index].push(name);
      chance[f.index] = 0;
      f.energy += blow.spares ?? 0;
      feet.rests(f);
      // Whoever does better at a distance seldom gives it up by himself, and holds off the other.
      daring[f.index] = !shoots(f) && dice() < (bandOf(f, rival) || bandOf(rival, f) ? SETTLED : DARING) ? duel.time + seconds + PATIENCE : 0;
      const active = blow.around ? SPREADS : ACTIVE;
      const shape = room === null ? 'bolt' : blow.around ? 'nova' : blow.radius ? 'slam' : blow.kind === 'point' ? 'thrust' : 'arc';
      Object.assign(a, {
        blow: name, name, weapon: `${fighter}:${name}`, alt: room !== null, kind: room !== null && room < 2 ? 'close' : 'attack', shape, rival: rival.index, room,
        windup: contact, active, recover: seconds - contact - active, lunge: 0, again, leap: blow.leap ?? 0, back: blow.back ?? 0,
        reach: room === null ? own[name].to : blow.around ?? blow.reach ?? room + SLACK, radius: blow.radius, spread: room === null ? undefined : blow.hits ? 2.6 : blow.kind === 'point' ? .6 : .85
      });
      a.magic = blow.magic;
      a.around = blow.around;
      magic.began(f, name, blow);
      // Whoever sees a long spell coming goes for him, the nearest first and with nothing else in mind.
      const hunter = blow.casts && foes.find(o => !shoots(o));
      if (hunter) {
        Object.assign(hunter, { target: f, retargetAt: duel.time + contact });
        daring[hunter.index] = duel.time + contact;
      }
    }

    // Whose pictures of blows and wounds are still on their way walks about, but starts nothing, and nobody hits him.
    const ready = () => armed ||= cast.every((clips, i) => clips.loaded('reel') && Object.keys(lists[fighterOf(duel.fighters[i])]).some(clips.loaded));
    function wait() {
      if (!ready()) for (const f of duel.fighters) f.readyAt = Math.max(f.readyAt, duel.time + .1);
    }

    /** Whether he means to come in close for his next blow. On his way there he starts nothing else, for a while. */
    const bold = f => duel.time < daring[f.index] || openings.presses(f);
    function hold(f) {
      if (feet.comes(f)) daring[f.index] = duel.time + PATIENCE;
      if (bold(f) && !f.action && foesOf(f).every(o => dist(f, o) > ARM)) f.readyAt = Math.max(f.readyAt, duel.time + .03);
    }

    // Whoever shoots stands his ground more often than not once someone has reached him, dagger in hand, instead of running.
    function stand(f) {
      if (!shoots(f)) return;
      if (foesOf(f).every(o => dist(f, o) > NEAR)) firm[f.index] = undefined;
      else firm[f.index] ??= dice() < STANDS;
    }

    // What he has waited for: now he need not wait any longer.
    function open(f) {
      chance[f.index] = duel.time + CHANCE;
      f.readyAt = Math.min(f.readyAt, duel.time + STEP * 6);
    }

    // Someone goes for whoever shoots, if nobody does by himself: from afar he can only do the same two things.
    function hunt(f) {
      if (!shoots(f) || f.dead || duel.time < HUNT || variety(f) >= KINDS) return;
      // Not somebody who shoots himself: two who go for each other and keep away from each other would do neither.
      const foes = foesOf(f).filter(o => !shoots(o));
      if (!foes.length || foesOf(f).some(o => dist(f, o) < NEAR)) return;
      const after = foes.filter(o => o.target === f), hunter = (after.length ? after : foes).reduce((a, b) => dist(f, b) < dist(f, a) ? b : a);
      if (!after.length) Object.assign(hunter, { target: f, retargetAt: duel.time + 4 });
      // Whoever goes for him but keeps his distance makes up his mind in the end.
      if (duel.time > HUNT * 2) daring[hunter.index] = Math.max(daring[hunter.index], duel.time + PATIENCE);
    }

    // The last stretch to his man, while the windup carries him there; he never gets closer than the blow is drawn for.
    // Who is too close for it already gives ground while he draws.
    function spring(f, a, dt) {
      if (!(a.leap || a.back) || a.t <= a.windup * .3 || a.t > a.windup + dt / 2) return;
      const rival = a.at ?? duel.fighters[a.rival], part = Math.min(1, dt / Math.max(dt, a.windup - a.t + dt));
      const step = clamp(dist(f, rival) - a.room, -a.back, a.leap) * part;
      if (step > 0) a.leap -= step;
      else a.back += step;
      f.x += Math.cos(a.angle) * step;
      f.y += Math.sin(a.angle) * step;
    }

    // What goes out over the sand is only where it has got to, and whoever stands farther off is hit the later. What comes up at its marks does so everywhere at once.
    function spreads(a) {
      if (a.around) a.reach = a.around * (a.marks ? Number(a.t + STEP >= a.windup) : Math.min(1, Math.max(0, a.t + STEP - a.windup) / a.active));
    }

    // The second blow of the same movement, at the clip's own moment.
    function again(f, a) {
      if (!a.again || a.t < a.again || a.t >= a.again + ACTIVE) return;
      if (!a.second) {
        // Whoever has just been hit has no guard. A shield that is up needs no second blow to pass through it.
        const spared = new Set(foesOf(f).filter(o => (!a.struck?.has(o.index) || a.spared?.has(o.index)) && Shield.ready(duel, o, f)).map(o => o.index));
        Object.assign(a, { second: true, spared, struck: new Set(spared), weapon: `${fighterOf(f)}:${a.blow}+` });
      }
      Actions.meleeContact(duel, f, a);
    }

    // Who is quick enough to duck sees a high blow coming and lets it pass over.
    function duck(f) {
      if (!cast[f.index].loaded('brace:duck') || f.action || f.dead || f.stunnedUntil > duel.time) return false;
      const threat = foesOf(f).find(({ action: a }) => a?.blow && a.rival === f.index && a.shape !== 'bolt' && a.id !== ducked[f.index] && a.windup > a.t && a.windup - a.t < .12);
      if (!threat) return false;
      ducked[f.index] = threat.action.id;
      if (lists[fighterOf(threat)][threat.action.blow].low || dice() > .22) return false;
      f.safeUntil = Math.max(f.safeUntil, duel.time + .24);
      return true;
    }

    // Whoever has a shield sees the blow coming, and now it is settled whether the wood is there in time. If it is, he goes to meet
    // the blow with it, and the windup ends where the two touch. If he has his hands full, reels, looks elsewhere or is out of
    // breath, it is too late.
    function meet(by) {
      const { action: a } = by, rival = duel.fighters[a?.rival];
      if (!a?.blow || a.fate || a.room === null || !rival || rival.dead) return;
      if (demon.aloft(rival)) return;
      if (!shieldUp(rival)) {
        const gone = feet.dodge(by, rival);
        if (a.step) return gone;
        const warded = fence.meet(by, rival);
        if (a.fate === 'turned') feet.rests(rival);
        return warded;
      }
      const { unblockable, meets = a.windup, drags, guard, off = 0, feints } = lists[fighterOf(by)][a.blow];
      if (feints && !a.told && a.t >= feints - Shield.LEAD) {
        a.told = true;
        // He sees the great cut from above and goes to meet it with the wood, and the blade comes in under it.
        if (Shield.ready(duel, rival, by) && guile.falls(rival, dice())) {
          Object.assign(a, { fate: 'fooled', weapon: a.weapon + 'late', spared: new Set(foesOf(by).filter(o => o !== rival && shieldUp(o)).map(o => o.index)) });
          a.struck = new Set(a.spared);
          rival.action = null;
          rival.readyAt = Math.max(rival.readyAt, duel.time + a.windup - a.t + STEP);
          return { who: rival.index, how: 'high', at: duel.time + feints - a.t, by: by.index };
        }
      }
      if (a.blow === shared && !a.told && a.t >= a.windup - Shield.LEAD) {
        a.told = true;
        // No shield holds off a kick, but one that is up gets the foot, not the man: he stays as much farther away.
        if (!Shield.ready(duel, rival, by)) return;
        Object.assign(a, { fate: 'kicked', room: a.room + WOOD, reach: a.reach + WOOD });
        rival.action = null;
        met[rival.index] = { by, action: a };
        return { who: rival.index, how: 'wall', at: duel.time + a.windup - a.t, by: by.index };
      }
      if (unblockable) {
        if (!drags || a.t < a.windup - drags) return;
        a.fate = 'dragged';
        return Shield.ready(duel, rival, by) ? { who: rival.index, how: 'low', at: duel.time + drags } : undefined;
      }
      if (a.t < meets - Shield.LEAD) return;
      const there = Shield.ready(duel, rival, by) && !demon.beats(by), turned = there ? undefined : fence.spare(by, rival);
      if (turned) return turned;
      // For a moment he may still make it.
      if (!there && a.t < meets - Shield.LAST) return;
      a.fate = there ? 'caught' : 'late';
      // Caught, the weapon ends on the wood, so whoever stands beside it gets nothing. Late, it goes past one shield, not past his neighbor's too.
      a.spared = new Set(foesOf(by).filter(o => o !== rival && (there || shieldUp(o))).map(o => o.index));
      a.struck = new Set(a.spared);
      if (!there) {
        a.weapon += 'late';
        // The blade goes past it, and that has to be seen: it hangs low.
        return { who: rival.index, how: 'low', at: duel.time + meets - a.t };
      }
      // The end of a blow of his own is given up for it.
      rival.action = null;
      a.windup = Math.max(meets, a.t + STEP);
      a.room += off;
      const at = duel.time + Math.ceil((a.windup - a.t) / STEP - 1e-6) * STEP;
      met[rival.index] = { by, action: a };
      return { who: rival.index, how: guard ?? 'wall', at, by: by.index };
    }

    // Until they touch he does nothing else and looks at whoever strikes. Nor does whoever stands beside begin anything as a blow lands.
    function stay(f) {
      const { by, action } = met[f.index] ?? {}, lands = ({ action: a }) => a?.blow && a.t <= a.windup && a.t > a.windup - STEP * 2;
      if (shieldUp(f) && foesOf(f).some(o => lands(o) && dist(f, o) < ARM * 2)) f.readyAt = Math.max(f.readyAt, duel.time + STEP * 1.5);
      if (!by || by.action !== action || action.t > action.windup + STEP / 2) return;
      f.facing = Math.atan2(by.y - f.y, by.x - f.x);
      // Rounded, the blow may land a step later than planned.
      f.readyAt = Math.max(f.readyAt, duel.time + STEP * 1.5);
    }

    /** One step after the game's own. Answers with whoever has just ducked, raised his shield or can not: `who`, `how`, and `at` which
     * moment it counts, `by` whom. */
    function step(dt) {
      wait();
      demon.look();
      const turns = duel.fighters.map(f => demon.step(f, dt)).filter(Boolean);
      for (const f of duel.fighters) {
        begin(f);
        feet.bides(f);
        hold(f);
        stand(f);
        hunt(f);
        if (!f.action?.blow || f.stunnedUntil > duel.time || relents(f, f.action)) continue;
        feet.aim(f);
        spring(f, f.action, dt);
        spreads(f.action);
        again(f, f.action);
      }
      // Whoever is about to be gone needs no guard any more.
      const vanish = duel.fighters.map(f => magic.step(f, dt)).filter(Boolean), guards = duel.fighters.map(meet).filter(Boolean);
      // Whoever has turned a blow aside or let it pass has a moment in which the other is open.
      for (const f of duel.fighters) if (fence.land(f) || feet.passed(f)) {
        guile.bare(f);
        open(duel.fighters[f.action.rival]);
        demon.answer(duel.fighters[f.action.rival], f);
      }
      duel.fighters.forEach(stay);
      if (armed) openings.press();
      return [...duel.fighters.filter(duck).map(f => ({ who: f.index, how: 'duck' })), ...turns, ...vanish, ...guards];
    }

    /** Whether he has made up his mind to take on whoever reached him. */
    const stands = f => !!firm[f.index];
    wait();
    return { step, hear, pressed, bold, openings, guile, stands, past, bandOf, hold(busy) {
      feet.hold({ bold, busy });
      demon.blind();
    }, demon, get armed() { return ready(); } };
  }

  /** What he may do to a man so far away, or a step nearer. */
  const likely = (f, away) => Object.entries(lists[fighterOf(f)]).filter(([, blow]) => away > nearest(blow) - .3 && away < farthest(blow) + .5).map(([name]) => name);

  /** What a blow of the moment does: its line of the list, or of its second half. */
  function lineOf(f, name) {
    const blow = lists[fighterOf(f)][name];
    return f.action?.second && f.action.blow === name ? { ...blow, ...blow.then } : blow;
  }

  /** Who dealt the blow that was just blocked. What none of them dealt was a bolt. */
  function dealtBy(duel, e) {
    const victim = duel.fighters[e.who];
    return duel.fighters.find(o => {
      const [x, y] = unit(victim.x - o.x, victim.y - o.y);
      return o.action?.blow && o.action.struck?.has(e.who) && !o.action.spared?.has(e.who) && x * e.dirX + y * e.dirY > .9;
    });
  }
  /** How such a blow is best met: by the way it came. */
  function guardFor(duel, e) {
    const by = dealtBy(duel, e);
    return by ? lists[fighterOf(by)][by.action.blow].guard : 'deflect';
  }

  window.HadesShowcaseAttacks = { magicOf, lists, reaches, fighterOf, likely, lineOf, dealtBy, guardFor, arm, wits, ARM, shared };
})();
