// Packs in the sim (docs/catacombs-build.md C2): creatures, waves, size, carried life, blessings and
// boss phases. Bouts that use none of these are covered by sim-identity.test.ts and boons.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const load = createRequire(import.meta.url);
const { kits, weapons, maps } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');

const slot = (name: string, kit: string, extra: object = {}, team = 1) => ({ name, team, entry: { kit, ...extra } });
const champion = (extra: object = {}) => slot('Champion', 'sagittarius', extra, 0);
const hound = (name = 'Hound', extra: object = {}) => slot(name, 'ash-hound', extra);
const thin = (...slots: object[]) => ({ when: 'thin', slots });

type Duel = ReturnType<typeof sim.createBattle>;
// Steps a bout to its end, handing every event to see.
function play(duel: Duel, see: (e: any, duel: Duel) => void = () => {}, limit = 200) {
  while (duel.winner === null && duel.time < limit) {
    sim.step(duel, 1 / 60);
    for (const e of duel.events) see(e, duel);
    duel.events.length = 0;
  }
  return duel;
}
const fall = (duel: Duel, i: number) => Object.assign(duel.fighters[i], { hp: 0, dead: true });

test('creatures are looked up by key and skipped by every listing', () => {
  for (const key of ['ash-hound', 'grave-wisp', 'tomb-brute', 'gate-hound']) {
    assert.ok(weapons[kits[key].weapon], key);
    assert.equal(kits[key].reserve, kits[key].weapon);
    assert.equal(kits[key].monster, key);
    assert.ok(!Object.keys(kits).includes(key));
    assert.ok(!Object.keys(weapons).includes(kits[key].weapon));
  }
});

test('the same seed gives the same bout', () => {
  const run = () => {
    const log: string[] = [];
    const duel = sim.createBattle([champion(), hound(), hound('Hound II')], 11, 'forge',
      { waves: [thin(slot('Wisp', 'grave-wisp'), hound('Hound III'))] });
    play(duel, e => log.push(JSON.stringify(e)));
    return [log, duel.winner, duel.time];
  };
  assert.deepEqual(run(), run());
});

test('a wave waits for a lone enemy to fall, and the bout goes on', () => {
  const duel = sim.createBattle([champion(), hound()], 3, 'temple', { waves: [thin(hound('Next'))] });
  for (let i = 0; i < 30; i++) sim.step(duel, 1 / 60);
  assert.equal(duel.fighters.length, 2);
  // The lone hound dies of a last tick of burning, through slay().
  Object.assign(duel.fighters[1], { hp: 1, dots: [{ by: 0, kind: 'burn', perTick: 5, ticks: 1, next: 0, color: '#fff', heal: 0, carry: 0 }] });
  duel.events.length = 0;
  sim.step(duel, 1 / 60);
  assert.equal(duel.winner, null);
  assert.deepEqual(duel.events.filter((e: any) => e.type === 'death' || e.type === 'spawn').map((e: any) => e.type), ['death', 'spawn']);
  assert.equal(duel.fighters.length, 3);
});

test('a wave enters when a group is down to one, and cannot act or be hit at first', () => {
  const duel = sim.createBattle([champion(), hound(), hound('II')], 5, 'temple', { waves: [thin(hound('III'), hound('IV'))] });
  sim.step(duel, 1 / 60);
  assert.equal(duel.fighters.length, 3);
  fall(duel, 1);
  sim.step(duel, 1 / 60);
  assert.equal(duel.fighters.length, 5);
  const [, , , third, fourth] = duel.fighters;
  assert.deepEqual([third.index, fourth.index], [3, 4]);
  const at = [third.x, third.y], born = duel.time;
  while (duel.time < born + .45) {
    sim.step(duel, 1 / 60);
    assert.equal(third.action, null);
    assert.equal(third.hp, third.maxHP);
  }
  assert.deepEqual([third.x, third.y], at);
});

test('nothing climbs out inside an obstacle, off the floor or beside the champion', () => {
  const big = slot('Boss', 'gate-hound', { size: 1.85 });
  for (const map of Object.keys(maps)) {
    const arena = maps[map];
    for (let seed = 1; seed <= 100; seed++) {
      const duel = sim.createBattle([champion(), hound()], seed, map, { waves: [thin(big, hound('II'), slot('Wisp', 'grave-wisp'))] });
      fall(duel, 1);
      sim.step(duel, 1 / 60);
      const [hero, , ...wave] = duel.fighters;
      assert.equal(wave.length, 3);
      for (const f of wave) {
        const r = sim.radius * f.size;
        assert.ok(Math.hypot(f.x / (arena.a - r), f.y / (arena.b - r)) <= 1, `${map} ${seed} off the floor`);
        assert.ok(Math.hypot(f.x - hero.x, f.y - hero.y) >= 3 - 1e-9, `${map} ${seed} beside the champion`);
        for (const o of arena.obstacles) {
          let px = o.x, py = o.y;
          if (o.x2 !== undefined) {
            const dx = o.x2 - o.x, dy = o.y2 - o.y;
            const t = Math.max(0, Math.min(1, ((f.x - o.x) * dx + (f.y - o.y) * dy) / (dx * dx + dy * dy)));
            px += dx * t; py += dy * t;
          }
          assert.ok(Math.hypot(f.x - px, f.y - py) >= o.r + r, `${map} ${seed} in the ${o.kind}`);
        }
      }
    }
  }
});

test('no one wins while a wave is left, and packs play to the end', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const duel = sim.createBattle([champion({ hp: 600 }), hound(), hound('II')], seed, 'garden',
      { waves: [thin(hound('III'), slot('Wisp', 'grave-wisp')), thin(slot('Brute', 'tomb-brute'))] });
    play(duel);
    assert.notEqual(duel.winner, null, `seed ${seed} timed out`);
    if (duel.winner === 0) assert.equal(duel.fighters.filter((f: any) => f.team === 1 && f.dead).length, 5, `seed ${seed}`);
  }
});

test('the champion dying ends the bout with waves left', () => {
  const duel = sim.createBattle([champion(), hound(), hound('II')], 2, 'temple', { waves: [thin(hound('III'))] });
  Object.assign(duel.fighters[0], { hp: 1, dots: [{ by: 1, kind: 'burn', perTick: 5, ticks: 1, next: 0, color: '#fff', heal: 0, carry: 0 }] });
  sim.step(duel, 1 / 60);
  assert.equal(duel.winner, 1);
  assert.equal(duel.fighters.length, 3);
});

test('carried life starts low without lowering the maximum', () => {
  const duel = sim.createBattle([champion({ startHp: 77 }), hound()], 1);
  assert.equal(duel.fighters[0].hp, 77);
  assert.equal(duel.fighters[0].maxHP, kits.sagittarius.hp);
  assert.equal(sim.createBattle([champion({ startHp: 9999 }), hound()], 1).fighters[0].hp, kits.sagittarius.hp);
});

test('two blessings both work, with their own numbers', () => {
  const seen = new Set<string>();
  const blessings = { ember: { burnShare: .6 }, leech: { share: .5 }, ward: { share: .1 }, swift: { charges: 2, recharge: .5 } };
  for (let seed = 1; seed <= 20; seed++) {
    const duel = sim.createBattle([champion({ blessings, startHp: 100 }), slot('Brute', 'tomb-brute', { hp: 400 })], seed);
    const hero = duel.fighters[0];
    assert.equal(hero.ward, Math.round(hero.maxHP * .1));
    assert.equal(hero.maxCharges, 4);
    assert.equal(duel.events.filter((e: any) => e.type === 'boon').length, 4);
    play(duel, e => {
      if (e.type === 'heal' && e.name === 'Blood Thirst') seen.add('leech');
      if (e.type === 'signature' && e.boon && e.kind === 'burn') seen.add('ember');
    });
  }
  assert.deepEqual([...seen].sort(), ['ember', 'leech']);
});

test('one boon and the same blessing with no numbers of its own play alike', () => {
  for (const boon of ['ember', 'storm', 'leech', 'ward', 'fury', 'swift']) {
    const run = (extra: object) => {
      const log: string[] = [];
      play(sim.createBattle([champion(extra), slot('Varro', 'murmillo')], 9), e => log.push(JSON.stringify(e)));
      return log;
    };
    assert.deepEqual(run({ blessings: { [boon]: {} } }), run({ boon }), boon);
  }
});

test('boss phases fire once each, call their wave and can both be crossed by one blow', () => {
  const phases = [{ below: .6, name: 'The Pack Answers', wave: 1 }, { below: .3, name: 'Unchained', haste: 1.25 }];
  const make = () => sim.createBattle([champion({ hp: 2000 }), slot('Boss', 'gate-hound', { phases, size: 1.85 })], 4, 'temple',
    { waves: [{ when: 'phase', slots: [hound('Whelp'), hound('Whelp II')] }] });

  const duel = make();
  duel.fighters[1].hp = duel.fighters[1].maxHP * .2;
  duel.events.length = 0;
  sim.step(duel, 1 / 60);
  assert.deepEqual(duel.events.filter((e: any) => e.type === 'phase').map((e: any) => e.name), ['The Pack Answers', 'Unchained']);
  assert.equal(duel.fighters[1].haste, 1.25);
  assert.equal(duel.fighters.length, 4);
  duel.events.length = 0;
  const fired: string[] = [];
  play(duel, e => { if (e.type === 'phase' || e.type === 'spawn') fired.push(e.type); });
  assert.deepEqual(fired, []);

  // A boss killed outright calls nobody.
  const quick = make();
  fall(quick, 1);
  sim.step(quick, 1 / 60);
  assert.equal(quick.fighters.length, 2);
});
