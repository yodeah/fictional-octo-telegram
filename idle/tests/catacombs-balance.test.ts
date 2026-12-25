// The catacombs stay about as hard as they were tuned (docs/catacombs.md): wide bands over few runs,
// so a later engine change can't break the mode unnoticed. tools/catacombs.ts gives the real figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tally } from '../tools/catacombs.ts';

// The targets (I 80–95, II 40–65, III 25–50) with 15 points to spare each way.
const bands = [[65, 100], [25, 80], [10, 65]];

test('GIVEN level 30 builds WHEN every path runs each dungeon THEN clear rates stay in their bands', () => {
  const clears = [0, 0, 0];
  for (const path of ['blade', 'bow', 'staff'] as const) {
    bands.forEach(([low, high], i) => {
      const clear = tally(path, (i + 1) as 1 | 2 | 3, 30, 30).clear * 100;
      clears[i]! += clear / 3;
      assert.ok(clear >= low! && clear <= high!, `${path} dungeon ${i + 1}: ${Math.round(clear)}%, wanted ${low}–${high}%`);
    });
  }
  assert.ok(clears[0]! > clears[1]! && clears[1]! > clears[2]!, `I ${clears[0]}, II ${clears[1]}, III ${clears[2]}`);
});
