// The Infamy (PK points) board: bots' raids over time (rules/bots.ts botInfamy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botInfamy, makeBots } from '../src/rules/bots.ts';

const T0 = Date.UTC(2026, 10, 28, 12), HOUR = 3600000;

test('GIVEN bots past protection WHEN time passes THEN they earn Infamy steadily and the same for the same world', () => {
  const bots = makeBots(42, T0);
  for (const bot of bots) {
    assert.equal(botInfamy(bot, bot.joined + 71 * HOUR), 0, bot.name);
    assert.ok(botInfamy(bot, T0 + 24 * HOUR) >= botInfamy(bot, T0), bot.name);
  }
  const top = bots.map(b => botInfamy(b, T0)).sort((a, b) => b - a);
  assert.ok(top[0]! > 300 && top[0]! < 5000, `top Infamy ${top[0]}`);
  assert.ok(top[120]! < top[0]! / 4, 'most bots rarely raid');
  assert.deepEqual(makeBots(42, T0).map(b => botInfamy(b, T0)), bots.map(b => botInfamy(b, T0)));
});
