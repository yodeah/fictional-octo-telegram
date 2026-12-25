// What each named unique's signature effect (rules/signatures.ts) is worth, in both combat models.
// For every unique weapon a sample shade is built at the level its metal belongs to (the path that
// fits the weapon, its weapon stat raised to the unique's need), then:
//   hunt   XP an hour against the local enemies near that level, with the signature against the
//          same unique without it, and the unique against a common weapon of its base and metal;
//   arena  a mirror: the shade with the signature against the same shade without it, sides swapped
//          every other bout; how often the signature fires and how much of the damage it adds.
//   node tools/signatures.ts [bouts] [unique ...]
// Seeded: a number changes only when the sim, the data or the rules do. tests/signatures.test.ts
// keeps every signature inside its band.
import { createRequire } from 'node:module';
import { shadeFighter, type LineupSlot } from '../src/rules/build.ts';
import { combatant, type Combatant } from '../src/rules/combat.ts';
import { maxHP } from '../src/rules/curve.ts';
import { enemies, enemyCombatant } from '../src/rules/enemies.ts';
import { huntInfo } from '../src/rules/farm.ts';
import { item, weapons } from '../src/rules/gear.ts';
import { activeBook } from '../src/rules/magic.ts';
import { sampleFor } from '../src/rules/signatureDemo.ts';
import { signatures } from '../src/rules/signatures.ts';
import { uniques } from '../src/rules/uniques.ts';

const load = createRequire(import.meta.url);
const { createBattle, step } = load('../public/engine/sim.js');
const DT = 1 / 60, LIMIT = 150;

/** Every unique weapon that has a signature, with the key it drops as. */
export const signatureWeapons = uniques.map(u => u.key).filter(k => Object.hasOwn(signatures, k.split('@')[0]!));

const withoutSig = (c: Combatant): Combatant => { const { sig: _sig, ...rest } = c; return rest; };

export interface HuntRow { key: string; foes: string[]; sigGain: number; overCommon: number; obolGain: number }

/** XP an hour with the signature over without it, and the unique over a common weapon of its base. */
export function huntValue(key: string): HuntRow {
  const shade = sampleFor(key), it = item(key)!;
  const level = shade.level, book = activeBook(shade.book, shade.stats.m);
  const me = combatant(level, shade.stats, shade.equip, maxHP(level), book);
  const base = it.kind === 'weapon' ? it.def.base! : '';
  const common = combatant(level, shade.stats, { ...shade.equip, weapon: `${base}@${it.kind === 'weapon' ? it.tier : 1}` }, maxHP(level), book);
  const foes = enemies.filter(e => Math.abs(e.level - level) <= 12 && e.id !== 'shade').slice(0, 4);
  let sig = 0, over = 0, obols = 0;
  for (const e of foes) {
    const foe = enemyCombatant(e);
    const on = huntInfo(me, e, foe), off = huntInfo(withoutSig(me), e, foe), plain = huntInfo(common, e, foe);
    sig += on.xpPerHour / off.xpPerHour;
    over += on.xpPerHour / plain.xpPerHour;
    obols += on.goldPerHour / off.goldPerHour;
  }
  return { key, foes: foes.map(e => e.id), sigGain: sig / foes.length, overCommon: over / foes.length, obolGain: obols / foes.length };
}

export interface ArenaRow { key: string; winRate: number; fires: number; dotShare: number; seconds: number; draws: number }

function entries(key: string) {
  const shade = sampleFor(key);
  const a = shadeFighter({ ...shade, name: 'A' }).entry;
  const b = shadeFighter({ ...shade, name: 'B' }).entry;
  delete b.stats.sig;
  return { a, b };
}

/** The signature's wielder against the same shade without it. */
export function arenaValue(key: string, bouts = 16): ArenaRow {
  const { a, b } = entries(key);
  let wins = 0, decided = 0, fires = 0, dot = 0, dealt = 0, time = 0, draws = 0;
  for (let k = 0; k < bouts; k++) {
    const swap = k % 2 === 1, me = swap ? 1 : 0;
    const slots: LineupSlot[] = swap
      ? [{ entry: b, team: 0, name: 'B' }, { entry: a, team: 1, name: 'A' }]
      : [{ entry: a, team: 0, name: 'A' }, { entry: b, team: 1, name: 'B' }];
    const duel = createBattle(slots, 9100 + k * 37, 'temple');
    while (duel.winner === null && duel.time < LIMIT) {
      step(duel, DT);
      for (const e of duel.events) {
        if (e.type === 'signature' && e.who === me) fires++;
        if (e.type === 'dot' && e.by === me) dot += e.damage;
      }
      duel.events.length = 0;
    }
    dealt += duel.fighters[me].dealt;
    time += duel.time;
    if (duel.winner === null) { draws++; continue; }
    decided++;
    if (duel.winner === me) wins++;
  }
  return { key, winRate: decided ? wins / decided : .5, fires: fires / bouts, dotShare: dealt ? dot / dealt : 0, seconds: time / bouts, draws: draws / bouts };
}

const pct = (x: number) => (100 * x).toFixed(0).padStart(3) + '%';
const gain = (x: number) => ((x - 1) * 100 >= 0 ? '+' : '') + ((x - 1) * 100).toFixed(0) + '%';

if (import.meta.main) {
  const [boutsText, ...only] = process.argv.slice(2);
  const bouts = Number(boutsText) || 16;
  const list = only.length ? signatureWeapons.filter(k => only.some(o => k.startsWith(o))) : signatureWeapons;
  const started = Date.now();
  console.log(`Signatures: hunt XP/h with the signature over without it, and over a common weapon of the same base and metal;`);
  console.log(`arena mirror (${bouts} bouts) against the same shade without it.`);
  console.log('unique            kind        hunt sig  vs common  obols   mirror win  fires/bout  dot share  bout');
  for (const key of list) {
    const h = huntValue(key), a = arenaValue(key, bouts), s = signatures[key.split('@')[0]!]!.sim;
    console.log(`${key.padEnd(17)} ${s.kind.padEnd(11)} ${gain(h.sigGain).padStart(8)} ${gain(h.overCommon).padStart(10)} ${gain(h.obolGain).padStart(6)}   ${pct(a.winRate).padStart(10)} ${a.fires.toFixed(1).padStart(11)} ${pct(a.dotShare).padStart(10)} ${a.seconds.toFixed(0).padStart(4)} s`);
  }
  console.log(`${((Date.now() - started) / 1000).toFixed(1)} s`);
}

export { sampleFor, weapons };
