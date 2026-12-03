// Balance lab for the arena sim: small, seeded experiments that answer one question each.
//   node tools/fight-lab.js range [weapon ...]      damage by distance for a weapon held still
//   node tools/fight-lab.js duel <a> <b> [bouts]    one weapon against another, sides swapped
//   node tools/fight-lab.js matrix [bouts]          every melee weapon against every other
//   node tools/fight-lab.js charges [bouts]         dash charges 1/2/3 on an archer, mage and fencer
//   node tools/fight-lab.js shooters [bouts]        each ranged weapon on the archer champion against every blade
// Everything is seeded, so a number changes only when the sim or the data does. Also required by
// idle/tests/fight-lab.test.ts, which pins the ranges the weapon design rests on.

const { weapons } = require('../idle/public/engine/data.js');
const { createBattle, step } = require('../idle/public/engine/sim.js');

const DT = 1 / 60;
let nextSeed = 1;

/** A lineup entry on the murmillo body with the named weapon and no swap, shield or armor value. */
const entry = (weapon, extra = {}) => ({ kit: 'murmillo', weapon, reserve: weapon, shield: 'none', armor: 'leather', ...extra });

function run(a, b, seed = nextSeed++, limit = 150) {
  const duel = createBattle([{ entry: a, team: 0, name: 'A' }, { entry: b, team: 1, name: 'B' }], seed, 'temple');
  while (duel.winner === null && duel.time < limit) { step(duel, DT); duel.events.length = 0; }
  return duel;
}

/**
 * Damage of the first blow a weapon lands on a frozen dummy at a fixed distance between bodies.
 * The attacker cannot walk or dash, so the blow lands from exactly that distance. Returns the mean
 * damage over `samples` seeds and the zone the blow landed in.
 */
function probe(weapon, distance, samples = 24, alt = false) {
  let total = 0, hits = 0, zone = null, stance = 0;
  for (let i = 0; i < samples; i++) {
    const duel = createBattle([{ entry: entry(weapon), team: 0, name: 'A' }, { entry: entry('sword'), team: 1, name: 'B' }], 1000 + i, 'temple');
    const [att, dummy] = duel.fighters;
    att.kit.speed = 0; att.charges = 0; att.energy = 100;
    att.x = -distance / 2; att.y = 0; dummy.x = distance / 2; dummy.y = 0;
    dummy.frozenUntil = 1e9; dummy.hp = dummy.maxHP = 1e6;
    if (alt) att.altReady = 0; else att.altReady = 1e9;
    let landed = false;
    for (let t = 0; t < 4 && !landed; t += DT) {
      att.x = -distance / 2; att.y = 0;
      step(duel, DT);
      for (const e of duel.events) if (e.type === 'hit' && e.by === 0 && e.damage) landed = true;
      duel.events.length = 0;
    }
    if (landed) {
      hits++; total += 1e6 - dummy.hp; stance += dummy.stance;
      zone = Object.entries(att.zones).find(([, n]) => n)?.[0] ?? zone;
    }
  }
  return { damage: hits ? total / hits : 0, stance: hits ? stance / hits : 0, hits, zone };
}

/** Wins for weapon a against weapon b over `bouts` seeded bouts, half with the sides swapped. */
function duel(a, b, bouts = 40, extraA = {}, extraB = {}) {
  let wins = 0, decided = 0, time = 0, zones = { tip: 0, shaft: 0, close: 0, far: 0, body: 0 }, dashes = 0;
  for (let i = 0; i < bouts; i++) {
    const swap = i % 2 === 1;
    const d = swap ? run(entry(b, extraB), entry(a, extraA)) : run(entry(a, extraA), entry(b, extraB));
    time += d.time;
    const mine = d.fighters[swap ? 1 : 0];
    dashes += mine.dashes;
    for (const k in zones) zones[k] += mine.zones[k];
    if (d.winner === null) continue;
    decided++;
    if (d.fighters[d.winner] === mine) wins++;
  }
  return { rate: decided ? wins / decided : .5, decided, seconds: time / bouts, zones, dashes: dashes / bouts };
}

const melee = () => Object.keys(weapons).filter(k => weapons[k].style === 'melee');
const pad = (s, n) => String(s).padEnd(n);
const pct = x => (100 * x).toFixed(0).padStart(3) + '%';

function printRange(list) {
  const steps = [.4, .55, .7, .85, 1];
  console.log(`${pad('weapon', 12)}${pad('reach', 7)}${pad('range', 7)}  damage at 40% 55% 70% 85% 100% of reach (blow lands, zone)`);
  for (const w of list) {
    const reach = weapons[w].reach;
    const cells = steps.map(q => {
      const p = probe(w, Math.max(.95, reach * q));
      return p.hits ? `${p.damage.toFixed(1)}${p.zone ? p.zone[0] : ''}` : '  -';
    });
    console.log(`${pad(w, 12)}${pad(reach, 7)}${pad(weapons[w].range || '-', 7)}  ${cells.map(c => pad(c, 7)).join('')}`);
  }
}

function printMatrix(bouts) {
  const list = melee();
  console.log('Win rate of the row against the column (same body, no shield, leather). Min body gap is 0.92.');
  console.log(pad('', 11) + list.map(w => pad(w.slice(0, 6), 7)).join('') + ' avg');
  for (const a of list) {
    let sum = 0, n = 0;
    const row = list.map(b => {
      if (a === b) return pad('.', 7);
      const r = duel(a, b, bouts).rate; sum += r; n++;
      return pad(pct(r), 7);
    });
    console.log(pad(a, 11) + row.join('') + pct(sum / n));
  }
}

function printCharges(bouts) {
  const fencer = 'sword';
  console.log('Win rate against a one-charge fencer (sword), by dash charges. Rows are the style, columns the charges.');
  for (const [name, weapon, move, kit] of [['archer (roll)', 'recurve', 'roll', 'sagittarius'], ['mage (blink)', 'staff', 'blink', 'emberpriest'], ['fencer (dash)', 'rapier', 'dash', 'murmillo']]) {
    const row = [1, 2, 3].map(c => {
      const r = duel(weapon, fencer, bouts, { kit, charges: c, move }, { charges: 1, move: 'dash' });
      return `${c}: ${pct(r.rate)} (${r.dashes.toFixed(1)} dashes)`;
    });
    console.log(pad(name, 16) + row.join('   '));
  }
}

/**
 * Each ranged weapon on the Sagittarius body (buckler unless two-handed) against every melee weapon on
 * the Murmillo body (round shield unless two-handed), `bouts` per pair across the three maps, plus the
 * length of a composite-bow mirror. These are Fight Sim champions: they read READ_UNRATED of the shots.
 */
function shooters(bouts = 4) {
  const ranged = Object.keys(weapons).filter(k => weapons[k].style === 'ranged');
  const on = (w, kit, shield) => entry(w, { kit, shield: weapons[w].twoHanded ? 'none' : shield });
  const play = (a, b, seed) => {
    const d = createBattle([{ entry: a, team: 0, name: 'A' }, { entry: b, team: 1, name: 'B' }], seed, ['temple', 'forge', 'garden'][seed % 3]);
    while (d.winner === null && d.time < 150) { step(d, DT); d.events.length = 0; }
    return d;
  };
  const rates = {};
  for (const r of ranged) {
    let win = 0, decided = 0, k = 0;
    for (const m of melee()) for (let i = 0; i < bouts; i++, k++) {
      const swap = i % 2 === 1, A = on(r, 'sagittarius', 'buckler'), B = on(m, 'murmillo', 'round');
      const d = swap ? play(B, A, 50 + i + k * 7) : play(A, B, 50 + i + k * 7);
      if (d.winner === null) continue;
      decided++;
      if ((d.winner === 0) !== swap) win++;
    }
    rates[r] = decided ? win / decided : .5;
  }
  let mirror = 0;
  for (let i = 0; i < 6; i++) mirror += play(on('recurve', 'sagittarius', 'none'), on('recurve', 'sagittarius', 'none'), 90 + i).time;
  const values = Object.values(rates);
  return { rates, average: values.reduce((s, x) => s + x, 0) / values.length, mirror: mirror / 6 };
}

if (require.main === module) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'range') printRange(args.length ? args : ['rapier', 'spear', 'trident', 'glaive', 'greatsword', 'falx', 'sword', 'axe', 'mace', 'gladius', 'sica', 'katar']);
  else if (cmd === 'duel') { const r = duel(args[0], args[1], Number(args[2]) || 60); console.log(`${args[0]} beats ${args[1]} ${pct(r.rate)} (${r.decided} decided, ${r.seconds.toFixed(0)} s a bout)`, r.zones); }
  else if (cmd === 'matrix') printMatrix(Number(args[0]) || 20);
  else if (cmd === 'charges') printCharges(Number(args[0]) || 100);
  else if (cmd === 'shooters') {
    const r = shooters(Number(args[0]) || 4);
    console.log(`Fight Sim shooters against blades: average ${pct(r.average)}, composite-bow mirror ${r.mirror.toFixed(0)} s`);
    for (const [w, rate] of Object.entries(r.rates)) console.log(`${pad(w, 14)}${pct(rate)}`);
  }
  else console.log('usage: node tools/fight-lab.js range|duel|matrix|charges|shooters ...');
}

module.exports = { probe, duel, run, entry, shooters };
