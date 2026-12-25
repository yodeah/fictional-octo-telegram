import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fighterFrom, lineup } from '../src/rules/build.ts';
import type { Loadout } from '../src/rules/combat.ts';
import { BOONS, BOON_KEYS, boonFor, boonsOf, withBoons } from '../src/rules/boons.ts';

const load = createRequire(import.meta.url);
const { boons } = load('../public/engine/data.js');
const sim = load('../public/engine/sim.js');

const stats = { a: 14, s: 14, d: 10, r: 1, m: 1 };
const gear: Loadout = { weapon: 'sword@1', shield: 'buckler@1', armor: 'leather@1', charm: null };
const pair = () => lineup(fighterFrom('Left', 30, stats, gear), fighterFrom('Right', 30, stats, gear));

function run(slots: ReturnType<typeof pair>, seed: number) {
  const duel = sim.createBattle(slots, seed, 'temple');
  const start = duel.fighters.map((f: { ward: number; wardColor?: string; maxCharges: number }) => ({ ward: f.ward, wardColor: f.wardColor, charges: f.maxCharges }));
  const events: { type: string; who: number; name?: string; kind?: string; boon?: boolean; key?: string }[] = [...duel.events];
  while (duel.winner === null && duel.time < 90) {
    sim.step(duel, 1 / 60);
    events.push(...duel.events);
    duel.events.length = 0;
  }
  return { events, start };
}
const blessed = (key: string) => pair().map(s => s.team === 0 ? { ...s, entry: { ...s.entry, boon: key } } : s);

test('GIVEN the engine boon list WHEN a bout draws its boons THEN they match and each side draws from the seed', () => {
  assert.deepEqual(Object.keys(boons).sort(), [...BOON_KEYS].sort());
  for (const key of BOON_KEYS) assert.equal(BOONS[key]!.name, boons[key].name);
  const slots = withBoons(pair(), 42);
  assert.deepEqual(withBoons(pair(), 42), slots);
  assert.equal(slots[0]!.entry.boon, boonFor(42, 0));
  assert.equal(boonsOf(slots)[1]!.name, BOONS[boonFor(42, 1)]!.name);
  // Every boon comes up over enough bouts.
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => boonFor(i, 0))).size, BOON_KEYS.length);
});

test('each boon does what it says in a bout', () => {
  const fired = (key: string, check: (r: ReturnType<typeof run>) => boolean) =>
    [1, 2, 3, 4, 5, 6].some(seed => check(run(blessed(key), seed)));
  assert.ok(fired('leech', r => r.events.some(e => e.type === 'heal' && e.who === 0 && e.name === 'Blood Thirst')));
  assert.ok(fired('storm', r => r.events.some(e => e.type === 'signature' && e.boon && e.kind === 'arc')));
  assert.ok(fired('ember', r => r.events.some(e => e.type === 'signature' && e.boon && e.kind === 'burn')));
  const ward = run(blessed('ward'), 1), swift = run(blessed('swift'), 1);
  assert.ok(ward.start[0].ward > 0 && ward.start[1].ward === 0);
  // The renderer draws a ward in its colour, so a boon's ward needs one.
  assert.match(ward.start[0].wardColor ?? '', /^#[0-9a-f]{6}$/);
  assert.equal(swift.start[0].charges, swift.start[1].charges + 1);
  assert.ok(ward.events.some(e => e.type === 'boon' && e.who === 0 && e.key === 'ward'));
  // An unblessed lineup announces nothing.
  assert.ok(!run(pair(), 1).events.some(e => e.type === 'boon' || e.boon));
});
