// The player's shade: the save's shape and the actions that change it outside of farming.

import { combatant, effectiveStats, steadiness, type Combatant, type Loadout, type Stats } from './combat.ts';
import { activeBook, type Book } from './magic.ts';
import { MAX_STAT, pointsAt } from './curve.ts';
import { item, requirement, shieldAllowed, slotOf, type Slot, type StatKey } from './gear.ts';

import type { LocationId } from './enemies.ts';
import { defaultAppearance, type Appearance } from './appearance.ts';

export type Path = 'blade' | 'bow' | 'staff';
export type Preset = 'blade' | 'tank' | 'bow' | 'staff';
/** An equipment slot: the five item slots and the secondary weapon. */
export type EquipSlot = Slot | 'reserve';
export type LogKind = 'level' | 'drop' | 'rare' | 'info' | 'sold' | 'fall';

/** A batch on the anvil: `qty` pieces of `type@tier`, `made` so far. Scrap for all of them was paid at the order. */
export interface ForgeOrder {
  type: string; tier: number; qty: number; made: number;
  /** Scrap per piece, and milliseconds per piece, fixed when the order was placed. */
  cost: number; ms: number;
  /** When the order was placed. */
  started: number;
  /** When the piece in hand is done. Set once the order reaches the anvil. */
  nextAt?: number;
}

export type GatheringJob =
  | { tier: number; started: number; nextAt: number; pending?: number }
  | { tier: number; started: number; struck?: number; nextAt?: undefined };

export interface ShopState { day: number; stock: Record<string, number> }

export interface Shade {
  v: 1;
  name: string;
  path: Path;
  appearance?: Appearance;
  created: number;
  seed: number;
  rng: number;
  level: number;
  xp: number;        // XP into the current level
  totalXp: number;
  stats: Stats;
  unspent: number;
  /** Older saves without this marker used three points per level. */
  pointBudget?: 1;
  freeRebuild?: true | null;
  auto: Preset | null;
  /** The player has chosen how new points are spent, so a preset no longer sets it. */
  autoSet?: true;
  /** Turn spare loot into scrap (rules/salvage.ts). */
  salvage?: boolean;
  /** Move to a better safe hunt after each level (rules/farm.ts). */
  follow?: boolean;
  /** Put on Pack gear that is a clear upgrade for the current hunt (rules/farm.ts). */
  autoEquip?: boolean;
  /** Bought the Ferryman's Lantern: the offline cap becomes 48 h. */
  lantern?: true;
  purse: number;
  equip: Loadout;
  pack: Record<string, number>;
  /** Item keys the player has locked: never sold or salvaged. */
  locked?: string[];
  /** Forged copies owned (in the Pack or worn), by item key: they sell for little (rules/trades.ts). */
  forged?: Record<string, number>;
  hunt: string | null;   // enemy id
  huntStartKills?: number;
  /** What a risky hunt has won since it began: lost if the shade falls (rules/farm.ts). */
  run?: { gold: number; drops: Record<string, number> } | null;
  /** After a fall, no hunting until this time. */
  shore?: number;
  carry: number;         // seconds into the current kill cycle
  lastSeen: number;
  /** The Temple shop retains its original save field. */
  shop: ShopState;
  otherShops?: Partial<Record<Exclude<LocationId, 'temple'>, ShopState>>;
  location?: LocationId;
  deepestLocation?: Exclude<LocationId, 'temple'>;
  /** Kills toward the first step of The Last Ember, from before the story had steps. */
  forgeKills?: number;
  /** Story chapters past The Last Crossing (`story.ts`). */
  story?: Partial<Record<import('./story.ts').ChapterId, import('./story.ts').Progress>>;
  log: { at: number; kind: LogKind; text: string; itemKey?: string }[];
  kills: number;
  earned: number;
  crossingChapter?: number;
  crossingWon?: boolean;
  /** Challenges of the Tollkeeper so far; each one is a new bout (`quests.ts`). */
  crossingTries?: number;
  miningXp?: number;
  book?: Book;
  smithingXp?: number;
  fishingXp?: number;
  cookingXp?: number;
  creel?: GatheringJob | null;
  /** Food tier eaten when a hunt starts, and the tier the current hunt ate (rules/supplies.ts). */
  rations?: number | null;
  fed?: number | null;
  /** Left over from when meals were eaten a kill at a time. */
  eaten?: number;
  /** Slayer (rules/slayer.ts). */
  slayerXp?: number;
  slayerPoints?: number;
  streak?: number;
  task?: import('./slayer.ts').SlayerTask | null;
  /** New shades learn trades through quests; older saves omit this flag. */
  apprenticeship?: true;
  /** Side quests and apprenticeships completed. */
  quests?: string[];
  mine?: GatheringJob | null;
  /** The forge queue, first order on the anvil (rules/trades.ts). */
  forge?: ForgeOrder[];
  /** The metal and pattern of the last forge order, which the anvil's form opens on. */
  lastOrder?: { type: string; tier: number };
  /** The Cinder Pit: which pair is on the sand and the wagering record (rules/pit.ts). */
  pit?: { n: number; bouts: number; won: number; staked: number; returned: number; best: number };
  /** What the Grand Exchange sold you today (rules/exchange.ts). */
  exchange?: { day: number; bought: Partial<Record<import('./gear.ts').GemId, number>> };
  wager?: { n: number; around: number; side: 0 | 1; stake: number; payout: number; cands?: number } | null;
  /** PK points, earned in the Gloam once PK arrives; the Infamy board ranks them. */
  infamy?: number;
  /** The Vault: gold safe from PK (rules/pk.ts). */
  vault?: number;
  /** PK state: Energy (also spent on catacomb runs, rules/energy.ts), the Bloodmark and the record (rules/pk.ts). */
  pk?: PkState;
  /** The catacomb run in progress or just ended, and the record of them (rules/delve.ts). */
  delve?: import('./delve.ts').Delve | null;
  catacombs?: import('./delve.ts').CatacombRecord;
  /** The last RAID_HISTORY bot raids while you were away, newest first (rules/raid.ts). */
  raids?: import('./raid.ts').RaidRecord[];
  /** Your best rank ever earned on the 1v1 and 2v2 PK ladders, taken by beating its holder (rules/ladder.ts). */
  ladder1v1?: number;
  ladder2v2?: number;
  /** The bot id you've recruited as your Sworn for 2v2 PK (rules/ladder.ts). */
  sworn?: number;
  /** What you have already looked at, for the "!" marks (rules/seen.ts). */
  seen?: import('./seen.ts').Seen;
}

export interface PkState {
  /** Energy to attack with and when it last ticked; `grudges` is the older daily count it replaced. */
  energy: number; energyAt: number; grudges?: number; day?: number; bonusDay?: number; markedUntil: number; attacked: boolean; n: number;
  won: number; lost: number; taken: number;
  /** When each bot was last robbed, so its purse starts again from zero. */
  robbed: Record<number, number>;
  /** The UTC day of the last bot raid check and the raids on you that day, for the daily cap (rules/raid.ts). */
  raidDay?: number; raided?: number;
}

export const PACK_SLOTS = 32;
export const STACK = 999;

export const paths: Record<Path, { name: string; blurb: string; gear: Loadout; preset: Preset }> = {
  blade: { name: 'Blade', blurb: 'Sword and round shield. Steady and hard to kill.', preset: 'blade',
    gear: { weapon: 'sword@1', shield: 'round@1', armor: 'leather@1', charm: null } },
  bow: { name: 'Bow', blurb: 'Repeating bow and buckler. Shoots blades before they close.', preset: 'bow',
    gear: { weapon: 'bow@1', shield: 'buckler@1', armor: 'leather@1', charm: null } },
  staff: { name: 'Staff', blurb: 'Ember spells that burn through half of any armor.', preset: 'staff',
    gear: { weapon: 'staff@1', shield: null, armor: 'robes@1', charm: null } }
};

export const presets: Record<Preset, { name: string; split: Partial<Record<StatKey, number>> }> = {
  blade: { name: 'Blade', split: { a: .35, s: .35, d: .3 } },
  tank: { name: 'Tank', split: { a: .3, s: .25, d: .45 } },
  bow: { name: 'Archer', split: { a: .35, r: .35, d: .3 } },
  staff: { name: 'Mage', split: { a: .35, m: .35, d: .3 } }
};

const ones = (): Stats => ({ a: 1, s: 1, d: 1, r: 1, m: 1 });
const statKeys = Object.keys(ones()) as StatKey[];

export function newShade(name: string, path: Path, now: number, seed: number, appearance: Appearance = defaultAppearance): Shade {
  return {
    v: 1, name, path, created: now, seed, rng: seed, level: 1, xp: 0, totalXp: 0,
    stats: ones(), unspent: pointsAt(1), pointBudget: 1, auto: null, purse: 25,
    appearance: { ...appearance }, equip: { weapon: null, armor: null, head: null, shield: null, charm: null }, pack: {}, hunt: null, carry: 0, lastSeen: now,
    location: 'temple', shop: { day: -1, stock: {} }, log: [{ at: now, kind: 'info', text: `${name} wakes on the black sand of Lanternfall.` }],
    kills: 0, earned: 0, apprenticeship: true, seen: { items: {} }
  };
}

export const combatOf = (shade: Shade): Combatant => ({
  ...combatant(shade.level, shade.stats, shade.equip, undefined, activeBook(shade.book, shade.stats.m)),
  steady: steadiness(effectiveStats(shade.stats, shade.equip.charm), shade.level)
});

/** Makes `shade`, which the running game holds on to, match `next`, dropping the fields `next` no longer has. */
export function copyShade(shade: Shade, next: Shade) {
  for (const key of Object.keys(shade)) if (!(key in next)) delete (shade as Partial<Shade>)[key as keyof Shade];
  Object.assign(shade, next);
}

export function note(shade: Shade, at: number, kind: LogKind, text: string, itemKey?: string) {
  shade.log.unshift(itemKey ? { at, kind, text, itemKey } : { at, kind, text });
  if (shade.log.length > 40) shade.log.length = 40;
}

/** Identical items share a slot, up to STACK of them. */
export function slotsUsed(pack: Record<string, number>): number {
  let used = 0;
  for (const qty of Object.values(pack)) used += Math.ceil(qty / STACK);
  return used;
}

/** Whether qty more of an item fit in the pack. */
export function fits(pack: Record<string, number>, key: string, qty = 1): boolean {
  const have = pack[key] ?? 0;
  const more = Math.ceil((have + qty) / STACK) - Math.ceil(have / STACK);
  return more <= 0 || slotsUsed(pack) + more <= PACK_SLOTS;
}

/** Whether an exchange may leave the Pack as `after`. One that already runs over must not grow, and may stay as it is. */
export const holds = (before: Record<string, number>, after: Record<string, number>) =>
  slotsUsed(after) <= Math.max(PACK_SLOTS, slotsUsed(before));

export function addItem(pack: Record<string, number>, key: string, qty = 1) {
  pack[key] = (pack[key] ?? 0) + qty;
}

export function removeItem(pack: Record<string, number>, key: string, qty = 1): boolean {
  if ((pack[key] ?? 0) < qty) return false;
  pack[key]! -= qty;
  if (pack[key] === 0) delete pack[key];
  return true;
}

const wornCopies = (shade: Shade, key: string) => Object.values(shade.equip).filter(k => k === key).length;

/**
 * Forged copies among those in the Pack. A worn copy counts as a forged one first, so putting a piece on
 * and taking it off again leaves it forged.
 */
export const forgedInPack = (shade: Shade, key: string) =>
  Math.max(0, Math.min(shade.pack[key] ?? 0, (shade.forged?.[key] ?? 0) - wornCopies(shade, key)));

/** Sets the forged count, never above the copies the shade still owns. */
export function setForged(shade: Shade, key: string, count: number) {
  const n = Math.min(count, (shade.pack[key] ?? 0) + wornCopies(shade, key));
  if (n > 0) (shade.forged ??= {})[key] = n;
  else if (shade.forged) delete shade.forged[key];
}

/** Call after copies are lost: the count can't outlive them. */
export const trimForged = (shade: Shade, key: string) => setForged(shade, key, shade.forged?.[key] ?? 0);

/** Call before up to `qty` copies leave the Pack: the forged ones go first. Returns how many of them were. */
export function takeForged(shade: Shade, key: string, qty = 1): number {
  const n = Math.min(qty, forgedInPack(shade, key));
  if (n > 0) setForged(shade, key, shade.forged![key]! - n);
  return n;
}

export const addForged = (shade: Shade, key: string) => setForged(shade, key, (shade.forged?.[key] ?? 0) + 1);

/**
 * The anvil and the Rite change an item's key, so a forged copy has to stay forged under the new one.
 * Call before the old copy leaves; true means it was forged, so add the new key with addForged.
 */
export function reworkForged(shade: Shade, key: string, worn: boolean): boolean {
  if (!worn) return takeForged(shade, key) > 0;
  const n = shade.forged?.[key] ?? 0;
  setForged(shade, key, n - 1);
  return n > 0;
}

export const isLocked = (shade: { locked?: string[] }, key: string) => !!shade.locked?.includes(key);

export function setLock(shade: Shade, key: string, on: boolean) {
  const rest = (shade.locked ?? []).filter(k => k !== key);
  shade.locked = on ? [...rest, key] : rest;
}

/**
 * The anvil and the Rite change an item's key, so its lock moves to the new one (none if it broke).
 * Call once the Pack and slots are updated: copies still under the old key stay locked.
 */
export function carryLock(shade: Shade, from: string, to: string | null) {
  if (!isLocked(shade, from)) return;
  if (!shade.pack[from] && !Object.values(shade.equip).includes(from)) setLock(shade, from, false);
  if (to) setLock(shade, to, true);
}

/** Puts on an item from the pack, in its own slot or, for a weapon, as the secondary. Returns an error to show, or null. */
export function equip(shade: Shade, key: string, as?: 'reserve'): string | null {
  const kind = slotOf(key);
  if (!kind || !shade.pack[key]) return 'You do not have that.';
  if (as === 'reserve' && kind !== 'weapon') return 'Only a weapon can be your secondary.';
  const slot: EquipSlot = as ?? kind;
  const need = requirement(key)!;
  if (shade.stats[need.stat] < need.minimum) return `Needs ${need.label}.`;
  if (slot === 'shield') {
    const clash = [shade.equip.weapon, shade.equip.reserve ?? null].find(w => !shieldAllowed(w, key));
    if (clash !== undefined) return twoHanded(clash) ? `Your ${clash === shade.equip.weapon ? 'weapon' : 'secondary'} needs both hands.` : 'A ranged weapon can only share its offhand with a buckler. Magic weapons allow a buckler or codex.';
  }
  if (slot === 'reserve' && shade.equip.shield && !shieldAllowed(key, shade.equip.shield)) {
    return twoHanded(key) ? 'It needs both hands, and your offhand is occupied.' : 'A ranged weapon can only share its offhand with a buckler. Magic weapons allow a buckler or codex.';
  }
  const out: string[] = [];
  const old = shade.equip[slot] ?? null;
  if (old) out.push(old);
  const shield = shade.equip.shield;
  const dropShield = slot === 'weapon' && !!shield && !shieldAllowed(key, shield);
  if (dropShield) out.push(shield!);
  // Try the exchange first: taking the last of a stack frees its slot.
  const after = { ...shade.pack };
  removeItem(after, key);
  for (const k of out) addItem(after, k);
  if (!holds(shade.pack, after)) return 'Your pack is full.';
  removeItem(shade.pack, key);
  for (const k of out) addItem(shade.pack, k);
  shade.equip[slot] = key;
  if (dropShield) shade.equip.shield = null;
  return null;
}

/** Trades the main weapon and the secondary. */
export function swapWeapons(shade: Shade): string | null {
  const { weapon, reserve = null, shield } = shade.equip;
  if (!reserve) return 'You carry no secondary weapon.';
  if (shield && !shieldAllowed(reserve, shield)) return 'Your offhand does not fit beside that weapon.';
  shade.equip.weapon = reserve;
  shade.equip.reserve = weapon;
  return null;
}

/** Preserve owned gear when loading a legacy save or refunding its stat points. */
export function stowUnqualified(shade: Shade) {
  for (const slot of Object.keys(shade.equip) as EquipSlot[]) {
    const key = shade.equip[slot];
    const need = key && requirement(key);
    if (key && need && shade.stats[need.stat] < need.minimum) {
      addItem(shade.pack, key);
      shade.equip[slot] = null;
    }
  }
}

/** Reprice legacy training proportionally. Ties follow the Shade sheet stat order. */
export function restoreTraining(shade: Shade): boolean {
  if (shade.pointBudget === 1) return false;
  const budget = pointsAt(shade.level);
  const spent = statKeys.reduce((sum, key) => sum + shade.stats[key] - 1, 0);
  const previous = spent + shade.unspent;
  const changed = previous > budget && spent > 0;
  if (changed) {
    const shares = statKeys.map(key => {
      const exact = (shade.stats[key] - 1) * budget / previous;
      const whole = Math.floor(exact);
      shade.stats[key] = 1 + whole;
      return { key, remainder: exact - whole };
    }).sort((a, b) => b.remainder - a.remainder);
    const assigned = statKeys.reduce((sum, key) => sum + shade.stats[key] - 1, 0);
    const target = Math.round(spent * budget / previous);
    for (const { key } of shares.slice(0, target - assigned)) shade.stats[key]++;
  }
  shade.unspent = budget - statKeys.reduce((sum, key) => sum + shade.stats[key] - 1, 0);
  shade.pointBudget = 1;
  shade.freeRebuild = true;
  if (shade.wager) {
    shade.purse += shade.wager.stake;
    shade.wager = null;
    note(shade, shade.lastSeen, 'info', 'The Cinder Pit returned your open stake when its fighters were retrained.');
  }
  return changed;
}

export function refundTraining(shade: Shade) {
  shade.stats = ones();
  shade.unspent = pointsAt(shade.level);
  stowUnqualified(shade);
}

function twoHanded(key: string | null): boolean {
  const it = key ? item(key) : null;
  return !!it && it.kind === 'weapon' && !!it.def.twoHanded;
}

export function unequip(shade: Shade, slot: EquipSlot): string | null {
  const key = shade.equip[slot];
  if (!key) return null;
  if (!fits(shade.pack, key)) return 'Your pack is full.';
  addItem(shade.pack, key);
  shade.equip[slot] = null;
  return null;
}

export function allocate(shade: Shade, stat: StatKey, n: number): number {
  const amount = Math.max(0, Math.min(n, shade.unspent, MAX_STAT - shade.stats[stat]));
  shade.stats[stat] += amount;
  shade.unspent -= amount;
  return amount;
}

/** A preset button. A new shade's first pick also becomes how later points are spent. */
export function choosePreset(shade: Shade, preset: Preset): boolean {
  const first = !!shade.apprenticeship && !shade.autoSet && !shade.auto;
  spendByPreset(shade, preset);
  if (first) { shade.auto = preset; shade.autoSet = true; }
  return first;
}

/** Spends points one at a time on whichever stat is furthest below the preset's split. */
export function spendByPreset(shade: Shade, preset: Preset) {
  const split = presets[preset].split;
  const keys = Object.keys(split) as StatKey[];
  while (shade.unspent > 0) {
    const spent = keys.reduce((sum, k) => sum + shade.stats[k] - 1, 0) + 1;
    let best: StatKey | null = null, gap = -Infinity;
    for (const k of keys) {
      if (shade.stats[k] >= MAX_STAT) continue;
      const g = split[k]! * spent - (shade.stats[k] - 1);
      if (g > gap) { gap = g; best = k; }
    }
    if (!best) {
      const rest = (['a', 's', 'd', 'r', 'm'] as StatKey[]).find(k => shade.stats[k] < MAX_STAT);
      if (!rest) return;
      best = rest;
    }
    shade.stats[best]++;
    shade.unspent--;
  }
}
