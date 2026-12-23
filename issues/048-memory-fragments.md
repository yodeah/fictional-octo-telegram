---
title: Memory fragments
status: open
depends_on: []
priority: 3.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** rare memory fragments from the hunt tell the shade's own story, page by page.

## What happens now

The story shows three glimpses of the living world (`story.ts`, `Glimpse.tsx`), and after the last chapter nothing more is told. The Encyclopedia (`Encyclopedia.tsx`) is a flat, searchable list of articles; it already reads the save (`load`).

## What to do

1. 24 fragments, 8 per zone, in `idle/src/rules/memories.ts`: `{ id, zone, title, text }`, 40–70 words each, in the first person, together one story: who the gladiator was, who they fought for, how they died on the sand, who left the obol. No redemption; the closest is a glance at the living world.
2. A drop of 1 in 1,500 kills in the zone, only fragments not yet owned, decided from `hash(seed:memory:kills)` so the hunt's random numbers don't shift. Stored in `shade.memories?: string[]`, not in the Pack.
3. A Journal line of kind `rare` and a line on the away card.
4. An "Your life" page in the Encyclopedia: 24 places, found ones readable, others as "A memory from the Molten Forge".
5. A full zone gives a relic with 6 points in all; all 24 give a title if titles exist (issue 057), otherwise a look at the sky (`Glimpse`).

## Watch out for

- At about 2,400 kills a day, 1 in 1,500 is 1.6 fragments a day. With fewer left, each takes no longer, so a zone fills in about five days of hunting there. Check that against the days spent in each zone in `tools/pacing.js`.
- `advance` runs per kill up to 48 h: only compute the hash when the zone isn't full.
- Read the three existing glimpses before writing, and don't contradict them.

## Done when

- Tests: no duplicates, split spans equal one span, old saves load. The texts read well one after another.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
