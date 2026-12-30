// The bot world behind the Highscores and Hunt ranks: shared for ten seconds, with your own row live.
import './encyclopedia-harness.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botAt, botInfamy, botPit, makeBots, type BotView } from '../src/rules/bots.ts';
import { sampleShade } from '../src/rules/build.ts';

Object.assign(globalThis, { addEventListener() {}, history: { state: null } });
const { useWorld } = await import('../src/ui/Board.tsx');
const T = 500 * 86400000;

/** Every bot's row worked out afresh, as the boards show it. */
function plain(seed: number, created: number, at: number) {
  return makeBots(seed, created).map(b => botAt(b, at)).filter((v): v is BotView => !!v).map(v => ({
    botId: v.bot.id, name: v.bot.name, level: v.level, totalXp: v.totalXp, stats: v.stats, cl: v.cl, you: false,
    style: v.bot.arch.name, hunting: v.hunting.name, infamy: botInfamy(v.bot, at),
    pitNet: botPit(v.bot, at, v.level).net, pitBest: botPit(v.bot, at, v.level).best
  }));
}
function probe(seed = 11) {
  const shade = sampleShade('Probe', 33, 'blade', seed);
  shade.created = T - 10 * 86400000;
  return shade;
}

test('GIVEN a shade among the bots WHEN the world is read THEN every row, the rank and the rival match a fresh count', () => {
  const shade = probe(), world = useWorld(shade, T + 1234);
  const rows = plain(shade.seed, shade.created, T);
  assert.deepEqual(world.entries.slice(1), rows);
  const above = rows.filter(r => r.totalXp >= shade.totalXp).sort((x, y) => y.totalXp - x.totalXp);
  // A tie goes to you: you are listed first and the order is stable.
  const strictly = above.filter(r => r.totalXp > shade.totalXp);
  assert.equal(world.rank, strictly.length + 1);
  assert.equal(world.total, rows.length + 1);
  assert.deepEqual(world.rival, strictly.at(-1) ?? null);
});

test('GIVEN the world read once WHEN another screen asks within ten seconds THEN the bot rows are shared and yours is current', () => {
  const shade = probe(23), first = useWorld(shade, T);
  shade.totalXp = first.entries[1]!.totalXp;
  shade.infamy = 77;
  const again = useWorld(shade, T + 9999);
  assert.equal(again.entries[1], first.entries[1]);
  assert.equal(again.views, first.views);
  assert.equal(again.bots, first.bots);
  assert.equal(again.entries[0]!.infamy, 77);
  assert.notEqual(again.rank, first.rank);
});

test('GIVEN the world read once WHEN the next ten seconds begin or another shade asks THEN it is worked out again', () => {
  const shade = probe(31), first = useWorld(shade, T);
  const later = useWorld(shade, T + 10000);
  assert.notEqual(later.entries[1], first.entries[1]);
  assert.equal(later.bots, first.bots);
  assert.deepEqual(later.entries.slice(1), plain(shade.seed, shade.created, T + 10000));
  const other = probe(32);
  assert.deepEqual(useWorld(other, T + 10000).entries.slice(1), plain(other.seed, other.created, T + 10000));
  const moved = probe(32);
  moved.created -= 86400000;
  assert.deepEqual(useWorld(moved, T + 10000).entries.slice(1), plain(moved.seed, moved.created, T + 10000));
});
