// Turns a shade or an enemy into an arena fighter (plan §3.9). The numbers are the same
// ones the idle hunt uses (combat.ts); the sim's optional stats block carries them into a bout.
// Pure data: no DOM, and nothing here changes the shade.

import { defaultAppearance, skinTones, hairColors, type Appearance } from './appearance.ts';
import { activeBook, grimoires, manaCapacity } from './magic.ts';
import { attackRating, effectiveStats, headOf, powerMul, type Loadout, type Stats } from './combat.ts';
import { maxHP, pointsAt } from './curve.ts';
import { enemyHP, enemyStats, enemyTier, type Enemy } from './enemies.ts';
import { armorMul, enchants, gemBonus, item, offhandSpell, requirement, styleStat, tierForLevel, weapons, type Style } from './gear.ts';
import { dashCharges, milestone, unlockedMilestones, type MilestoneId } from './milestones.ts';
import { signatureOf, type SimSignature } from './signatures.ts';
import { newShade, paths, spendByPreset, type Path, type Shade } from './shade.ts';

/** The stats block engine/sim.js reads (see createFighter there). */
export interface SimStats {
  hp: number;
  mana: number;
  ar: number;
  dr: number;
  d: number;
  armor: number;
  shield: number;
  power: Record<Style, number>;
  stance: Record<Style, number>;
  /** Trained RPG techniques. An absent list keeps scripted NPC and Fight Sim behavior. */
  milestones?: Partial<Record<MilestoneId, string>>;
  /** The main weapon's signature effect (rules/signatures.ts). */
  sig?: SimSignature;
  /** Damage, accuracy and signature while the secondary weapon is drawn, when it differs from the main one. */
  reserve?: { power: Record<Style, number>; ar: number; sig?: SimSignature };
}

export type EnemyLook = 'tollkeeper' | 'lurker' | 'husk' | 'banshee' | 'gaoler';

/** A sim lineup entry's fighter: a kit, its gear and the stats block. */
export interface SimEntry {
  kit: string;
  weapon: string;
  reserve: string;
  weaponTier?: number;
  reserveTier?: number;
  weaponLook?: string | undefined;
  reserveLook?: string | undefined;
  enemyLook?: EnemyLook | undefined;
  shield: string;
  armor: string;
  appearance?: { skin: string; hair: Appearance['hair']; color: string; gender: Appearance['gender']; bare: boolean; unarmed: boolean; helm?: string };
  spells?: string[];
  /** The side's blessing for this bout (rules/boons.ts), when it has one. */
  boon?: string | undefined;
  stats: SimStats;
  /** Dash, roll or blink charges; the Fight Sim's own kits leave it out and keep 2. */
  charges?: number;
}

export interface SimFighter { name: string; entry: SimEntry }
export interface LineupSlot { entry: SimEntry; team: number; name: string }

// Only the two painted champions are drawn at full detail, so every RPG fighter wears one of their
// bodies: the murmillo for a blade, the archer for a bow or a staff.
const body: Record<Style, string> = { melee: 'murmillo', ranged: 'sagittarius', magic: 'sagittarius' };
// Staff enemies keep the spellbook of the kit they are drawn from (engine/data.js kits).
export const spellbooks: Record<string, string[]> = {
  emberpriest: grimoires.ember.spells,
  frostmage: grimoires.frost.spells,
  stormmage: grimoires.storm.spells,
  bloodmage: ['drain', 'surge', 'pact']
};
// Bare hands: the sim has no fists, so an unarmed fighter swings a sica at half power, about the
// idle rules' 6-damage punch.
const FIST_WEAPON = 'sica', FIST_POWER = .5;

/** Enemies take their charges from their weapon's style:
 *  an archer or a caster has two from level 30, a melee enemy one. The Pit champions are fixed. */
export function enemyCharges(e: Enemy): number {
  if (e.champion) return e.kit === 'sagittarius' ? 3 : 2;
  return 1 + (weapons[e.weapon]!.style !== 'melee' && e.level >= 30 ? 1 : 0);
}

/** A sim fighter for any level, stats and gear. hp defaults to a shade's life at that level. */
export function fighterFrom(name: string, level: number, baseStats: Stats, loadout: Loadout, hp = maxHP(level), spells?: string[], npc?: Enemy): SimFighter {
  const stats = effectiveStats(baseStats, loadout.charm);
  const weapon = weaponOf(loadout.weapon), spare = weaponOf(loadout.reserve ?? null);
  const a = loadout.armor ? item(loadout.armor) : null;
  const armor = a && a.kind === 'armor' ? a : null;
  const s = loadout.shield ? item(loadout.shield) : null;
  const shield = s && s.kind === 'shield' ? s : null;
  const helm = headOf(loadout);
  const spell = shield ? offhandSpell(shield.def, shield.tier) : 0;
  const style: Style = weapon ? weapon.def.style : 'melee';
  const wTier = weapon ? weapon.tier : 1;
  const key = simWeapon(weapon);
  // Without a secondary the backup is the main weapon again, and the fighter never swaps.
  const reserve = spare ? simWeapon(spare) : key;
  const weaponLook = weapon?.def.base ? weapon.type : undefined;
  const reserveLook = spare ? (spare.def.base ? spare.type : undefined) : weaponLook;
  const magic = style === 'magic' || spare?.def.style === 'magic';
  return {
    name,
    entry: {
      kit: body[style],
      weapon: key, reserve, weaponTier: wTier, reserveTier: spare?.tier ?? wTier,
      weaponLook, reserveLook,
      shield: shield ? shield.type : 'none',
      // No armor draws as the champion's own outfit (leather) but adds no armor rating.
      armor: armor ? armor.type : 'leather',
      ...(magic ? { spells: spells ?? spellbooks.emberpriest } : null),
      charges: npc ? enemyCharges(npc) : dashCharges(baseStats),
      stats: {
        hp,
        mana: manaCapacity(stats.m) - 30,
        ar: attackRating(stats, wTier, weapon?.def.magicAttack),
        dr: (stats.d + 8) * (1 + (armor ? armor.def.evasion : 0) + (helm ? helm.def.evasion : 0)),
        d: stats.d,
        armor: (armor ? armor.def.defense * armorMul(armor.tier) : 0) + (helm ? helm.def.defense * armorMul(helm.tier) : 0) + .4 * stats.d,
        shield: shield ? shield.def.defense * armorMul(shield.tier) : 0,
        power: withHelm(powers(stats, weapon, spell), helm),
        stance: { melee: 1 + (stats.s - 1) / 150, ranged: 1 + (stats.r - 1) / 300, magic: 1 },
        ...(npc ? null : { milestones: Object.fromEntries(unlockedMilestones(baseStats).map(id => [id, milestone(id).name])) }),
        ...(signatureOf(weapon?.type) ? { sig: signatureOf(weapon?.type)!.sim } : null),
        ...(spare ? { reserve: { power: withHelm(powers(stats, spare, spell), helm), ar: attackRating(stats, spare.tier, spare.def.magicAttack) * accuracyOf(spare),
          ...(signatureOf(spare.type) ? { sig: signatureOf(spare.type)!.sim } : null) } } : null)
      }
    }
  };
}

type WeaponItem = Extract<NonNullable<ReturnType<typeof item>>, { kind: 'weapon' }>;
function weaponOf(key: string | null): WeaponItem | null {
  const w = key ? item(key) : null;
  return w && w.kind === 'weapon' ? w : null;
}
const accuracyOf = (w: WeaponItem | null) => 1 + (w?.enchant ? enchants[w.enchant].accuracy : 0) + gemBonus(w).accuracy;
const simWeapon = (w: WeaponItem | null) => !w ? FIST_WEAPON : w.def.style === 'magic' ? 'staff' : w.def.base ?? w.type;

/** The arena knows only the armor's style power, so the helm's is folded into the fighter's own. */
function withHelm(power: Record<Style, number>, helm: ReturnType<typeof headOf>) {
  if (helm) power[helm.def.style] *= helm.def.power;
  return power;
}

/** Damage multiplier by style for a fighter holding this weapon (or bare hands). */
function powers(stats: Stats, weapon: WeaponItem | null, offhandMagic = 0): Record<Style, number> {
  const style: Style = weapon ? weapon.def.style : 'melee';
  const power = {} as Record<Style, number>;
  for (const st of ['melee', 'ranged', 'magic'] as Style[]) {
    power[st] = powerMul(stats[styleStat[st]], st === style ? weapon?.tier ?? 1 : 1, st === style ? weapon?.plus : 0) * (weapon ? 1 : st === 'melee' ? FIST_POWER : 1);
  }
  power.magic *= (1 + (weapon?.def.magicDamage ?? 0) / 100) * (1 + offhandMagic / 100);
  // A quest weapon swings as its base in the arena, so its extra damage is carried as power.
  if (weapon?.def.base) power[style] *= weapon.def.damage / weapons[weapon.def.base]!.damage;
  if (weapon?.enchant) power[style] *= 1 + enchants[weapon.enchant].power;
  if (weapon) power[style] *= 1 + gemBonus(weapon).power;
  return power;
}

export function shadeFighter(shade: Shade): SimFighter {
  const fighter = fighterFrom(shade.name, shade.level, shade.stats, shade.equip, undefined, grimoires[activeBook(shade.book, shade.stats.m)].spells);
  const a = shade.appearance ?? defaultAppearance;
  fighter.entry.appearance = { skin: skinTones[a.skin], hair: a.hair, color: hairColors[a.color], gender: a.gender, bare: !shade.equip.armor, unarmed: !shade.equip.weapon,
    ...(headOf(shade.equip) ? { helm: headOf(shade.equip)!.type } : null) };
  return fighter;
}

export const quarryLooks: Partial<Record<string, EnemyLook>> = { lurker: 'lurker', husk: 'husk', banshee: 'banshee', gaoler: 'gaoler' };

/** An enemy fights with the same stats and gear as in the idle formulas. */
export function enemyFighter(e: Enemy): SimFighter {
  const t = enemyTier(e);
  const fighter = fighterFrom(e.name, e.level, enemyStats(e), {
    weapon: `${e.weapon}@${t}`, shield: e.shield ? `${e.shield}@${t}` : null, armor: `${e.armor}@${t}`, charm: null
  }, enemyHP(e), spellbooks[e.kit], e);
  fighter.entry.enemyLook = quarryLooks[e.id];
  return fighter;
}

/** Two fighters as a sim lineup: the first on the left (team 0), the second on the right. */
export const lineup = (a: SimFighter, b: SimFighter): LineupSlot[] =>
  [{ entry: a.entry, team: 0, name: a.name }, { entry: b.entry, team: 1, name: b.name }];

/** Two fighters a side: a1 and a2 on the left (team 0) against b1 and b2 on the right. */
export const lineup2v2 = (a1: SimFighter, a2: SimFighter, b1: SimFighter, b2: SimFighter): LineupSlot[] => [
  { entry: a1.entry, team: 0, name: a1.name }, { entry: a2.entry, team: 0, name: a2.name },
  { entry: b1.entry, team: 1, name: b1.name }, { entry: b2.entry, team: 1, name: b2.name }
];

/** A shade of any level on a path, with points spent by the path's preset and gear at its tier. */
export function sampleShade(name: string, level: number, path: Path, seed = 1): Shade {
  const shade = newShade(name, path, 0, seed);
  shade.equip = { ...paths[path].gear };
  shade.level = level;
  shade.unspent = pointsAt(level);
  spendByPreset(shade, paths[path].preset);
  for (const slot of ['weapon', 'shield', 'armor', 'head'] as const) {
    const key = shade.equip[slot];
    if (!key) continue;
    for (let tier = tierForLevel(level); tier > 1; tier--) {
      const upgrade = key.replace(/@\d$/, `@${tier}`);
      const need = requirement(upgrade);
      if (need && shade.stats[need.stat] >= need.minimum) {
        shade.equip[slot] = upgrade;
        break;
      }
    }
  }
  return shade;
}
