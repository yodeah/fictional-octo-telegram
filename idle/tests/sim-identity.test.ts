// The Fight Sim's own bouts (no stats block) must not change when the RPG work touches public/engine/sim.js
// (plan §3.9 rule 1). This hashes every event of 100 mixed bouts: 1v1 and 2v2, every map, varied gear.
// If you change the unrated sim on purpose, check `node tools/hades-balance.js` and update HASH.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);
const { kits, maps } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');
// Re-pinned when fighters began leading with the weapon style they are stronger in (balance tool unchanged).
// Re-pinned for range bands (long and short weapons, engine/sim.js rangeBand) and the longer rapier.
// Re-pinned for arena weapon damage tuned by tools/arena-balance.ts (heavy blows harder, quick blades softer) and committed heavy windups.
// Re-pinned for ranged damage tuned the same way (rated fighters now read only some shots; this hash has none).
// Re-pinned when the Fight Sim's champions began reading 70% of shots instead of all (READ_UNRATED).
// Re-pinned for the stab lunge (rapier, spear, trident and the sword's Lunge step forward as they land).
// Re-pinned for corner behavior (a shooter or caster pinned to the wall with no dash slides along it, shoves or fires a wall shot).
// Re-pinned for weapon parries and the riposte that follows (fencing blades with no shield up).
// Re-pinned for the arena damage retune that came with the counter window (the window itself is rated only).
const HASH = '2ecd0e798f0cfbed';

test('unrated bouts match the pinned Fight Sim baseline', () => {
  const h = createHash('sha256');
  // Pin the original roster so catalog additions leave the baseline matchups intact.
  const wk = ['sword', 'spear', 'axe', 'maul', 'greatsword', 'mace', 'crossbow', 'bow', 'gladius', 'pilum', 'recurve', 'sica', 'trident', 'flail', 'falx', 'hammer', 'sling', 'staff'];
  const keys = Object.keys(kits), ak = ['plate', 'leather', 'robes', 'segmentata', 'cuirass', 'pelt'], mk = Object.keys(maps);
  for (let seed = 1; seed <= 100; seed++) {
    const r = (i: number) => (seed * 7919 + i * 104729) % 1000003;
    const size = seed % 3 === 0 ? 4 : 2;
    const lineup = [];
    for (let i = 0; i < size; i++) {
      const kit = keys[r(i) % keys.length];
      const entry = seed % 2 ? kit : { kit, weapon: wk[r(i + 10) % wk.length], reserve: wk[r(i + 20) % wk.length], armor: ak[r(i + 30) % ak.length] };
      lineup.push({ entry, team: i % 2, name: 'F' + i });
    }
    const duel = sim.createBattle(lineup, seed, mk[seed % mk.length]);
    while (duel.winner === null && duel.time < 150) {
      sim.step(duel, 1 / 60);
      for (const e of duel.events) h.update(JSON.stringify(e));
      duel.events.length = 0;
    }
    for (const f of duel.fighters) h.update([f.hp, f.x, f.y, f.energy, f.mana, f.stance, f.dealt].join(','));
    h.update(String(duel.winner) + duel.time);
  }
  assert.equal(h.digest('hex').slice(0, 16), HASH);
});
