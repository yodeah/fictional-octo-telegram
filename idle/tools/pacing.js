// Pacing simulator: a scripted player runs N idle days and prints level, combat level, obols,
// hunt and gear tier at the end of each day, so a balance change can be judged by its effect on
// progress. It uses the real rules (farm.ts, shop.ts), no sim bouts.
//
//   node tools/pacing.js [--days 30] [--visits 3] [--path blade|bow|staff] [--seed 7] [--every 1]
//
// The player checks in `visits` times a day, evenly spaced (a night's sleep is not modelled, so
// 3 visits means every 8 h). At each visit they spend stat points by the preset for their path,
// buy the best affordable gear that fits their stats (Put on upgrades does the wearing), step to the
// best safe hunt, and walk away until the next visit. Quests, travel, gathering and the Gloam are left
// out, so the numbers are the floor of what an attentive player reaches by hunting alone.

import { advance, autoEquip, catchUp, startHunt, OFFLINE_CAP } from '../src/rules/farm.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { item, requirement, slotOf, value } from '../src/rules/gear.ts';
import { nextHunt } from '../src/rules/next.ts';
import { locationOf } from '../src/rules/locations.ts';
import { newShade, spendByPreset } from '../src/rules/shade.ts';
import { buy, sutlers } from '../src/rules/shop.ts';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
const days = +(args.days ?? 30), visits = Math.max(1, +(args.visits ?? 3)), path = args.path ?? 'blade';
const seed = +(args.seed ?? 7), every = Math.max(1, +(args.every ?? 1));
const HOUR = 3600000, DAY = 24 * HOUR, gap = DAY / visits;
if (gap / 1000 > OFFLINE_CAP) console.log(`note: visits are further apart than the ${OFFLINE_CAP / 3600} h offline cap`);

const preset = path === 'bow' ? 'bow' : path === 'staff' ? 'staff' : 'blade';
let now = Date.UTC(2026, 0, 1);
const shade = newShade('Pacer', path, now, seed);
shade.autoEquip = true; // the player has Put on upgrades turned on
const tierOf = key => item(key)?.tier ?? 0;

function visit() {
  catchUp(shade, now);
  spendByPreset(shade, preset);
  // Buy the dearest item per slot that fits the stats and beats what is worn or carried.
  const here = sutlers[locationOf(shade)].items;
  for (const slot of ['weapon', 'armor', 'shield']) {
    const worn = shade.equip[slot];
    const best = here
      .filter(k => slotOf(k) === slot && tierOf(k) > (worn ? tierOf(worn) : 0) && !shade.pack[k])
      .filter(k => { const need = requirement(k); return !need || shade.stats[need.stat] >= need.minimum; })
      .filter(k => slot !== 'weapon' || (item(k).def.style === (path === 'bow' ? 'ranged' : path === 'staff' ? 'magic' : 'melee')))
      .filter(k => value(k) <= shade.purse)
      .sort((a, b) => tierOf(b) - tierOf(a) || value(b) - value(a))[0];
    if (best) buy(shade, best, now);
  }
  autoEquip(shade, now);
  const step = nextHunt(shade);
  if (!shade.hunt) {
    const first = step?.enemy;
    if (first) startHunt(shade, first, now);
  } else if (step?.kind === 'better') startHunt(shade, step.enemy, now);
  if (shade.shore && shade.shore > now) return;
}

const pad = (v, n) => String(v).padStart(n);
console.log(`Pacing: ${days} days, ${visits} visits a day, ${path} path, seed ${seed}\n`);
console.log('day  level  CL       obols   kills  weapon        armor         hunt');
for (let day = 1; day <= days; day++) {
  for (let v = 0; v < visits; v++) { visit(); now += gap; }
  if (day % every === 0 || day === days) {
    const w = shade.equip.weapon ?? '-', a = shade.equip.armor ?? '-';
    console.log(`${pad(day, 3)}  ${pad(shade.level, 5)}  ${pad(combatLevel(shade.stats), 3)}  ${pad(Math.round(shade.purse).toLocaleString("en-US"), 10)}  ${pad(shade.kills, 6)}  ${w.padEnd(12)}  ${a.padEnd(12)}  ${shade.hunt ?? '-'}`);
  }
}
