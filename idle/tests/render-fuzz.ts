// Seeded nonsense for the renderer: real bouts whose fighters are pushed into every state the engine
// can put them in, with every kind of event, mark and trap thrown at them.
import { seeded, type Duel, type Page } from './render-harness.ts';

const CREATURES = ['ash-hound', 'grave-wisp', 'tomb-brute', 'gate-hound', 'bellows-keeper', 'pale-warden'];
const EVENTS = ['hit', 'block', 'boon', 'spawn', 'phase', 'warn', 'trap', 'trapHit', 'fear', 'root', 'pull', 'vanish', 'burst', 'parry',
  'swing', 'bash', 'kick', 'interrupt', 'dodge', 'swap', 'technique', 'guardbreak', 'dashstrike', 'dash', 'roll', 'blink', 'support',
  'heal', 'fizzle', 'stagger', 'wallslam', 'shieldbreak', 'freeze', 'dot', 'signature', 'death'];
const SIGNATURES = ['bleed', 'burn', 'undertow', 'chill', 'smoke', 'reap', 'behead', 'whistle', 'clearSight', 'rattle', 'cadence',
  'standard', 'arc', 'toll', 'unknown'];

export function fuzz(page: Page, seed: number) {
  const r = seeded(seed);
  const { weapons, spells, moves, maps, kits } = page.data;
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!;
  const chance = (p: number) => r() < p;
  const num = (a: number, b: number) => a + r() * (b - a);
  const weaponKeys = [...Object.keys(weapons), 'fangs', 'spit', 'fists', 'maw', 'forge-hammer', 'crook'];
  const bosses = CREATURES.slice(3);

  function duel(map: string, roster: 'champions' | 'pack' | 'boss', traps = false): Duel {
    const champion = () => ({ kit: pick(Object.keys(kits)), weapon: chance(.5) ? pick(Object.keys(weapons)) : undefined });
    const slots = roster === 'champions'
      ? [0, 0, 1, 1].slice(0, chance(.5) ? 4 : 2).map((team, i) => ({ entry: champion(), team: i % 2 ? 1 : team, name: 'F' + i }))
      : [{ entry: 'murmillo', team: 0, name: 'Hero' }, ...(roster === 'boss' ? [pick(bosses), 'ash-hound'] : [pick(CREATURES.slice(0, 3)), pick(CREATURES.slice(0, 3)), pick(CREATURES.slice(0, 3))])
        .map((kit, i) => ({ entry: { kit, elite: chance(.3) }, team: 1, name: 'M' + i }))];
    const options = traps ? {
      traps: ['spike', 'masonry', 'vent', 'pit', 'bolt', 'bolt'].map((kind, spot) => ({
        kind, name: kind + ' trap', spot, r: 1.2, warn: .7, strike: .45, rest: 2, champion: .08, creature: .2,
        trigger: ({ spike: 'step', masonry: 'above', vent: 'timer', pit: 'knock', bolt: 'timer' } as Record<string, string>)[kind],
        ...(kind === 'bolt' ? { half: .35 } : {})
      })),
      waves: [{ slots: [{ entry: 'ash-hound', team: 1, name: 'W' }] }]
    } : undefined;
    return page.sim.createBattle(slots, seed, map, options);
  }

  const other = (d: Duel, not: number) => pick(d.fighters.filter(f => f.index !== not)).index;
  const point = () => ({ x: num(-9, 9), y: num(-6, 6) });

  function event(d: Duel, wanted: string) {
    const trapped = d.traps?.length ?? 0, type = wanted.startsWith('trap') && !trapped ? 'hit' : wanted;
    const who = pick(d.fighters), angle = num(-3.1, 3.1), cast = pick(['howl', 'slag', 'stoke', 'chain', 'judge', 'gaze', 'light', 'fire', 'leap']);
    const e: Record<string, any> = {
      type, who: who.index, by: type === 'death' && chance(.2) ? 99 : other(d, who.index), target: other(d, who.index),
      dirX: Math.cos(angle), dirY: Math.sin(angle), x: num(-9, 9), y: num(-6, 6), fromX: num(-9, 9), fromY: num(-6, 6),
      damage: pick([0, 1, 4, 12, 30, 80]), amount: pick([3, 18]), heavy: chance(.4), kick: chance(.2), critical: chance(.2),
      glance: chance(.2), rear: chance(.2), perfect: chance(.4), warded: chance(.2) ? 'WARD' : undefined,
      color: chance(.3) ? '#88ccff' : undefined, style: pick(['melee', 'ranged', 'magic']), name: pick(['Unchained', 'Riptide', 'Reap']),
      text: 'HASTE', key: cast, cast, r: num(1, 4), reach: num(1, 8), spread: num(.4, 2), cone: angle, angle, angles: [angle],
      spots: [point(), point()], shape: pick(['arc', 'thrust', 'spin', 'hook', 'slam', 'nova', 'kick']), radius: num(1, 2),
      weapon: pick(Object.keys(weapons)), from: chance(.5) ? { x: who.x, y: who.y } : point(), to: point(),
      kind: type === 'signature' ? pick(SIGNATURES) : type === 'trap' || type === 'trapHit' ? pick(['spike', 'masonry', 'vent', 'pit', 'bolt', 'pool']) : pick(['burn', 'bleed']),
      state: pick(['idle', 'warning', 'striking', 'resting']), half: chance(.3) ? .35 : undefined, trap: Math.floor(r() * trapped),
      until: d.time + num(.2, 2), beat: 1 + Math.floor(r() * 3), stack: Math.floor(r() * 3)
    };
    return e;
  }

  function stir(d: Duel, f: any) {
    if (chance(.35)) Object.assign(f, { x: num(-10, 10), y: num(-6.5, 6.5), facing: num(-7, 7), vx: num(-5, 5), vy: num(-5, 5), gait: r() });
    if (chance(.2)) f.weapon = f.kit.monster ? f.weapon : pick(weaponKeys.slice(0, -6));
    if (chance(.1)) f.holding = pick(['main', 'reserve']);
    if (chance(.1)) f.shieldHits = Math.floor(r() * 4);
    const soon = () => chance(.12) ? d.time + num(.05, 1.5) : 0;
    Object.assign(f, {
      frozenUntil: soon(), stunnedUntil: soon(), fearUntil: soon(), rootUntil: soon(), chilledUntil: soon(),
      hastedUntil: soon(), pinnedUntil: soon(), spawnUntil: chance(.15) ? d.time + num(0, .5) : 0,
      lastHurt: chance(.3) ? d.time - num(0, .2) : -9,
      hp: f.maxHP * pick([1, 1, .8, .45, .2, .05]), charges: Math.floor(r() * 3), size: f.kit.monster ? f.size : pick([1, undefined, 1.2]),
      stats: chance(.5) ? {} : f.stats,
      dots: chance(.2) ? [{ kind: 'burn', color: chance(.5) ? '#ff0' : undefined }, { kind: 'bleed' }] : []
    });
    f.ward = chance(.2) ? 20 : 0;
    f.wardColor = pick(['#9fd8ff', '#9ff']);
    f.wardUntil = chance(.5) ? d.time + 1 : 0;
    f.haste = chance(.1) ? 1.4 : 0;
    f.phased = chance(.3) ? new Set(chance(.5) ? [0] : [0, 1]) : undefined;
    if (!f.fuzzed && (f.fuzzed = true) && chance(.8)) f.blessings = pick([undefined, { ward: { color: '#9ff' } }, { fury: { color: '#f55', name: 'Fury', below: .5 } },
      { swift: { color: '#a8e8d8' } }, { leech: { name: 'Reap' } }, { emberfoot: { color: '#f80' }, storm: {} }]);
    f.dead = chance(.04);
    const dash = pick(Object.keys(moves));
    f.dash = chance(.08) ? { kind: dash, until: d.time + num(0, .2) } : null;
    f.leap = chance(.05) ? {} : null;
    if (chance(.45)) {
      const weapon = f.weapon, move = chance(.3) && weapons[weapon]?.alt ? weapons[weapon].alt : weapons[weapon];
      const windup = .3, active = .12, recover = pick([.4, .05]);
      const shape = pick([move?.shape ?? 'arc', 'arc', 'thrust', 'bolt', 'nova', 'self', 'slam', 'hook', 'spin']);
      f.action = {
        id: Math.floor(r() * 400), kind: pick(['attack', 'attack', 'bash', 'alt', 'cast']), shape, weapon, windup, active, recover,
        clip: chance(.2) ? 'spin' : undefined, alt: move !== weapons[weapon], t: num(0, windup + active + recover),
        lunge: chance(.5) ? .5 : undefined, lunged: chance(.5) ? .2 : undefined, reach: num(1, 3), spread: 1.4,
        spellKey: pick([...Object.keys(spells).filter(k => spells[k].color), undefined]), heavy: chance(.3), cast: { air: .45, key: 'leap' }
      };
      if (f.leap) f.action.t = num(0, windup);
    } else f.action = f.leap ? { id: 1, kind: 'cast', shape: 'self', weapon: f.weapon, t: .2, windup: .5, active: .1, recover: .2, cast: { air: .45 } } : null;
    f.move = f.move ?? dash;
  }

  function marks(d: Duel) {
    const team = () => pick([0, 1, null]);
    d.projectiles = Array.from({ length: Math.floor(r() * 4) }, () => {
      const p: any = { x: num(-9, 9), y: num(-6, 6), vx: num(-9, 9) || 1, vy: num(-9, 9), owner: pick(d.fighters).index, life: num(.1, .5), flight: .6, lob: chance(.4) };
      const kind = pick(['spell', 'recurve', 'longbow', 'heavycrossbow', 'pilum', 'light', 'fire', 'spit', 'sling', 'bow']);
      if (kind === 'spell') p.spellKey = pick(Object.keys(spells).filter(k => spells[k].color));
      else if (kind === 'light' || kind === 'fire') p.cast = { key: kind };
      else p.weapon = kind;
      return p;
    });
    d.warnings = Array.from({ length: Math.floor(r() * 4) }, () => {
      const shape = pick(['circle', 'lane', 'cone', 'spots']);
      return {
        ...point(), id: 1, team: team(), from: d.time - num(0, 1), at: d.time + num(-.2, 1), until: d.time + 2, seen: {},
        lasting: chance(.2), trap: chance(.3) ? 0 : undefined,
        ...(shape === 'circle' ? { r: num(1, 3) } : {}),
        ...(shape === 'lane' ? { angles: [num(-3, 3), num(-3, 3)], half: .6, reach: num(3, 12) } : {}),
        ...(shape === 'cone' ? { cone: num(-3, 3), spread: 1.2, reach: num(3, 6) } : {}),
        ...(shape === 'spots' ? { spots: [point(), point(), point()], r: 1.3 } : {}),
        cast: pick(shape === 'spots' ? ['slag', 'judge'] : shape === 'lane' ? ['stoke', 'chain', undefined] : ['howl', 'fire', 'gaze', 'light', 'leap', undefined]),
        r: shape === 'circle' || shape === 'spots' ? num(1, 3) : undefined,
        lob: chance(.3), who: pick(d.fighters).index, angle: num(-3, 3)
      };
    });
  }

  function traps(d: Duel) {
    for (const trap of d.traps ?? []) {
      if (!chance(.25)) continue;
      trap.state = pick(['idle', 'warning', 'striking', 'resting']);
      trap.from = d.time - num(0, .8);
      trap.until = d.time + num(0, .8);
    }
  }

  return {
    r, pick, chance, num, event, duel,
    maps: Object.keys(maps),
    /** Draws `frames` frames of the bout, stirred before each one. */
    run(d: Duel, frames: number, options: (frame: number) => object = () => ({}), events = 4) {
      for (let i = 0; i < frames; i++) {
        d.time += .05;
        for (const f of d.fighters) if (chance(.6)) stir(d, f);
        if (chance(.5)) marks(d);
        traps(d);
        if (chance(.03)) d.winner = pick([0, 1, null]);
        for (let k = Math.floor(r() * (events + 1)); k > 0; k--) page.render.onEvent(event(d, pick(EVENTS)), d);
        page.render.draw(d, pick([1 / 60, 1 / 30, .1, 0]), options(i));
      }
    }
  };
}
