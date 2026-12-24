// Combat numbers from stats and gear (plan §3.5–3.8). Idle fights use these formulas directly; the
// arena sim takes the same numbers once fights can be watched.

import { grimoires, type Book } from './magic.ts';
import { maxHP } from './curve.ts';
import { signatureOf, type HuntSignature } from './signatures.ts';
import { accBonus, armorMul, enchants, gemBonus, HOOD, item, offhandSpell, PLUS_POWER, powerBonus, styleStat, type StatKey, type Style } from './gear.ts';

export type Stats = Record<StatKey, number>;
/** reserve is the secondary weapon: carried on the back, drawn when it suits the fight better. */
export interface Loadout { weapon: string | null; shield: string | null; armor: string | null; charm: string | null; reserve?: string | null; head?: string | null }

export interface Combatant {
  hp: number;
  style: Style;
  ar: number;      // accuracy rating
  dr: number;      // evasion rating
  armor: number;
  incoming: number;  // idle spellbook protection
  base: number;    // average roll before the hit roll and armor
  maxHit: number;
  cycle: number;   // seconds per swing, cast or shot
  taken: Record<Style, number>;
  /** Wearing the Gaoler's hood, which counts against a Slayer task. */
  hood?: boolean;
  /** The same fighter holding the secondary weapon, when one is carried. */
  alt?: Combatant;
  /** The held weapon's signature effect (rules/signatures.ts), as the hunt counts it. */
  sig?: HuntSignature;
  /** How much faster than a stat-less shade this fighter heals between hunt kills (Defence). */
  mend?: number;
  /** How far Defence holds this fighter's footing on risky hunts, 0 to 1 (shades only). */
  steady?: number;
}

/** Each point of Defence heals this much faster between hunt kills. */
export const DEF_MEND = .02;

/** Trained Defence worth this share of the level is full steadiness, and more adds none. */
export const STEADY_DEFENCE = .5;
/** The point of Defence every shade starts with does not count, so an untrained shade has none. */
export const steadiness = (stats: Pick<Stats, 'd'>, level: number) => Math.min(1, (stats.d - 1) / (level * STEADY_DEFENCE));

/** Seconds an idle kill loses when the shade draws the secondary weapon. */
export const SWAP_SECONDS = .6;

const CRIT = 1 + .09 * .28;
const FISTS = { style: 'melee' as Style, damage: 6, windup: .25, recover: .35 };
const ACTIVE = .1;
const neutral: Record<Style, number> = { melee: 1, ranged: 1, magic: 1 };

/** plus is the weapon's Workshop reinforcement (+0 to +9). */
export const powerMul = (stat: number, tier: number, plus = 0) => (1 + (stat - 1) / 40) * (1 + powerBonus(tier) + PLUS_POWER * plus);

/** Stats with the charm's bonus, each capped at 99 + charm. */
export function effectiveStats(stats: Stats, charm: string | null): Stats {
  const out = { ...stats };
  const c = charm ? item(charm) : null;
  if (c && c.kind === 'charm' && c.relic) for (const [k, n] of Object.entries(c.relic.bonus) as [StatKey, number][]) out[k] += n;
  else if (c && c.kind === 'charm') out[c.stat] += c.amount;
  return out;
}

export function attackRating(stats: Stats, tier: number, magicAttack = 0) {
  return (stats.a + 8) * (1 + accBonus(tier)) + magicAttack;
}

export function combatant(level: number, baseStats: Stats, loadout: Loadout, hp = maxHP(level), book: Book = 'ember'): Combatant {
  const stats = effectiveStats(baseStats, loadout.charm);
  const w = loadout.weapon ? item(loadout.weapon) : null;
  const weapon = w && w.kind === 'weapon' ? w : null;
  const def = weapon ? weapon.def : FISTS;
  const wTier = weapon ? weapon.tier : 1;
  const a = loadout.armor ? item(loadout.armor) : null;
  const armor = a && a.kind === 'armor' ? a : null;
  const s = loadout.shield ? item(loadout.shield) : null;
  const shield = s && s.kind === 'shield' ? s : null;
  const helm = headOf(loadout);

  const style = def.style;
  const bound = weapon?.enchant ? enchants[weapon.enchant] : null;
  const damage = style === 'magic' ? grimoires[book].damage : def.damage;
  const stylePower = (armor && armor.def.style === style ? armor.def.power : 1) * (helm && helm.def.style === style ? helm.def.power : 1);
  const mul = powerMul(stats[styleStat[style]], wTier, weapon?.plus) * stylePower * (1 + (weapon?.def.magicDamage ?? 0) / 100)
    * (1 + (bound?.power ?? 0) + gemBonus(weapon).power) * (style === 'magic' && shield ? 1 + offhandSpell(shield.def, shield.tier) / 100 : 1);
  const armorValue = (armor ? armor.def.defense * armorMul(armor.tier) : 0)
    + (shield ? shield.def.defense * armorMul(shield.tier) : 0) + (helm ? helm.def.defense * armorMul(helm.tier) : 0) + .4 * stats.d;
  const r = loadout.reserve ? item(loadout.reserve) : null;
  const alt = r && r.kind === 'weapon' ? combatant(level, baseStats, { ...loadout, weapon: loadout.reserve!, reserve: null }, hp, book) : undefined;
  const sig = signatureOf(weapon?.type)?.hunt;
  return {
    ...(alt ? { alt } : null),
    ...(sig ? { sig } : null),
    hp,
    mend: 1 + DEF_MEND * stats.d,
    style,
    ar: attackRating(stats, wTier, weapon?.def.magicAttack) * (1 + (bound?.accuracy ?? 0) + gemBonus(weapon).accuracy),
    ...(loadout.charm === HOOD ? { hood: true } : null),
    dr: (stats.d + 8) * (1 + (armor ? armor.def.evasion : 0) + (helm ? helm.def.evasion : 0)),
    armor: armorValue,
    incoming: style === 'magic' ? grimoires[book].incoming : 1,
    base: (damage + 2) * mul,
    maxHit: Math.round((damage + 4) * mul),
    cycle: def.windup + ACTIVE + def.recover,
    taken: armor ? armor.def.taken : neutral
  };
}

/** The hat or helm in a loadout's head slot. */
export function headOf(loadout: Loadout) {
  const h = loadout.head ? item(loadout.head) : null;
  return h && h.kind === 'head' ? h : null;
}

/** Chance that a blow lands cleanly; equal ratings give 75%. */
export function hitChance(ar: number, dr: number): number {
  return Math.min(.97, Math.max(.05, 1 / (1 + (dr / ar) ** 1.5 / 3)));
}

/** Share of each blow that gets through armor; magic halves the armor it meets. */
export function throughArmor(armor: number, style: Style, pierce = false): number {
  return 100 / (100 + (style === 'magic' || pierce ? armor / 2 : armor));
}

/** Average damage of one swing, counting glances (25%, or a signature's share) and criticals. */
export function swing(att: Combatant, def: Combatant): number {
  const p = hitChance(att.ar, def.dr), sig = att.sig;
  const crit = sig?.crit ? 1 + (.09 + sig.crit) * .28 : CRIT;
  return att.base * (p + (sig?.glance ?? .25) * (1 - p)) * throughArmor(def.armor, att.style, sig?.pierce) * def.taken[att.style] * def.incoming * crit
    * (sig?.power ?? 1) * executeMul(sig);
}

/** An execute bonus as an average over the fight: the last `below` of its life falls `bonus` times faster. */
export function executeMul(sig?: HuntSignature): number {
  const e = sig?.execute;
  return e ? 1 / (1 - e.below + e.below / e.bonus) : 1;
}

/** Share of a fight spent swinging. A blade chasing a shooter or caster swings less. */
export function engage(att: Combatant, def: Combatant): number {
  return att.style === 'melee' && def.style !== 'melee' ? .42 : .5;
}

export function dps(att: Combatant, def: Combatant): number {
  return swing(att, def) / att.cycle * engage(att, def);
}

/** Which weapon a fighter fights this foe with: the secondary when it deals more damage. */
export function bestArm(me: Combatant, foe: Combatant): Combatant {
  return me.alt && dps(me.alt, foe) > dps(me, foe) ? me.alt : me;
}

/** Combat level: a second or third damage stat counts half. */
export function combatLevel(stats: Stats): number {
  const top = Math.max(stats.s, stats.r, stats.m);
  const off = stats.s + stats.r + stats.m - top;
  return Math.max(1, Math.floor((stats.a + stats.d + top + off / 2) / 3));
}

export function weaponStyle(key: string | null): Style {
  const w = key ? item(key) : null;
  return w && w.kind === 'weapon' ? w.def.style : 'melee';
}
