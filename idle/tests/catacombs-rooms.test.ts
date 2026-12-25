// The room pool: every template and its mirror is sound, and a run shuffles them without repeating.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { doorsFor, DUNGEONS, enterDoor, roomPool, startRun, takeBoon, type DungeonId, type Run } from '../src/rules/catacombs.ts';
import { bout, ROOM_KEYS } from '../tools/rooms.ts';

interface Spot { x: number; y: number }
interface Obstacle extends Spot { x2?: number; y2?: number; r: number }
interface Room { theme?: string; a: number; b: number; obstacles: Obstacle[]; trapSpots?: Spot[]; doorSpots?: Spot[] }
const { maps } = createRequire(import.meta.url)('../public/engine/data.js') as { maps: Record<string, Room> };
const dungeons = [1, 2, 3] as DungeonId[];

test('rooms stay out of the Fight Sim lists', () => {
  assert.deepEqual(Object.keys(maps), ['temple', 'forge', 'garden']);
});

test('each dungeon draws from six rooms or more, and every one exists with a mirror', () => {
  for (const d of dungeons) {
    assert.ok(roomPool(d).length >= 6);
    assert.equal(roomPool(d)[0], DUNGEONS[d].map);
  }
  for (const key of ROOM_KEYS) assert.equal(maps[key]?.theme, key.split(/[-~]/)[0], key);
});

const gap = (o: Obstacle, p: Spot) => {
  const dx = (o.x2 ?? o.x) - o.x, dy = (o.y2 ?? o.y) - o.y;
  const t = dx || dy ? Math.max(0, Math.min(1, ((p.x - o.x) * dx + (p.y - o.y) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p.x - o.x - dx * t, p.y - o.y - dy * t) - o.r;
};

test('GIVEN every catacomb room WHEN its layout is read THEN fighters, traps and doors have clear floor', () => {
  for (const key of ROOM_KEYS) {
    const room = maps[key];
    // The champion starts at (-6, 0), a boss at (6, 0) and up to five creatures in a line beside it.
    const starts = [{ x: -6, y: 0 }, ...[0, 1.6, 3.2, 4.8].flatMap(y => [{ x: 6, y }, { x: 6, y: -y }])];
    for (const spot of starts) for (const o of room!.obstacles) assert.ok(gap(o, spot) > .7, `${key}: start ${spot.x},${spot.y}`);
    for (const [name, spots] of [['trap', room!.trapSpots], ['door', room!.doorSpots]] as const) {
      assert.ok(spots!.length >= 3, `${key}: ${name} spots`);
      for (const spot of spots!) {
        assert.ok(Math.hypot(spot.x / room!.a, spot.y / room!.b) < .95, `${key}: ${name} spot on the floor`);
        for (const o of room!.obstacles) assert.ok(gap(o, spot) > .5, `${key}: ${name} spot ${spot.x},${spot.y}`);
      }
    }
  }
});

test('nobody gets stuck: every bout ends, and none goes quiet for long', () => {
  // tools/rooms.ts runs 100 bouts a room; this is a sample of them.
  for (const key of ROOM_KEYS) for (let i = 0; i < 6; i++) {
    const { winner, quiet } = bout(key, i);
    assert.notEqual(winner, null, `${key} bout ${i} timed out`);
    assert.ok(quiet < 25, `${key} bout ${i}: nothing happened for ${Math.round(quiet)} s`);
  }
});

/** The rooms a run shows, taking the first door each time and never fighting. */
function roomsOf(run: Run): string[] {
  const seen: string[] = [];
  while (run.room < run.length) {
    const doors = doorsFor(run);
    const floors = doors.filter(d => d.kind !== 'font').map(d => d.layout);
    assert.ok(new Set(floors).size <= 1, 'every fight behind these doors is on the same floor');
    enterDoor(run, 0);
    if (run.door!.kind !== 'font') seen.push(run.door!.layout);
    if (run.phase === 'boon') takeBoon(run, 0);
    run.phase = 'doors';
  }
  return seen;
}

test('a run never repeats a room back to back, or at all until the pool is used up', () => {
  const flips = new Set<boolean>(), shown = new Set<string>();
  for (const d of dungeons) for (let seed = 1; seed <= 500; seed++) {
    const run = startRun(d, 30, 500, seed);
    const rooms = roomsOf(run), where = `dungeon ${d} seed ${seed}: ${rooms}`;
    const plain = rooms.map(key => key.replace('~', ''));
    assert.ok(plain.every((key, i) => key !== plain[i - 1]), where);
    assert.equal(plain.at(-1), `${DUNGEONS[d].map}-gate`, where);
    const pooled = plain.slice(0, -1), size = roomPool(d).length;
    for (let i = 0; i < pooled.length; i += size) {
      assert.equal(new Set(pooled.slice(i, i + size)).size, pooled.slice(i, i + size).length, where);
    }
    rooms.forEach(key => { flips.add(key.endsWith('~')); shown.add(key); });
    assert.deepEqual(roomsOf(startRun(d, 30, 500, seed)), rooms);
  }
  assert.equal(flips.size, 2);
  assert.equal(shown.size, ROOM_KEYS.length);
});
