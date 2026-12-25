// The sprite painter's canvas calls, held to what it made before it was split into files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest, SCENARIOS } from './sprite-scenarios.ts';

const pins: Record<string, { digest: string; ops: number }> =
  JSON.parse(readFileSync(new URL('./fixtures/sprite-traces.json', import.meta.url), 'utf8'));

for (const scenario of SCENARIOS) {
  test(`GIVEN the ${scenario.name} sprites WHEN they are baked THEN every canvas call matches the pinned trace`, () => {
    assert.deepEqual(digest(scenario), pins[scenario.name]);
  });
}
