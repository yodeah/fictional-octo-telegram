// Every technique on the Techniques page has a staged clip: a seed in which it fires in the arena sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { findDemo, type DemoSim } from '../src/rules/techniqueDemo.ts';
import { milestones, type MilestoneId } from '../src/rules/milestones.ts';

const sim = createRequire(import.meta.url)('../public/engine/sim.js') as DemoSim;

test('each technique has a clip where it fires', () => {
  for (const id of Object.keys(milestones) as MilestoneId[]) {
    const demo = findDemo(sim, id);
    assert.ok(demo.found, `${id} never fires in the staged bout`);
    assert.ok(demo.end - demo.start >= 2.5, `${id} clip is too short`);
  }
});
