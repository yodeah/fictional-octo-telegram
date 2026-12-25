// The Catacombs run rules (docs/catacombs.md): rooms, doors, boons, carried life and what a run pays.
// A run is plain data and every roll is hashed from its seed, so reloading never rerolls a door, a boon
// or a fight. The sim is passed in (engine/sim.js), so these rules stay free of the DOM.
// Creature bodies, speeds and natural weapons are in engine/data.js; every other number is here.

import { BOUT_STEP, type BoutRequest } from './arena/index.ts';
import { enemyFighter, sampleShade, shadeFighter, type LineupSlot, type SimEntry, type SimFighter, type SimStats } from './build.ts';
import { xpToNext } from './curve.ts';
import { goldPerKill } from './enemies.ts';
import { weapons, type Style } from './gear.ts';
import { hash, Rng } from './rng.ts';
import type { Path } from './shade.ts';

export type DungeonId = 1 | 2 | 3;
export type RoomKind = 'fight' | 'elite' | 'font' | 'hoard' | 'boss';
export type BossId = 'gate-hound' | 'bellows-keeper' | 'pale-warden';
export type CreatureId = 'ash-hound' | 'grave-wisp' | 'tomb-brute' | BossId;
export type Trait = 'burning' | 'shielded' | 'frenzied';
export type BoonId = 'heavy' | 'stone' | 'breath' | 'mending' | 'bane' | 'favor' |
  'ember' | 'storm' | 'leech' | 'ward' | 'fury' | 'swift';
export type Rank = 0 | 1 | 2;

export interface Door {
  kind: RoomKind;
  /** Everything behind the door, wave by wave; a font has none. */
  creatures: CreatureId[];
  waves: CreatureId[][];
  /** The elite among the creatures: the first of its kind in the first wave. */
  elite?: { creature: CreatureId; trait: Trait };
  layout: string;
}

export interface Run {
  v: 1; dungeon: DungeonId; seed: number; level: number; length: number;
  /** The room you are in, from 1; 0 before the first. */
  room: number;
  phase: 'doors' | 'fight' | 'boon' | 'over';
  /** The room being fought, or the last one passed. */
  door: Door | null;
  /** Carried between rooms. */
  hp: number; maxHp: number;
  boons: { id: BoonId; rank: Rank }[];
  /** Rooms since the last boon. */
  dry: number;
  /** Banked so far. */
  xp: number; gold: number;
  /** For the screens: creatures slain, seconds of fighting and the rooms entered, in order. */
  kills: number; time: number; path: RoomKind[];
  /** After a fall in the boss room: the share of life the boss had left. */
  bossLeft?: number;
  /** A practice run pays nothing, so it offers no obol boon. */
  practice?: boolean;
  end?: 'cleared' | 'fell' | 'left';
}

export type TrapKind = 'spike' | 'masonry' | 'vent' | 'pit' | 'bolt';
/** What engine/sim.js reads for a trap. champion and creature are shares of maximum life; the rest are
 * seconds and arena units. */
export interface TrapDef {
  name: string; trigger: 'step' | 'above' | 'timer' | 'knock';
  r?: number; half?: number; warn: number; strike: number; rest: number;
  champion: number; creature: number;
}
export const TRAPS: Record<TrapKind, TrapDef> = {
  spike: { name: 'Spike plate', trigger: 'step', r: 1, warn: .7, strike: .45, rest: 2.5, champion: .08, creature: .25 },
  masonry: { name: 'Falling masonry', trigger: 'above', r: 1.2, warn: 1, strike: .35, rest: 6, champion: .1, creature: .25 },
  vent: { name: 'Flame vent', trigger: 'timer', r: 1.2, warn: .9, strike: .6, rest: 4.5, champion: .09, creature: .22 },
  pit: { name: 'Forge pit', trigger: 'knock', warn: 0, strike: .4, rest: 1, champion: .06, creature: .15 },
  bolt: { name: 'Bolt launcher', trigger: 'timer', half: .35, warn: .8, strike: .3, rest: 4.5, champion: .09, creature: .22 }
};
/** How often a room that has traps has two rather than one. */
export const TWO_TRAPS = .5;
/** The rooms with a pit of metal in the middle. */
export const PIT_ROOMS = ['forge', 'forge-ring'];
export interface Trap extends TrapDef { kind: TrapKind; spot: number }

export interface Dungeon {
  name: string; rooms: [number, number]; scale: number; map: string; traps: TrapKind[];
  /** Who waits in the last room. */
  boss: BossId;
  /** A whole run's XP as a share of the level, and its obols in kills' worth. The XP is small because a
   * shade can run four or five times a day: tools/pacing.js holds level 50 within 10% of idle play. */
  xp: number; gold: number;
}

export const DUNGEONS: Record<DungeonId, Dungeon> = {
  1: { name: 'The Flooded Stair', rooms: [5, 7], scale: .74, map: 'temple', boss: 'gate-hound', traps: ['spike', 'masonry'], xp: .02, gold: 12 },
  2: { name: 'The Furnace Galleries', rooms: [8, 11], scale: .92, map: 'forge', boss: 'bellows-keeper', traps: ['spike', 'vent', 'pit'], xp: .03, gold: 25 },
  3: { name: 'The Pale Descent', rooms: [12, 15], scale: 1.13, map: 'garden', boss: 'pale-warden', traps: ['spike', 'bolt'], xp: .04, gold: 45 }
};

/** life and damage multiply a stock enemy of the champion's level, then the dungeon's scale. */
export const CREATURES: Record<CreatureId | 'elite', { name: string; life: number; damage: number }> = {
  'ash-hound': { name: 'Ash Hound', life: .2, damage: .25 },
  'grave-wisp': { name: 'Grave Wisp', life: .24, damage: .26 },
  'tomb-brute': { name: 'Tomb Brute', life: .45, damage: .37 },
  'gate-hound': { name: 'Gate Hound', life: 3.4, damage: .53 },
  'bellows-keeper': { name: 'Bellows Keeper', life: 5, damage: .72 },
  'pale-warden': { name: 'Pale Warden', life: 4, damage: .47 },
  // Any of the first three as an elite takes these instead.
  elite: { name: 'Elite', life: .85, damage: .54 }
};
export const ELITE_SIZE = 1.35, BOSS_SIZE = 1.85;
/** A dungeon's scale climbs from the first figure in room 1 to the second at the boss. */
export const DEPTH: [number, number] = [.85, 1.15];
/** A low-level stock enemy is stronger against a shade of its level, so creature damage is eased:
 * by `ease` at level `from` and below, fading to nothing at level `to`. A bow suffers most down there. */
export const LOW_LEVEL: { ease: Record<Style, number>; from: number; to: number } =
  { ease: { melee: .9, ranged: .62, magic: .76 }, from: 10, to: 30 };
const lowLevel = (level: number, style: Style) => {
  const { from, to } = LOW_LEVEL, ease = LOW_LEVEL.ease[style];
  return ease + (1 - ease) * Math.min(1, Math.max(0, (level - from) / (to - from)));
};
/** Creature damage against each champion style: blades and bows take hits a staff avoids. */
export const AID: Record<Style, number> = { melee: .65, ranged: 1.3, magic: 1.05 };

export const DOOR_COUNTS = [.2, .45, .35];
export const ROOM_WEIGHTS = { fight: 60, elite: 18, font: 12, hoard: 10 };
export const HEAL = .15, FONT_HEAL = .35;
export const BOON_CHANCE = .3, DRY_STEP = .15;
export const RARITY = [70, 24, 6], ELITE_RARITY = [45, 40, 15];
export const RANKS = ['Common', 'Rare', 'Epic'] as const;
/** A run in Lanternfall: the Energy it costs (shared with the Gloam) and the level dungeon I opens at. */
export const DELVE_COST = 2, DELVE_LEVEL = 5;
/** A bout this long counts as a fall. */
export const ROOM_LIMIT = 150;

export interface Phase {
  below: number; name: string;
  /** Calls the boss's creatures. */
  wave?: number;
  haste?: number;
  /** Slag Toss throws this many. */
  throws?: number;
  /** Blinks away when rushed. */
  blink?: boolean;
  /** Vents that start up on the room's trapSpots and spare the boss. */
  traps?: Trap[];
}

export interface Boss {
  phases: Phase[]; call: CreatureId[];
  /** The boss's damage against each champion style, on top of AID: its spells are dodged differently. */
  aid: Record<Style, number>;
}

export const BOSSES: Record<BossId, Boss> = {
  'gate-hound': {
    phases: [{ below: .6, name: 'The Pack Answers', wave: 1 }, { below: .3, name: 'Unchained', haste: 1.25 }],
    call: ['ash-hound', 'ash-hound'],
    aid: { melee: 1, ranged: 1, magic: 1 }
  },
  'bellows-keeper': {
    phases: [
      { below: .6, name: 'The Vents Wake', traps: [{ kind: 'vent', ...TRAPS.vent, spot: 0 }, { kind: 'vent', ...TRAPS.vent, spot: 1 }] },
      { below: .3, name: 'White Heat', throws: 3 }
    ],
    call: [],
    aid: { melee: .88, ranged: 1.45, magic: 1.35 }
  },
  'pale-warden': {
    phases: [{ below: .6, name: 'The Lights Gather', wave: 1 }, { below: .3, name: 'Unmoored', blink: true }],
    call: ['grave-wisp', 'grave-wisp'],
    aid: { melee: 1, ranged: .8, magic: 1 }
  }
};
const isBoss = (id: CreatureId): id is BossId => id in BOSSES;
/** The rooms of engine/data.js each dungeon draws from; the first is the arena of that name. */
export const ROOM_POOL = ['', '-open', '-wall', '-colonnade', '-hall', '-ring', '-split'];
export const roomPool = (dungeon: DungeonId) => ROOM_POOL.map(shape => DUNGEONS[dungeon].map + shape);
const WAVES: CreatureId[][] = [
  ['ash-hound', 'ash-hound'], ['ash-hound', 'ash-hound', 'ash-hound'], ['ash-hound', 'grave-wisp'], ['tomb-brute']
];
const HOARD: CreatureId[][] = [
  ['tomb-brute', 'ash-hound', 'ash-hound', 'grave-wisp'],
  ['tomb-brute', 'tomb-brute'],
  ['ash-hound', 'ash-hound', 'ash-hound', 'grave-wisp', 'grave-wisp']
];

export interface BoonDef {
  name: string; color: string;
  /** Its number at each rank. */
  values: [number, number, number];
  text: (rank: Rank) => string;
}
const pct = (x: number) => `${Math.round(x * 100)}%`;
function boon(name: string, color: string, values: [number, number, number], text: (v: number, rank: Rank) => string): BoonDef {
  return { name, color, values, text: rank => text(values[rank], rank) };
}

export const BOONS: Record<BoonId, BoonDef> = {
  heavy: boon('Heavy Hand', '#ffb05a', [.12, .18, .26], v => `+${pct(v)} damage.`),
  stone: boon('Stone Skin', '#b9b3a6', [.1, .15, .2], v => `Take ${pct(v)} less damage.`),
  breath: boon('Long Breath', '#8fd27a', [.15, .22, .3], v => `+${pct(v)} maximum life, healed at once.`),
  mending: boon('Grave Mending', '#7ad6a8', [.08, .12, .17], v => `Heal ${pct(v)} more after each room.`),
  bane: boon("Giant's Bane", '#c59bff', [.12, .18, .25], v => `Elites and the boss have ${pct(v)} less life.`),
  favor: boon("Ferryman's Favor", '#ffd66b', [.4, .6, .9], v => `+${pct(v)} obols.`),
  ember: boon('Ember Stride', '#ff8a3a', [.4, .6, .85], v => `The first blow after a dash burns for ${pct(v)}.`),
  storm: boon('Storm Chain', '#9fd8ff', [.35, .5, .7], v => `Every third clean blow arcs for ${pct(v)}.`),
  leech: boon('Blood Thirst', '#ff5a6e', [.08, .12, .17], v => `Heal ${pct(v)} of the damage you deal.`),
  ward: boon('Ash Ward', '#d9d2c4', [.08, .12, .17], v => `Start each room with a ward of ${pct(v)} of your life.`),
  fury: boon('Red Fury', '#ff4a3a', [.2, .3, .42], v => `+${pct(v)} damage under half life.`),
  swift: boon('Swift Shade', '#a8e8d8', [1, 1, 2], (v, rank) => rank === 1 ? '+1 dash, recharging 15% faster.' : `+${v} dash${v > 1 ? 'es' : ''}.`)
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];

/** The number a run's boon adds, or 0 without it. */
export const boonValue = (run: Run, id: BoonId): number => {
  const held = run.boons.find(b => b.id === id);
  return held ? BOONS[id].values[held.rank] : 0;
};

const roll = (run: Run, room: number, what: string) => new Rng(hash(`${run.seed}:${room}:${what}`));

function weighted<T>(rng: Rng, list: T[], weight: (item: T) => number): T {
  let pick = rng.float() * list.reduce((sum, item) => sum + weight(item), 0);
  for (const item of list) {
    pick -= weight(item);
    if (pick < 0) return item;
  }
  return list[list.length - 1];
}

// ---- The practice champions ----

export type ChampionId = 'varro' | 'cassian' | 'livia';

export const CHAMPIONS: Record<ChampionId, { name: string; path: Path; arms: string; line: string }> = {
  varro: { name: 'Varro', path: 'blade', arms: 'Gladius and scutum', line: 'Walks in, soaks the bites and cuts them down.' },
  cassian: { name: 'Cassian', path: 'bow', arms: 'Bow and buckler', line: 'Shoots them before they close, and pays dearly when they do.' },
  livia: { name: 'Livia', path: 'staff', arms: 'Ember staff', line: 'Burns through hide and stone from across the floor.' }
};

/** A practice champion of a level: the sample shade of their path, with points and gear to match. */
export function practiceChampion(id: ChampionId, level: number): SimFighter {
  const { name, path } = CHAMPIONS[id];
  const shade = sampleShade(name, level, path);
  if (id === 'varro') {
    shade.equip.weapon = shade.equip.weapon!.replace('sword', 'gladius');
    shade.equip.shield = shade.equip.shield!.replace('round', 'scutum');
  }
  if (id === 'livia') shade.appearance = { skin: 'Amber', hair: 'Braided', color: 'Auburn', gender: 'Woman' };
  const champion = shadeFighter(shade);
  // The arena's gladius hits for 11; this makes it the 13 of rules/gear.ts, as strong as the sword.
  if (id === 'varro') champion.entry.stats.power.melee *= 13 / 11;
  // Varro and Cassian keep the painted champions' own faces.
  if (id !== 'livia') delete champion.entry.appearance;
  return champion;
}

// ---- The run ----

export function startRun(dungeon: DungeonId, level: number, maxHp: number, seed: number, practice = false): Run {
  const [min, max] = DUNGEONS[dungeon].rooms;
  const length = min + new Rng(hash(`${seed}:length`)).int(max - min + 1);
  return {
    v: 1, dungeon, seed, level, length, room: 0, phase: 'doors', door: null,
    hp: Math.round(maxHp), maxHp: Math.round(maxHp), boons: [], dry: 0, xp: 0, gold: 0, kills: 0, time: 0, path: [],
    ...(practice ? { practice } : null)
  };
}

/** The pool in one shuffle's order. A new shuffle never opens with the room the last one closed on. */
function shuffled(run: Run, cycle: number): string[] {
  const pool = roomPool(run.dungeon), rng = roll(run, cycle, 'rooms');
  const order: string[] = [];
  while (pool.length) order.push(pool.splice(rng.int(pool.length), 1)[0]);
  if (cycle && order[0] === shuffled(run, cycle - 1).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

/** The room behind every door to room n: the next one of the shuffle, mirrored or not. A font takes
 * none, and the boss has the gate room to itself. */
function layoutFor(run: Run, kind: RoomKind, n: number): string {
  const { map } = DUNGEONS[run.dungeon];
  if (kind === 'font') return map;
  const flip = roll(run, n, 'mirror').float() < .5 ? '~' : '';
  if (kind === 'boss') return `${map}-gate${flip}`;
  const fought = run.path.filter(k => k !== 'font').length;
  return shuffled(run, Math.floor(fought / ROOM_POOL.length))[fought % ROOM_POOL.length] + flip;
}

function makeDoor(run: Run, rng: Rng, kind: RoomKind, n: number): Door {
  const layout = layoutFor(run, kind, n);
  const door = (waves: CreatureId[][], elite?: Door['elite']): Door =>
    ({ kind, waves, creatures: waves.flat(), layout, ...(elite ? { elite } : null) });
  if (kind === 'font') return door([]);
  if (kind === 'boss') {
    const { boss } = DUNGEONS[run.dungeon], { call } = BOSSES[boss];
    return door(call.length ? [[boss], [...call]] : [[boss]]);
  }
  if (kind === 'hoard') return door([[...rng.pick(HOARD)]]);
  if (kind === 'elite') {
    const creature = rng.pick<CreatureId>(['ash-hound', 'grave-wisp', 'tomb-brute']);
    const trait = rng.pick<Trait>(['burning', 'shielded', 'frenzied']);
    return door([[creature, 'ash-hound']], { creature, trait });
  }
  // Two waves in the first half, three in the second.
  return door(Array.from({ length: n > run.length / 2 ? 3 : 2 }, () => [...rng.pick(WAVES)]));
}

const sameRoom = (a: Door, b: Door) =>
  a.kind === b.kind && (a.kind !== 'fight' || [...a.creatures].sort().join() === [...b.creatures].sort().join());

/** The doors to the next room: the same however often the page asks. */
export function doorsFor(run: Run): Door[] {
  if (run.phase !== 'doors') return [];
  const n = run.room + 1;
  const rng = roll(run, n, 'doors');
  if (n >= run.length) return [makeDoor(run, rng, 'boss', n)];
  if (n === run.length - 1) return [makeDoor(run, rng, 'font', n)];
  const last = run.door?.kind;
  const late = n > run.length / 3;
  const allowed = (['fight', 'elite', 'font', 'hoard'] as const).filter(kind => {
    if (n === 1) return kind === 'fight';
    if (kind === 'elite') return late && last !== 'elite';
    // The room before the boss is a font, so the one before that is not.
    if (kind === 'font') return last !== 'font' && n !== run.length - 2;
    if (kind === 'hoard') return late;
    return true;
  });
  const u = rng.float();
  const count = u < DOOR_COUNTS[0] ? 1 : u < DOOR_COUNTS[0] + DOOR_COUNTS[1] ? 2 : 3;
  const doors: Door[] = [];
  for (let tries = 0; doors.length < count && tries < 40; tries++) {
    const next = makeDoor(run, rng, weighted(rng, allowed, kind => ROOM_WEIGHTS[kind]), n);
    if (!doors.some(d => sameRoom(d, next))) doors.push(next);
  }
  return doors;
}

const heal = (run: Run, share: number) => { run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * share)); };

/** Half of a run's pay is spread over the rooms before the boss, half comes with the boss. */
function pay(run: Run, door: Door) {
  const d = DUNGEONS[run.dungeon];
  const share = door.kind === 'boss' ? .5 : .5 / (run.length - 1);
  run.xp += Math.round(xpToNext(run.level) * d.xp * share);
  run.gold += Math.round(goldPerKill(run.level) * d.gold * share * (door.kind === 'hoard' ? 2 : 1) * (1 + boonValue(run, 'favor')));
}

/** Goes through a door. A font heals at once and leaves you at the next doors. */
export function enterDoor(run: Run, i: number): string | null {
  if (run.phase !== 'doors') return 'There is no door to take now.';
  const door = doorsFor(run)[i];
  if (!door) return 'There is no such door.';
  run.room++;
  run.door = door;
  run.path.push(door.kind);
  if (door.kind === 'font') {
    heal(run, FONT_HEAL);
    pay(run, door);
  } else run.phase = 'fight';
  return null;
}

// ---- The bout ----

export interface Wave { when: 'thin' | 'phase'; slots: LineupSlot[] }
/** dress is what the renderer scatters on the floor; it has no say in the fight. */
export interface RoomBattle extends BoutRequest {
  waves: Wave[];
  traps: Trap[];
  dress: { kind: RoomKind; seed: number };
}

/** The stock enemy of a level that creature numbers multiply. */
const stock = (level: number) => enemyFighter({
  id: 'creature', name: 'Creature', level, zone: 'temple', kit: 'raider', weapon: 'axe', shield: null, armor: 'leather', charm: 'a'
}).entry.stats;

const TRAITS: Record<Trait, (entry: CreatureEntry) => void> = {
  burning: e => { e.stats.sig = { kind: 'burn', share: .4, secs: 3, name: 'Burning', color: '#ff8a3a' }; },
  shielded: e => { e.blessings = { ward: { share: .25, name: 'Shielded' } }; },
  // A phase above full life fires as soon as the bout sees the creature.
  frenzied: e => { e.phases = [{ below: 1.01, name: 'Frenzied', haste: 1.2 }]; }
};

/** What engine/sim.js reads from a creature's or a catacomb champion's lineup entry. */
export interface CreatureEntry {
  kit: CreatureId;
  stats: SimStats;
  size?: number;
  elite?: boolean;
  blessings?: Record<string, Record<string, unknown>>;
  phases?: Phase[];
}

function creatureSlot(run: Run, id: CreatureId, elite: Trait | null, style: Style): LineupSlot {
  const aid = AID[style] * lowLevel(run.level, style);
  const d = DUNGEONS[run.dungeon];
  const deep = run.length > 1 ? (run.room - 1) / (run.length - 1) : 1;
  const scale = d.scale * (DEPTH[0] + (DEPTH[1] - DEPTH[0]) * deep);
  const n = CREATURES[elite ? 'elite' : id];
  const base = stock(run.level);
  const boss = isBoss(id);
  const bane = boss || elite ? 1 - boonValue(run, 'bane') : 1;
  const power = base.power.melee * n.damage * scale * aid * (boss ? BOSSES[id as BossId].aid[style] : 1) * (1 - boonValue(run, 'stone'));
  const entry: CreatureEntry = {
    kit: id,
    stats: {
      hp: Math.max(1, Math.round(base.hp * n.life * scale * bane)), mana: 0,
      ar: base.ar, dr: base.dr, d: base.d, armor: base.armor, shield: 0,
      power: { melee: power, ranged: power, magic: power }, stance: { ...base.stance }
    },
    ...(isBoss(id) ? { size: BOSS_SIZE, phases: BOSSES[id].phases } : null),
    ...(elite ? { size: ELITE_SIZE, elite: true } : null)
  };
  if (elite) TRAITS[elite](entry);
  const name = elite ? `${elite[0].toUpperCase()}${elite.slice(1)} ${CREATURES[id].name}` : CREATURES[id].name;
  return { entry: entry as unknown as SimEntry, team: 1, name };
}

/** The champion as they stand now: carried life and every boon. */
function championSlot(run: Run, champion: SimFighter): LineupSlot {
  const heavy = 1 + boonValue(run, 'heavy');
  const more = (power: Record<Style, number>) =>
    ({ melee: power.melee * heavy, ranged: power.ranged * heavy, magic: power.magic * heavy });
  const stats = champion.entry.stats;
  const blessings: Record<string, Record<string, unknown>> = {};
  const own = (id: BoonId, key: string) => { const v = boonValue(run, id); if (v) blessings[id] = { [key]: v }; };
  own('ember', 'burnShare');
  own('storm', 'bonus');
  own('leech', 'share');
  own('ward', 'share');
  own('fury', 'bonus');
  const swift = run.boons.find(b => b.id === 'swift');
  if (swift) blessings.swift = { charges: BOONS.swift.values[swift.rank], recharge: swift.rank ? .85 : 1 };
  const entry = {
    ...champion.entry,
    boon: undefined,
    stats: {
      ...stats, hp: run.maxHp, power: more(stats.power),
      ...(stats.reserve ? { reserve: { ...stats.reserve, power: more(stats.reserve.power) } } : null)
    },
    startHp: run.hp,
    blessings
  };
  return { entry, team: 0, name: champion.name };
}

/** The room's armed traps: none in the first room or the boss's, else one or two of the dungeon's. */
function armed(run: Run, door: Door): Trap[] {
  if (run.room <= 1 || door.kind === 'boss') return [];
  const rng = roll(run, run.room, 'traps');
  const kinds = DUNGEONS[run.dungeon].traps.filter(kind => kind !== 'pit' || PIT_ROOMS.includes(door.layout.replace('~', '')));
  const spots = [0, 1, 2, 3];
  return Array.from({ length: rng.float() < TWO_TRAPS ? 2 : 1 }, () => {
    const kind = kinds.splice(rng.int(kinds.length), 1)[0];
    return { kind, ...TRAPS[kind], spot: spots.splice(rng.int(spots.length), 1)[0] };
  });
}

/** The bout for the room being fought. The same run always gives the same one. */
export function roomBattle(run: Run, champion: SimFighter): RoomBattle {
  const door = run.door!;
  const style = weapons[champion.entry.weapon]?.style ?? 'melee';
  let elite = door.elite ?? null;
  const [first, ...rest] = door.waves.map(wave => wave.map(id => {
    const trait = elite?.creature === id ? elite.trait : null;
    if (trait) elite = null;
    return creatureSlot(run, id, trait, style);
  }));
  return {
    slots: [championSlot(run, champion), ...first],
    waves: rest.map(slots => ({ when: door.kind === 'boss' ? 'phase' as const : 'thin' as const, slots })),
    traps: armed(run, door),
    seed: hash(`${run.seed}:${run.room}:bout`) >>> 0,
    map: door.layout,
    dress: { kind: door.kind, seed: hash(`${run.seed}:${run.room}:dress`) >>> 0 }
  };
}

export interface CatacombSim {
  createBattle(slots: LineupSlot[], seed: number, map: string, options: { waves: Wave[]; traps?: Trap[] }): {
    winner: number | null; time: number; events: unknown[];
    fighters: { team: number; hp: number; maxHP: number; dead?: boolean }[];
  };
  step(duel: unknown, dt: number): void;
}

export interface RoomResult {
  won: boolean;
  /** Seconds of fighting. */
  time: number;
  kills: number;
  /** A boon is waiting to be picked. */
  boon: boolean;
  /** On a fall in the boss room: the share of life the boss had left. */
  bossLeft?: number;
}

/** Fights the room to its end without drawing it and moves the run on. Null if there is no fight. */
export function finishRoom(run: Run, champion: SimFighter, sim: CatacombSim): RoomResult | null {
  if (run.phase !== 'fight' || !run.door) return null;
  const door = run.door;
  const { slots, waves, traps, seed, map } = roomBattle(run, champion);
  const duel = sim.createBattle(slots, seed, map, { waves, traps });
  while (duel.winner === null && duel.time < ROOM_LIMIT) {
    sim.step(duel, BOUT_STEP);
    duel.events.length = 0;
  }
  const hero = duel.fighters[0];
  const result: RoomResult = {
    won: duel.winner === 0, time: duel.time,
    kills: duel.fighters.filter(f => f.team === 1 && f.dead).length, boon: false
  };
  run.kills += result.kills;
  run.time += result.time;
  if (!result.won) {
    if (door.kind === 'boss') result.bossLeft = run.bossLeft = Math.max(0, duel.fighters[1].hp) / duel.fighters[1].maxHP;
    run.hp = 0;
    run.gold = Math.floor(run.gold / 2);
    run.phase = 'over';
    run.end = 'fell';
    return result;
  }
  run.hp = Math.max(1, Math.round(hero.hp));
  pay(run, door);
  if (door.kind === 'boss') {
    run.phase = 'over';
    run.end = 'cleared';
    return result;
  }
  heal(run, HEAL + boonValue(run, 'mending'));
  result.boon = door.kind === 'elite' || roll(run, run.room, 'boon').float() < BOON_CHANCE + DRY_STEP * run.dry;
  if (result.boon) run.dry = 0;
  else run.dry++;
  run.phase = result.boon ? 'boon' : 'doors';
  return result;
}

// ---- Boons ----

export interface BoonOffer {
  id: BoonId; rank: Rank;
  /** The rank it replaces, on a boon already held. */
  from?: Rank;
}

/** Three different boons for the room just won. */
export function boonOffers(run: Run): BoonOffer[] {
  if (run.phase !== 'boon') return [];
  const rng = roll(run, run.room, 'offers');
  const odds = run.door?.kind === 'elite' ? ELITE_RARITY : RARITY;
  const pool = BOON_IDS.filter(id => !(run.practice && id === 'favor') && run.boons.find(b => b.id === id)?.rank !== 2);
  const offers: BoonOffer[] = [];
  while (offers.length < 3 && pool.length) {
    const id = pool.splice(rng.int(pool.length), 1)[0];
    const rank = weighted<Rank>(rng, [0, 1, 2], r => odds[r]);
    const held = run.boons.find(b => b.id === id);
    offers.push(held ? { id, rank: (held.rank + 1) as Rank, from: held.rank } : { id, rank });
  }
  return offers;
}

export function takeBoon(run: Run, i: number): string | null {
  const offer = boonOffers(run)[i];
  if (!offer) return 'There is no such boon to take.';
  const before = boonValue(run, offer.id);
  const held = run.boons.find(b => b.id === offer.id);
  if (held) held.rank = offer.rank;
  else run.boons.push({ id: offer.id, rank: offer.rank });
  if (offer.id === 'breath') {
    const max = Math.round(run.maxHp / (1 + before) * (1 + boonValue(run, 'breath')));
    run.hp += max - run.maxHp;
    run.maxHp = max;
  }
  run.phase = 'doors';
  return null;
}

/** Walking out at a door keeps everything. */
export function leave(run: Run) {
  if (run.phase !== 'doors') return;
  run.phase = 'over';
  run.end = 'left';
}
