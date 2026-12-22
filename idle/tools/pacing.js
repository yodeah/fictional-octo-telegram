// Pacing simulator: scripted players run N idle days (90 by default) on the real rules (farm.ts,
// shop.ts, trades.ts, supplies.ts) and the tool prints how far each got. The profiles that go down the
// Catacombs spend all their Energy there, daily bonus included, and fight those rooms in the sim.
// Use it before and after a change to XP, hunt, shop or trade numbers to see who it moves.
//
//   node tools/pacing.js                      summary of every profile at day 7, 30 and 90
//   node tools/pacing.js --days 30            a shorter run
//   node tools/pacing.js --crafts 400         let smiths forge up to 400 pieces a visit (default 12)
//   node tools/pacing.js --profile miner      per-week detail for profiles whose name matches
//   node tools/pacing.js --profile miner --brief   only their summary lines
//   node tools/pacing.js --week 1             detail every day instead of every week
//
// There are 29 profiles, from the ordinary (a blade shade checking in a few times a day) to the
// extremes: one stat only, no gear, mining and smithing only, fishing only, a player who vanishes
// for a month, a weekend-only player, and a reckless one who hunts what can kill them.
// The scripted player skips the Gloam, the Pit, Slayer and quest chains past the Forge's Last
// Ember, so the numbers are what hunting and trades alone give. The Tollkeeper duel is assumed won
// once a profile reaches its `duelCL`.

import { createRequire } from 'node:module';
import { boonOffers, doorsFor, enterDoor, finishRoom, takeBoon } from '../src/rules/catacombs.ts';
import { beginDelve, dungeonLock, stepDelve } from '../src/rules/delve.ts';
import { claimDailyEnergy } from '../src/rules/energy.ts';
import { QUICK_KILLS, advance, autoEquip, catchUp, shadeHunt, startHunt, stopHunt, travel } from '../src/rules/farm.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { MAX_STAT } from '../src/rules/curve.ts';
import { enemies } from '../src/rules/enemies.ts';
import { item, requirement, slotOf, value } from '../src/rules/gear.ts';
import { locationOf, locationOpen } from '../src/rules/locations.ts';
import { bossOf, chapters, claimStep, currentStep, stepReady, winDuel } from '../src/rules/story.ts';
import { claimCrossing, questReady } from '../src/rules/quests.ts';
import { newShade, slotsUsed } from '../src/rules/shade.ts';
import { buy, buyLantern, sell, sutlers } from '../src/rules/shop.ts';
import { apprenticeships, claimApprenticeship, skillOpen } from '../src/rules/skillUnlocks.ts';
import { slayerAllows } from '../src/rules/slayer.ts';
import { cook, setRations, startFishing } from '../src/rules/supplies.ts';
import { FORGE_BATCH, forgeSlots, queueForge, recipes, skillLevel, startMining } from '../src/rules/trades.ts';
import { stopGathering } from '../src/rules/gathering.ts';

const HOUR = 3600000, DAY = 24 * HOUR;
const sim = createRequire(import.meta.url)('../public/engine/sim.js');
const argv = process.argv.slice(2);
const opt = name => { const i = argv.indexOf(`--${name}`); return i < 0 ? undefined : argv[i + 1]; };
const DAYS = +(opt('days') ?? 90), SEED = +(opt('seed') ?? 7);
const only = opt('profile')?.toLowerCase();
const WEEK = +(opt('week') ?? 7);
/** Pieces smithed per visit: a person taps the anvil a handful of times, they do not forge hundreds. */
const CRAFTS = +(opt('crafts') ?? 12);

/**
 * A player. `stats` are the weights points are spent by (spent one at a time on whichever stat is
 * furthest below its share). `style` picks the weapon. `hunt`: best safe hunt, stay on the first
 * enemy, reckless (best XP even when it can kill you) or none. `trades` lists the trades they
 * keep working; the earlier ones they only run long enough to unlock the later ones.
 */
const BAL = { a: .35, s: .35, d: .3 };
const profiles = [
  { name: 'Casual blade, 1 visit a day', visits: 1, stats: BAL },
  { name: 'Attentive blade, 3 visits', visits: 3, stats: BAL },
  { name: 'Obsessive blade, 8 visits', visits: 8, stats: BAL },
  { name: 'Archer, 3 visits', visits: 3, style: 'ranged', stats: { a: .35, r: .35, d: .3 } },
  { name: 'Mage, 3 visits', visits: 3, style: 'magic', stats: { a: .35, m: .35, d: .3 } },
  { name: 'Tank (defence heavy)', visits: 3, stats: { a: .3, s: .25, d: .45 } },
  { name: 'Glass cannon (strength + accuracy)', visits: 3, stats: { a: .4, s: .6 } },
  { name: 'Strength only', visits: 3, stats: { s: 1 } },
  { name: 'Defence only', visits: 3, stats: { d: 1 } },
  { name: 'Accuracy only', visits: 3, stats: { a: 1 } },
  { name: 'Ranged only', visits: 3, style: 'ranged', stats: { r: 1 } },
  { name: 'Magic only', visits: 3, style: 'magic', stats: { m: 1 } },
  { name: 'Strength + defence only', visits: 3, stats: { s: .5, d: .5 } },
  { name: 'Ranged + magic only (hybrid)', visits: 3, style: 'ranged', stats: { r: .5, m: .5 } },
  { name: 'Miner + smith only, 3 visits', visits: 3, hunt: 'none', buy: false, trades: ['mine', 'smith'], stats: BAL },
  { name: 'Miner + smith only, daily', visits: 1, hunt: 'none', buy: false, trades: ['mine', 'smith'], stats: BAL },
  { name: 'Fisher + cook only', visits: 3, hunt: 'none', buy: false, trades: ['mine', 'smith', 'fish', 'cook'], keep: ['fish', 'cook'], stats: BAL },
  { name: 'Hunter with every trade', visits: 3, trades: ['mine', 'smith', 'fish', 'cook'], stats: BAL },
  { name: 'Hunter who crafts instead of buying', visits: 3, buy: false, trades: ['mine', 'smith'], stats: BAL },
  { name: 'Vanishes: back every 30 days', visits: 1, visitDays: d => d % 30 === 1, stats: BAL },
  { name: 'Weekend only, 2 visits', visits: 2, visitDays: d => d % 7 === 6 || d % 7 === 0, stats: BAL },
  { name: 'Bare-handed AFK on the first enemy', visits: 3, stay: true, buy: false, gear: false, stats: BAL },
  { name: 'Geared AFK on the first enemy', visits: 3, stay: true, stats: BAL },
  { name: 'Reckless (hunts what can kill)', visits: 3, hunt: 'reckless', stats: BAL },
  { name: 'Lantern buyer, 1 visit a day', visits: 1, lantern: true, stats: BAL },
  { name: 'Homebody: never leaves the Temple', visits: 3, travel: false, stats: BAL },
  { name: 'Catacombs: blade, 1 visit a day', visits: 1, delve: true, stats: BAL },
  { name: 'Catacombs: blade, 3 visits', visits: 3, delve: true, stats: BAL },
  { name: 'Catacombs: blade, 8 visits', visits: 8, delve: true, stats: BAL }
].map(p => ({ hunt: 'best', buy: true, gear: true, travel: true, trades: [], duelCL: 15, style: 'melee', ...p }));

const styleOfStats = p => p.style;
const weaponPattern = { melee: 'sword', ranged: 'bow', magic: 'reedwand' };
const tierOf = key => item(key)?.tier ?? 0;
const meets = key => shade => { const need = requirement(key); return !need || shade.stats[need.stat] >= need.minimum; };

const worth = { elite: 4, hoard: 3, fight: 2, font: 1, boss: 0 };
/** The deepest dungeon open, or the one before it after three failures there in a row. */
function pickDungeon(shade, tried) {
  const open = [1, 2, 3].filter(d => !dungeonLock(shade, d));
  const top = open.at(-1);
  return top > 1 && tried[top] >= 3 && tried[top] % 4 ? top - 1 : top;
}

/** Spends every Energy it can on runs, choosing doors and boons as tools/catacombs.ts does. */
function delve(shade, now, tally, tried) {
  claimDailyEnergy(shade, now);
  for (;;) {
    const dungeon = pickDungeon(shade, tried);
    if (!dungeon || beginDelve(shade, dungeon, now)) return;
    while (shade.delve.phase !== 'over') {
      const run = structuredClone(shade.delve);
      if (run.phase === 'doors') {
        const doors = doorsFor(run), font = doors.findIndex(d => d.kind === 'font');
        enterDoor(run, font >= 0 && run.hp < run.maxHp * .5 ? font
          : doors.reduce((best, d, i) => worth[d.kind] > worth[doors[best].kind] ? i : best, 0));
      } else if (run.phase === 'fight') finishRoom(run, run.champion, sim);
      else {
        const offers = boonOffers(run);
        takeBoon(run, offers.reduce((best, o, k) => o.rank > offers[best].rank ? k : best, 0));
      }
      stepDelve(shade, run, now);
    }
    tally.runs++;
    if (shade.delve.end === 'cleared') { tally.cleared++; tried[dungeon] = 0; }
    else tried[dungeon] = (tried[dungeon] ?? 0) + 1;
    shade.delve = null;
  }
}

/** The best safe (or, for the reckless, any) hunt across the zones this profile may reach. */
function pickHunt(shade, p) {
  const settled = { ...shade, kills: Math.max(shade.kills, QUICK_KILLS) };
  const here = locationOf(shade);
  const pool = enemies.filter(e => locationOpen(shade, e.zone) && slayerAllows(shade, e) && (p.travel || e.zone === here));
  const rated = pool.map(e => ({ e, info: shadeHunt(settled, e) }))
    .filter(r => p.hunt === 'reckless' ? r.info.fall < .1 : !r.info.dangerous);
  return rated.sort((x, y) => y.info.xpPerHour - x.info.xpPerHour)[0]?.e ?? null;
}

function spendPoints(shade, weights) {
  const keys = Object.keys(weights);
  while (shade.unspent > 0) {
    const spent = keys.reduce((sum, k) => sum + shade.stats[k] - 1, 0) + 1;
    let best = null, gap = -Infinity;
    for (const k of keys) {
      if (shade.stats[k] >= MAX_STAT) continue;
      const g = weights[k] * spent - (shade.stats[k] - 1);
      if (g > gap) { gap = g; best = k; }
    }
    if (!best) return;
    shade.stats[best]++;
    shade.unspent--;
  }
}

function play(p) {
  let now = Date.UTC(2026, 0, 1);
  const style = styleOfStats(p);
  const shade = newShade('Pacer', style === 'ranged' ? 'bow' : style === 'magic' ? 'staff' : 'blade', now, SEED);
  shade.autoEquip = p.gear;
  shade.follow = false;
  const stat = { falls: 0, sold: 0, runs: 0, cleared: 0 };
  const tried = {};
  const rows = [];
  const reached = {};
  const trades = new Set(p.trades);
  const keep = new Set(p.keep ?? p.trades);

  const claimQuests = () => {
    for (let ch = 0; ch < 3; ch++) {
      if (ch === 1 && (shade.crossingChapter ?? 0) === 1 && !(shade.pack['buckler@1'] > 0) && (trades.size || p.buy)) {
        if (shade.purse >= 80) buy(shade, 'buckler@1', now);
      }
      if (ch === 2 && (shade.crossingChapter ?? 0) === 2 && combatLevel(shade.stats) >= p.duelCL && trades.size + (p.hunt !== 'none' ? 1 : 0)) shade.crossingWon = true;
      if (questReady(shade, ch)) claimCrossing(shade, ch, now);
    }
    // Skill quests, in the order they open.
    for (const q of apprenticeships) if (q.skill !== 'slayer' && !skillOpen(shade, q.skill) && q.offered(shade) && q.ready(shade) && wants(q.skill)) claimApprenticeship(shade, q.skill, now);
    // Story chapters past the Crossing: a boss duel counts as won once the shade hunts enemies of the boss's level.
    for (const c of chapters) {
      const step = currentStep(shade, c);
      if (step?.goal.kind === 'duel' && (enemies.find(e => e.id === shade.hunt)?.level ?? 0) >= bossOf(step.goal).level) winDuel(shade, c.id);
      if (stepReady(shade, c) && locationOf(shade) === c.zone) claimStep(shade, c.id, c.zone, now);
    }
  };
  // A trade is wanted if the profile works it, or something it works needs it first.
  const chain = ['mining', 'smithing', 'fishing', 'cooking'], key = { mine: 'mining', smith: 'smithing', fish: 'fishing', cook: 'cooking' };
  const wants = skill => {
    const last = Math.max(-1, ...[...trades].map(t => chain.indexOf(key[t])));
    return chain.indexOf(skill) <= last;
  };

  const sellSpares = () => {
    const worn = new Set(Object.values(shade.equip));
    for (const k of Object.keys(shade.pack)) {
      if (!slotOf(k) || worn.has(k) || k === 'buckler@1' && (shade.crossingChapter ?? 0) < 2) continue;
      stat.sold += sell(shade, k, shade.pack[k]);
    }
    // "Sell all scrap" when the Pack is filling up, keeping a working stock of the best metal.
    if (slotsUsed(shade.pack) >= 20) {
      for (const k of Object.keys(shade.pack)) {
        if (!k.startsWith('scrap.')) continue;
        const story = chapters.map(c => currentStep(shade, c)?.goal).find(g => g?.kind === 'deliver' && g.item === k);
        const keepN = Math.max(Number(k.slice(6)) === skillLevel(shade.smithingXp) ? 400 : 0, story ? story.qty : 0);
        stat.sold += sell(shade, k, Math.max(0, shade.pack[k] - keepN));
      }
    }
  };

  const visit = (day) => {
    const report = catchUp(shade, now);
    if (report.fell) stat.falls++;
    claimQuests();
    spendPoints(shade, p.stats);

    // Gathering and crafting.
    const mineLevel = skillLevel(shade.miningXp), smithLevel = skillLevel(shade.smithingXp);
    const needMine = wants('mining') && skillOpen(shade, 'mining');
    const mineOn = needMine && (trades.has('mine') || !skillOpen(shade, 'smithing') || (trades.has('smith') && (shade.pack['scrap.1'] ?? 0) < 4));
    if (needMine && (mineOn || shade.mine)) {
      if (mineOn && shade.mine?.tier !== mineLevel) { stopGathering(shade, 'mine'); shade.mine = null; startMining(shade, mineLevel, now); }
      else if (!mineOn && shade.mine) { stopGathering(shade, 'mine'); shade.mine = null; }
    }
    if (wants('smithing') && skillOpen(shade, 'smithing')) {
      const pattern = weaponPattern[style];
      // Orders of up to FORGE_BATCH pieces, one per free slot; the anvil works them between visits.
      let left = trades.has('smith') ? CRAFTS : 1; // an unlocking trade only needs one piece
      while (left > 0 && (shade.forge?.length ?? 0) < forgeSlots(shade)) {
        let placed = 0;
        for (let t = smithLevel; t >= 1 && !placed; t--) {
          const worn = shade.equip.weapon ? tierOf(shade.equip.weapon) : 0;
          const choice = trades.has('smith') && p.buy === false && t > worn && meets(`${pattern}@${t}`)(shade) ? pattern : 'buckler';
          const cost = recipes(shade, t).find(r => r.type === choice)?.cost ?? 4;
          const qty = Math.min(FORGE_BATCH, left, Math.floor((shade.pack[`scrap.${t}`] ?? 0) / cost));
          if (qty > 0 && !queueForge(shade, t, choice, qty, now)) placed = qty;
        }
        if (!placed) break;
        left -= placed;
      }
      autoEquip(shade, now);
    }
    if (wants('smithing')) sellSpares();
    if (wants('fishing') && skillOpen(shade, 'fishing')) {
      const tier = skillLevel(shade.fishingXp);
      if (keep.has('fish') && shade.creel?.tier !== tier) { stopGathering(shade, 'creel'); shade.creel = null; startFishing(shade, tier, now); }
      if (!keep.has('fish') && shade.creel) { stopGathering(shade, 'creel'); shade.creel = null; }
    }
    if (wants('cooking') && skillOpen(shade, 'cooking')) {
      const rank = skillLevel(shade.cookingXp);
      for (let t = Math.min(rank, 8); t >= 1; t--) cook(shade, t, now);
      const food = [8, 7, 6, 5, 4, 3, 2, 1].find(t => shade.pack[`food.${t}`] > 0);
      setRations(shade, food ?? null);
    }

    // Gear from the sutler: the dearest piece per slot that the stats allow and that beats what is worn.
    if (p.buy) {
      const here = sutlers[locationOf(shade)].items;
      for (const slot of ['weapon', 'armor', 'shield']) {
        const worn = shade.equip[slot];
        const best = here
          .filter(k => slotOf(k) === slot && tierOf(k) > (worn ? tierOf(worn) : 0) && !shade.pack[k] && meets(k)(shade))
          .filter(k => slot !== 'weapon' || item(k).def.style === style)
          .filter(k => value(k) <= shade.purse)
          .sort((a, b) => tierOf(b) - tierOf(a) || value(b) - value(a))[0];
        if (best) buy(shade, best, now);
      }
    }
    if (p.lantern) buyLantern(shade);
    if (p.gear) { autoEquip(shade, now); }
    if (p.buy) sellSpares();

    if (p.delve) delve(shade, now, stat, tried);

    // Hunting.
    if (p.hunt === 'none') {
      if (shade.kills < 3) { if (!shade.hunt) startHunt(shade, enemies[0], now); }
      else if (shade.hunt) stopHunt(shade);
    } else if (p.stay) {
      if (!shade.hunt) startHunt(shade, enemies[0], now);
    } else {
      const next = pickHunt(shade, p);
      if (next && next.id !== shade.hunt) {
        if (next.zone !== locationOf(shade)) travel(shade, next.zone, now);
        startHunt(shade, next, now);
      } else if (next && !shade.hunt) startHunt(shade, next, now);
      else if (!next && !shade.hunt) startHunt(shade, enemies[0], now);
    }
    const lv = shade.level;
    for (const m of [10, 25, 50, 75, 100]) if (lv >= m && reached[m] === undefined) reached[m] = day;
  };

  for (let day = 1; day <= DAYS; day++) {
    if (!p.visitDays || p.visitDays(day)) {
      const gap = DAY / p.visits;
      for (let v = 0; v < p.visits; v++) { visit(day); now += gap; }
    } else now += DAY;
    rows.push({
      day, level: shade.level, cl: combatLevel(shade.stats), obols: Math.round(shade.purse), kills: shade.kills,
      mine: skillLevel(shade.miningXp), smith: skillLevel(shade.smithingXp), fish: skillLevel(shade.fishingXp), cook: skillLevel(shade.cookingXp),
      weapon: shade.equip.weapon ?? '-', armor: shade.equip.armor ?? '-', zone: locationOf(shade), falls: stat.falls
    });
  }
  return { p, rows, reached, shade, stat };
}

const pad = (v, n) => String(v).padStart(n);
const at = (rows, d) => rows[Math.min(rows.length, d) - 1];
const results = profiles.filter(p => !only || p.name.toLowerCase().includes(only)).map(play);

console.log(`Pacing: ${DAYS} days, seed ${SEED}, ${results.length} profile${results.length === 1 ? '' : 's'}\n`);
// --brief keeps the one-line summary when --profile picks the players.
if (only && !argv.includes('--brief')) {
  for (const { p, rows } of results) {
    console.log(`${p.name}\nday  level  CL      obols    kills  mine smith fish cook  weapon        armor         zone    falls`);
    for (const r of rows) if (r.day % WEEK === 0 || r.day === DAYS || r.day === 1) {
      console.log(`${pad(r.day, 3)}  ${pad(r.level, 5)}  ${pad(r.cl, 3)}  ${pad(r.obols.toLocaleString('en-US'), 9)}  ${pad(r.kills, 7)}  ${pad(r.mine, 4)} ${pad(r.smith, 5)} ${pad(r.fish, 4)} ${pad(r.cook, 4)}  ${r.weapon.padEnd(12)}  ${r.armor.padEnd(12)}  ${r.zone.padEnd(6)}  ${pad(r.falls, 4)}`);
    }
    console.log();
  }
} else {
  const d1 = Math.min(7, DAYS), d2 = Math.min(30, DAYS);
  console.log(`${'profile'.padEnd(38)} ${`d${d1}`.padStart(4)} ${`d${d2}`.padStart(4)} ${`d${DAYS}`.padStart(4)}   CL  obols(M) kills(k)  m/s/f/c  falls  zone     lvl25 lvl50 lvl100   (level at each day, then the day that level was reached)`);
  for (const { p, rows, reached, stat } of results) {
    const a = at(rows, d1), b = at(rows, d2), c = at(rows, DAYS);
    const day = m => reached[m] === undefined ? '    -' : pad(reached[m], 5);
    console.log(`${p.name.padEnd(38)} ${pad(a.level, 4)} ${pad(b.level, 4)} ${pad(c.level, 4)}  ${pad(c.cl, 3)}  ${pad((c.obols / 1e6).toFixed(2), 7)}  ${pad(Math.round(c.kills / 1000), 7)}  ${c.mine}/${c.smith}/${c.fish}/${c.cook}  ${pad(c.falls, 5)}  ${c.zone.padEnd(7)} ${day(25)} ${day(50)} ${day(100)}${p.delve ? `   ${stat.runs} runs, ${stat.cleared} cleared` : ''}`);
  }
}
