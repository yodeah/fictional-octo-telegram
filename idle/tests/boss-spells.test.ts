// The Gate Hound's spells (docs/catacombs-build.md C6c): floor warnings, the way out of them and fear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);
const { kits } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');

const casts = kits['gate-hound'].casts;
const only = (...keys: string[]) => casts.filter((c: any) => keys.includes(c.key));
const make = (seed: number, kit = 'murmillo', boss: object = {}, champion: object = {}) => sim.createBattle([
  { name: 'Champion', team: 0, entry: { kit, hp: 3000, ...champion } },
  { name: 'Gate Hound', team: 1, entry: { kit: 'gate-hound', hp: 3000, size: 1.85, ...boss } }
], seed, 'temple');
function play(duel: any, seconds: number, see: (e: any) => void = () => {}) {
  const until = duel.time + seconds;
  while (duel.winner === null && duel.time < until) {
    sim.step(duel, 1 / 60);
    for (const e of duel.events) see(e);
    duel.events.length = 0;
  }
}
// Steps until the boss has marked the floor.
function warned(duel: any) {
  while (!duel.warnings?.length && duel.time < 30) sim.step(duel, 1 / 60);
  duel.events.length = 0;
  assert.equal(duel.warnings?.length, 1);
  return duel.warnings[0];
}

test('every spell is cast and goes off, against a blade and a bow', () => {
  for (const kit of ['murmillo', 'sagittarius']) {
    const cast = new Set<string>(), burst = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) play(make(seed, kit), 60, e => {
      if (e.type === 'warn') cast.add(e.cast);
      if (e.type === 'burst') burst.add(e.cast);
    });
    assert.deepEqual([...cast].sort(), ['fire', 'howl', 'leap'], kit);
    assert.deepEqual([...burst].sort(), ['fire', 'howl', 'leap'], kit);
  }
});

test('the same seed gives the same bout', () => {
  const run = () => {
    const log: string[] = [];
    play(make(5), 45, e => log.push(JSON.stringify(e)));
    return log;
  };
  assert.deepEqual(run(), run());
});

test('fear ends on time, stops attacks and cannot chain', () => {
  let feared = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const duel = make(seed, 'murmillo', { casts: [{ ...only('howl')[0], cooldown: 0, windup: .1 }] });
    const hero = duel.fighters[0];
    let last = -Infinity;
    while (duel.time < 40) {
      sim.step(duel, 1 / 60);
      for (const e of duel.events) if (e.type === 'fear') {
        feared++;
        assert.ok(e.time - last >= 1.2 + 8 - 1e-6, `seed ${seed}: scared again after ${(e.time - last).toFixed(2)}s`);
        assert.ok(hero.fearUntil - e.time <= 1.2 + 1e-9);
        last = e.time;
      }
      duel.events.length = 0;
      if (hero.fearUntil > duel.time) assert.equal(hero.action, null);
    }
  }
  assert.ok(feared > 20, `only ${feared} scares`);
});

test('a dash escapes a warning', () => {
  const duel = make(1, 'murmillo', { casts: only('howl') });
  const hero = duel.fighters[0], boss = duel.fighters[1];
  const warning = warned(duel);
  // Caught in the middle with too little time to walk, and sure to notice.
  Object.assign(hero, { x: warning.x + 2.2, y: warning.y, action: null, charges: 3, maxCharges: 3, energy: 100 });
  Object.assign(boss.action, { t: boss.action.windup - .45 });
  warning.at = warning.until = duel.time + .45;
  warning.seen[0] = true;
  const before = hero.hp, seen: string[] = [];
  play(duel, .6, e => seen.push(e.type));
  assert.ok(seen.includes('dash'), seen.join());
  assert.ok(seen.includes('burst'));
  assert.ok(!seen.includes('fear'));
  assert.equal(hero.hp, before);
});

test('champions get out of most warnings, creatures of few', () => {
  for (const [kit, low, high] of [['murmillo', .65, .97], ['sagittarius', .65, .97]] as const) {
    let rolled = 0, hurt = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const duel = make(seed, kit, { casts: only('howl', 'leap') });
      let at = -1, open: any = null;
      // A spell's blow lands in the same step as its burst.
      play(duel, 25, e => {
        if (e.type === 'warn') open = duel.warnings.at(-1);
        if (e.type === 'burst' && open && open.seen[0] !== undefined) rolled++, at = e.time;
        else if (e.type === 'hit' && e.who === 0 && e.time === at) hurt++;
      });
    }
    const escaped = 1 - hurt / rolled;
    assert.ok(rolled > 100 && escaped >= low && escaped <= high, `${kit}: escaped ${(escaped * 100).toFixed(0)}% of ${rolled}`);
  }
});

test('a spell cut off by the caster falling leaves no mark and does nothing', () => {
  const duel = make(1);
  warned(duel);
  Object.assign(duel.fighters[1], { hp: 0, dead: true, action: null });
  sim.step(duel, 1 / 60);
  assert.equal(duel.warnings.length, 0);
});

test('a boss driven into the wall mid-spell keeps casting', () => {
  const duel = make(1);
  warned(duel);
  const boss = duel.fighters[1], action = boss.action;
  Object.assign(boss, { x: duel.arena.a, y: 0, slamming: duel.time + 1 });
  sim.step(duel, 1 / 60);
  assert.equal(boss.action, action);
});

test('the inside of a circle and of fire lanes', () => {
  assert.ok(sim.inWarning({ x: 0, y: 0, r: 2 }, 1.9, 0));
  assert.ok(!sim.inWarning({ x: 0, y: 0, r: 2 }, 2.1, 0));
  const fan = { x: 0, y: 0, angles: [-.36, 0, .36], reach: 10, half: .3 };
  assert.ok(sim.inWarning(fan, 5, 0));
  // Between two lanes there is room to stand.
  assert.ok(!sim.inWarning(fan, 6, Math.tan(.18) * 6));
  assert.ok(!sim.inWarning(fan, -3, 0));
});
