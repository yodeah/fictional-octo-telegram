import { hairColors, skinTones } from './appearance.ts';
import { BOT_COUNT } from './bots.ts';
import { BOONS, CREATURES, DUNGEONS, roomPool } from './catacombs.ts';
import { MAX_LEVEL, MAX_STAT } from './curve.ts';
import { enemyById, zones } from './enemies.ts';
import { armors, item, MAX_TIER, shields, slotOf, statNames, weapons } from './gear.ts';
import { LADDER_SIZE } from './ladder.ts';
import { locationInfo } from './locations.ts';
import { grimoires } from './magic.ts';
import { CANDIDATES } from './pit.ts';
import { paths, presets, type Shade } from './shade.ts';

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function whole(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** A moment in milliseconds. Raids fall between two of them, and energy counts on from there, so it need not be whole. */
function clock(value: unknown): boolean {
  return finite(value) && value <= 8640000000000000;
}

function named(value: unknown, catalog: object): value is string {
  return typeof value === 'string' && Object.hasOwn(catalog, value);
}

function oneOf(value: unknown, choices: string[]): boolean {
  return typeof value === 'string' && choices.includes(value);
}

function counts(data: unknown, minimum: number): boolean {
  return record(data) && Object.entries(data).every(([key, n]) => item(key) !== null && whole(n, minimum));
}

function equipment(value: unknown): boolean {
  if (!record(value) || !['weapon', 'armor', 'shield', 'charm'].every(slot => Object.hasOwn(value, slot))) return false;
  return Object.entries(value).every(([slot, key]) => {
    if (!['weapon', 'reserve', 'armor', 'shield', 'head', 'charm'].includes(slot)) return false;
    return key === null || (typeof key === 'string' && slotOf(key) === (slot === 'reserve' ? 'weapon' : slot));
  });
}

function shop(value: unknown): boolean {
  return record(value) && whole(value.day, -1) && counts(value.stock, 0);
}

function appearance(value: unknown): boolean {
  return value === undefined || (record(value) && named(value.skin, skinTones) && named(value.color, hairColors)
    && oneOf(value.hair, ['Cropped', 'Braided', 'Shaved']) && oneOf(value.gender, ['Man', 'Woman', 'Nonbinary']));
}

function hunt(value: Record<string, unknown>): boolean {
  if (value.location !== undefined && (typeof value.location !== 'string' || !locationInfo(value.location))) return false;
  if (value.hunt !== null) {
    const enemy = typeof value.hunt === 'string' && enemyById(value.hunt);
    if (!enemy || (value.location !== undefined && enemy.zone !== value.location)) return false;
  }
  const task = value.task;
  if (task != null && (!record(task) || typeof task.enemy !== 'string' || !enemyById(task.enemy)
    || !whole(task.total, 1) || !whole(task.left, 1, task.total))) return false;
  const run = value.run;
  return run == null || (record(run) && whole(run.gold) && counts(run.drops, 1));
}

function wager(value: unknown): boolean {
  return value == null || (record(value) && whole(value.n) && whole(value.around, 1, MAX_LEVEL)
    && whole(value.side, 0, 1) && whole(value.stake, 1) && whole(value.payout, value.stake)
    && (value.cands === undefined || whole(value.cands, 1, CANDIDATES)));
}

const kinds = ['fight', 'elite', 'font', 'hoard', 'boss'];

function room(value: unknown, dungeon: 1 | 2 | 3, kind: unknown): boolean {
  if (!record(value) || value.kind !== kind || typeof value.layout !== 'string') return false;
  const map = value.layout.replace(/~$/, '');
  if (kind === 'boss' ? map !== DUNGEONS[dungeon].map + '-gate' : !roomPool(dungeon).includes(map)) return false;
  if (!Array.isArray(value.waves) || !Array.isArray(value.creatures)) return false;
  if (kind === 'font') return value.waves.length === 0 && value.creatures.length === 0;
  if (!value.waves.length || !value.waves.every(wave => Array.isArray(wave) && wave.length > 0
    && wave.every(id => named(id, CREATURES) && id !== 'elite'))) return false;
  const { creatures } = value;
  const flat = value.waves.flat();
  return flat.length === creatures.length && flat.every((id, i) => id === creatures[i]);
}

function champion(value: unknown): boolean {
  if (!record(value) || typeof value.name !== 'string' || !record(value.entry)) return false;
  const { entry } = value;
  if (!oneOf(entry.kit, ['murmillo', 'sagittarius']) || !named(entry.weapon, weapons)
    || !named(entry.reserve, weapons) || (entry.shield !== 'none' && !named(entry.shield, shields))
    || !named(entry.armor, armors)) return false;
  const stats = entry.stats;
  return record(stats) && [stats.hp, stats.mana, stats.ar, stats.dr, stats.d, stats.armor, stats.shield].every(finite)
    && [stats.power, stats.stance].every(values => record(values) && [values.melee, values.ranged, values.magic].every(finite));
}

function delve(value: unknown): boolean {
  if (value == null) return true;
  if (!record(value) || value.v !== 1 || (value.dungeon !== 1 && value.dungeon !== 2 && value.dungeon !== 3)) return false;
  const [min, max] = DUNGEONS[value.dungeon].rooms;
  if (!whole(value.length, min, max) || !whole(value.room, 0, value.length) || !whole(value.level, 1, MAX_LEVEL)
    || !whole(value.seed) || !whole(value.maxHp, 1) || !whole(value.hp, 0, value.maxHp)
    || !whole(value.dry) || !whole(value.xp) || !whole(value.gold) || !whole(value.kills) || !finite(value.time)) return false;
  if (!Array.isArray(value.path) || value.path.length !== value.room || !value.path.every(kind => kinds.includes(kind))) return false;
  if (!Array.isArray(value.boons) || !value.boons.every(b => record(b) && named(b.id, BOONS) && whole(b.rank, 0, 2))) return false;
  if (!champion(value.champion) || !oneOf(value.phase, ['doors', 'fight', 'boon', 'over'])) return false;
  if (value.phase === 'over' && !oneOf(value.end, ['fell', 'cleared', 'left'])) return false;
  if (value.phase !== 'over' && (value.end !== undefined || value.paid !== undefined || value.hp === 0)) return false;
  if (value.phase === 'fight' && value.path.at(-1) === 'font') return false;
  if (value.room === 0) return value.door === null && (value.phase === 'doors' || value.end === 'left');
  return room(value.door, value.dungeon, value.path.at(-1));
}

function gathering(value: unknown): boolean {
  return value == null || (record(value) && whole(value.tier, 1, MAX_TIER) && clock(value.started)
    && (value.nextAt === undefined || clock(value.nextAt)) && (value.pending === undefined || whole(value.pending))
    && (value.struck === undefined || whole(value.struck)));
}

function workshop(value: Record<string, unknown>): boolean {
  if (!gathering(value.mine) || !gathering(value.creel)) return false;
  if (value.forge === undefined) return true;
  return Array.isArray(value.forge) && value.forge.every(order => record(order) && typeof order.type === 'string'
    && whole(order.tier, 1, MAX_TIER) && item(`${order.type}@${order.tier}`) !== null
    && whole(order.qty, 1) && whole(order.made, 0, order.qty - 1) && whole(order.cost, 1)
    && clock(order.started) && whole(order.ms, 1) && (order.nextAt === undefined || clock(order.nextAt)));
}

function raid(value: unknown): boolean {
  return record(value) && clock(value.at) && typeof value.bot === 'string' && finite(value.cl)
    && typeof value.won === 'boolean' && typeof value.draw === 'boolean' && Number.isSafeInteger(value.gold)
    && whole(value.infamy) && whole(value.seed) && typeof value.map === 'string' && !!locationInfo(value.map)
    && Array.isArray(value.slots) && value.slots.length === 2
    && value.slots.every(slot => champion(slot) && whole(slot.team, 0, 1));
}

function gloam(value: Record<string, unknown>): boolean {
  if (value.sworn !== undefined && !whole(value.sworn, 0, BOT_COUNT - 1)) return false;
  if (![value.ladder1v1, value.ladder2v2].every(rank => rank === undefined || whole(rank, 1, LADDER_SIZE))) return false;
  if (value.raids !== undefined && (!Array.isArray(value.raids) || !value.raids.every(raid))) return false;
  const { pk } = value;
  if (pk === undefined) return true;
  if (!record(pk) || !record(pk.robbed) || !Object.values(pk.robbed).every(clock)) return false;
  if (pk.energy !== undefined && (!whole(pk.energy) || !clock(pk.energyAt))) return false;
  return [pk.n, pk.won, pk.lost, pk.taken].every(n => whole(n)) && typeof pk.attacked === 'boolean'
    && clock(pk.markedUntil) && (pk.grudges === undefined || whole(pk.grudges));
}

function catacombs(value: unknown): boolean {
  return value === undefined || (record(value) && whole(value.runs) && Array.isArray(value.cleared)
    && value.cleared.every(id => whole(id, 1, 3)) && Array.isArray(value.best)
    && value.best.length === 3 && value.best.every(n => whole(n))
    && (value.waiting === undefined || (record(value.waiting) && Object.values(value.waiting).every(n => whole(n, 1)))));
}

function optionalFields(value: Record<string, unknown>): boolean {
  const amounts = ['miningXp', 'smithingXp', 'fishingXp', 'cookingXp', 'slayerXp', 'slayerPoints',
    'streak', 'infamy', 'vault', 'shore', 'huntStartKills', 'forgeKills', 'crossingChapter', 'crossingTries'];
  if (!amounts.every(key => value[key] === undefined || whole(value[key]))) return false;
  if (value.book !== undefined && !named(value.book, grimoires)) return false;
  if (![value.rations, value.fed].every(tier => tier == null || whole(tier, 1, MAX_TIER))) return false;
  if (value.forged !== undefined && !counts(value.forged, 1)) return false;
  if (value.locked !== undefined && (!Array.isArray(value.locked) || !value.locked.every(key => typeof key === 'string' && item(key)))) return false;
  if (value.quests !== undefined && (!Array.isArray(value.quests) || !value.quests.every(id => typeof id === 'string'))) return false;
  const { pit } = value;
  if (pit !== undefined && (!record(pit) || !['n', 'bouts', 'won', 'staked', 'returned', 'best']
    .every(key => whole(pit[key])))) return false;
  return workshop(value) && gloam(value) && catacombs(value.catacombs);
}

/** Required v1 fields and the references used by restoration, catch-up and active bouts. */
export function isShade(value: unknown): value is Shade {
  if (!record(value) || value.v !== 1 || typeof value.name !== 'string' || !named(value.path, paths)) return false;
  if (!whole(value.level, 1, MAX_LEVEL) || !whole(value.seed, -2147483648) || !whole(value.rng, -2147483648)
    || ![value.xp, value.totalXp, value.unspent, value.kills, value.earned, value.purse].every(n => whole(n))) return false;
  if (!clock(value.created) || !clock(value.lastSeen) || !finite(value.carry)) return false;
  if (value.auto !== null && !named(value.auto, presets)) return false;
  if (value.pointBudget !== undefined && value.pointBudget !== 1) return false;
  const stats = value.stats;
  if (!record(stats) || !Object.keys(statNames).every(key => whole(stats[key], 1, MAX_STAT))) return false;
  if (!equipment(value.equip) || !counts(value.pack, 1) || !shop(value.shop) || !appearance(value.appearance)) return false;
  if (!Array.isArray(value.log) || !value.log.every(entry => record(entry) && finite(entry.at)
    && typeof entry.text === 'string' && typeof entry.kind === 'string'
    && ['drop', 'level', 'rare', 'info', 'sold', 'fall'].includes(entry.kind))) return false;
  if (value.seen !== undefined && (!record(value.seen) || !counts(value.seen.items, 1)
    || (value.seen.errands !== undefined && !Array.isArray(value.seen.errands)))) return false;
  if (value.otherShops !== undefined && (!record(value.otherShops) || !Object.entries(value.otherShops)
    .every(([id, state]) => zones.some(zone => zone.id === id) && shop(state)))) return false;
  return optionalFields(value) && hunt(value) && wager(value.wager) && delve(value.delve);
}
