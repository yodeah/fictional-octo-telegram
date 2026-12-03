// Stages each unique weapon's signature for its item page, as techniqueDemo.ts does for techniques:
// a sample shade at the level the unique's metal belongs to fights an enemy from where it drops (or
// one near that level), and the first seed in which the signature fires is the clip. Also the sample
// shade tools/signatures.ts measures. Pure data: the save is never touched; the sim is passed in.

import { defaultAppearance, skinTones, hairColors, type Appearance } from './appearance.ts';
import { enemyFighter, lineup, sampleShade, shadeFighter, type LineupSlot } from './build.ts';
import { enemies, enemyById, type Enemy } from './enemies.ts';
import { item, requirement, styleStat, type Style } from './gear.ts';
import { hash } from './rng.ts';
import type { Path, Shade } from './shade.ts';
import { signatureOf } from './signatures.ts';
import { uniqueOf } from './uniques.ts';
import { DEMO_MAP, LEAD, TAIL, type DemoSim } from './techniqueDemo.ts';

const STEP = 1 / 60;
const SEEDS = 120;
const SEARCH_LIMIT = 45;
const pathOf: Record<Style, Path> = { melee: 'blade', ranged: 'bow', magic: 'staff' };
/** The level a metal's gear is worn at: about where its zone's enemies stand. */
export const levelOfMetal = [0, 8, 15, 25, 38, 50, 62, 78, 92];

/** A sample shade on the path that fits the weapon, at its metal's level, able to wield it. */
export function sampleFor(key: string, name = 'Shade'): Shade {
  const it = item(key);
  if (!it || it.kind !== 'weapon') throw new Error(`${key} is not a weapon`);
  const style = it.def.style, level = levelOfMetal[it.tier];
  const shade = sampleShade(name, level, pathOf[style]);
  const need = requirement(key)!;
  shade.stats[need.stat] = Math.max(shade.stats[need.stat], need.minimum);
  shade.stats[styleStat[style]] = Math.max(shade.stats[styleStat[style]], need.minimum);
  shade.equip = { ...shade.equip, weapon: key, reserve: null, shield: it.def.twoHanded ? null : shade.equip.shield };
  return shade;
}

/** The enemy the clip is fought against: the one that drops it, else the nearest in level. */
function foeFor(key: string): Enemy {
  const u = uniqueOf(key);
  if (u?.source.from === 'drop') {
    const own = enemyById(u.source.enemy[0]);
    if (own) return own;
  }
  const level = levelOfMetal[item(key)?.kind === 'weapon' ? (item(key) as { tier: number }).tier : 1];
  return enemies.filter(e => e.id !== 'shade').reduce((a, b) => Math.abs(b.level - level) < Math.abs(a.level - level) ? b : a);
}

/** The two fighters of a signature's clip, with the shade wearing this appearance. */
export function signatureSlots(key: string, appearance: Appearance = defaultAppearance, name = 'Your shade'): LineupSlot[] {
  const me = shadeFighter(sampleFor(key, name));
  me.entry.appearance = { skin: skinTones[appearance.skin], hair: appearance.hair, color: hairColors[appearance.color], gender: appearance.gender, bare: false, unarmed: false };
  return lineup(me, enemyFighter(foeFor(key)));
}

/** Searches the seeds for the first bout where the signature fires, and returns the clip around it. */
export interface SignatureDemo { key: string; seed: number; at: number; start: number; end: number; found: boolean }

export function findSignatureDemo(sim: DemoSim, key: string): SignatureDemo {
  const slots = signatureSlots(key), sig = signatureOf(key)!.sim;
  const base = hash(`signature:${key}`) >>> 0;
  for (let i = 0; i < SEEDS; i++) {
    const seed = (base + i) >>> 0, duel = sim.createBattle(slots, seed, DEMO_MAP);
    while (duel.winner === null && duel.time < SEARCH_LIMIT) {
      sim.step(duel, STEP);
      const hit = duel.events.some(e => e.type === 'signature' && e.who === 0 && e.name === sig.name);
      duel.events.length = 0;
      // An execution ends the bout, so its tail is the fall; others need the bout still going.
      if (hit && (duel.winner === null || sig.kind === 'behead')) {
        return { key, seed, at: duel.time, start: Math.max(0, duel.time - LEAD), end: duel.time + TAIL, found: true };
      }
    }
  }
  return { key, seed: base, at: LEAD, start: 0, end: LEAD + TAIL, found: false };
}

/** The enemy a signature's clip is fought against. */
export const signatureFoe = (key: string) => foeFor(key).name;
