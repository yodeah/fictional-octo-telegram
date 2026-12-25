// The renderer's canvas calls, held to what it made before it was split into files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { digest, SCENARIOS } from './render-scenarios.ts';

const pins: Record<string, { digest: string; ops: number }> =
  JSON.parse(readFileSync(new URL('./fixtures/render-traces.json', import.meta.url), 'utf8'));

for (const scenario of SCENARIOS) {
  test(`GIVEN the seeded ${scenario.name} scenario WHEN it is drawn THEN every canvas call matches the pinned trace`, () => {
    assert.deepEqual(digest(scenario), pins[scenario.name]);
  });
}
