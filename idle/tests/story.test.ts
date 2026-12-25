import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locationOpen } from '../src/rules/locations.ts';
import { nextQuest } from '../src/rules/next.ts';
import { news } from '../src/rules/seen.ts';
import { newShade } from '../src/rules/shade.ts';
import {
  activeChapter, chapterDone, chapterOffered, chapters, claimStep, currentStep, progress, readyStoryKey, challenge, stepGoal, stepReady, storyKill, winDuel
} from '../src/rules/story.ts';
import { enemyById } from '../src/rules/enemies.ts';
import { itemCount } from '../src/rules/gear.ts';

const now = Date.UTC(2026, 11, 5);

test('GIVEN every chapter WHEN its steps are read THEN it mixes hunting, delivery and a local boss duel', () => {
  for (const c of chapters) {
    assert.deepEqual(c.steps.map(s => s.goal.kind), ['kills', 'deliver', 'duel']);
    const duel = c.steps[2]!.goal;
    assert.ok(duel.kind === 'duel' && enemyById(duel.boss)?.zone === c.zone);
  }
});

test('GIVEN an older save WHEN loaded THEN Forge kills stay and an open Garden completes The Last Ember', () => {
  const mid = newShade('Old', 'blade', now, 1);
  mid.crossingChapter = 3;
  mid.forgeKills = 7;
  assert.equal(progress(mid, 'ember').count, 7);
  assert.equal(currentStep(mid, chapters[0]!)!.title, chapters[0]!.steps[0]!.title);
  const deep = newShade('Deep', 'blade', now, 1);
  deep.crossingChapter = 3;
  deep.deepestLocation = 'garden';
  assert.ok(chapterDone(deep, 'ember'));
  assert.ok(chapterOffered(deep, chapters[1]!));
  assert.equal(activeChapter(deep)!.id, 'gate');
});

test('GIVEN a chapter WHEN played from kills to delivery to duel THEN the Garden gate ends the story', () => {
  const shade = newShade('Test', 'blade', now, 1);
  assert.equal(activeChapter(shade), null);
  shade.crossingChapter = 3;
  const ember = chapters[0];
  for (let i = 0; i < 12; i++) storyKill(shade, 'forge');
  storyKill(shade, 'temple');
  assert.equal(progress(shade, 'ember').count, 10);
  assert.ok(stepReady(shade, ember!));
  assert.equal(readyStoryKey(shade), 'ember:0');
  shade.seen = { items: {} };
  assert.ok(news(shade).hunt);
  assert.equal(nextQuest(shade)!.ready, true);
  assert.match(claimStep(shade, 'ember', 'temple', now)!, /not ready/);
  const purse = shade.purse;
  assert.equal(claimStep(shade, 'ember', 'forge', now), null);
  assert.equal(shade.purse, purse + ember!.steps[0]!.reward);
  assert.match(stepGoal(shade, ember!), /Deliver 10 Grave-steel scrap: 0 \/ 10/);
  // Kills no longer count once the step asks for something else.
  storyKill(shade, 'forge');
  assert.equal(progress(shade, 'ember').count, 0);
  shade.pack['scrap.3'] = 10;
  assert.equal(claimStep(shade, 'ember', 'forge', now), null);
  assert.equal(shade.pack['scrap.3'], undefined);
  assert.match(winDuel(shade, 'gate')!, /no duel/);
  // Each challenge is a fresh bout.
  const duel = ember!.steps[2]!.goal;
  assert.ok(duel.kind === 'duel');
  assert.equal(challenge(shade, 'ember'), duel.seed);
  assert.equal(challenge(shade, 'ember'), duel.seed + 1);
  assert.equal(challenge(shade, 'gate'), null);
  assert.equal(locationOpen(shade, 'garden'), false);
  assert.equal(winDuel(shade, 'ember'), null);
  assert.equal(claimStep(shade, 'ember', 'forge', now), null);
  assert.equal(locationOpen(shade, 'garden'), true);

  const gate = chapters[1];
  assert.equal(activeChapter(shade)!.id, 'gate');
  for (let i = 0; i < 15; i++) storyKill(shade, 'garden');
  assert.equal(claimStep(shade, 'gate', 'garden', now), null);
  shade.pack['scrap.4'] = 10;
  assert.equal(claimStep(shade, 'gate', 'garden', now), null);
  assert.equal(winDuel(shade, 'gate'), null);
  assert.equal(claimStep(shade, 'gate', 'garden', now), null);
  assert.ok(chapterDone(shade, 'gate'));
  assert.equal(activeChapter(shade), null);
  assert.equal(currentStep(shade, gate!), null);
});

test('story goals count countable scrap in the plural and leave mass nouns alone', () => {
  assert.equal(itemCount('scrap.4', 10), '10 Obsidian shards');
  assert.equal(itemCount('scrap.4', 1), '1 Obsidian shard');
  assert.equal(itemCount('scrap.3', 10), '10 Grave-steel scrap');
  assert.equal(itemCount('scrap.8', 5), '5 Lantern-gold flakes');
});
