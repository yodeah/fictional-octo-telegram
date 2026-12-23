---
title: Fighters show damage
status: open
depends_on: []
priority: 3.6
tokens: 14k
tags: [open-issue, ready]
source: fighting-ideas.md
---
**Goal:** you can see who is losing: blood and torn armor build up as life drops.

## What happens now

A fighter at 1 life looks as clean as at the bell. The only wear is on shields: `spec.cracks` counts lost shield hits and is part of the sprite cache key. `specOf` in
`render.js` builds the spec each frame, and `bake` in `sprites.js` has a pass for extras drawn last (`late`).

## What to do

1. Add `wounds` (0, 1, 2) to `specOf`: 1 below 60% life, 2 below 30%. Add `bloody` (0 or 1) for a blade that has drawn blood: set it in `onEvent` when `e.by` lands a
   non-magic, non-glancing hit with a melee weapon. Put both in the cache key.
2. Wounds, drawn in `figure` after the torso and limbs: step 1 is two short gashes and a stain on chest and thigh; step 2 adds a head wound, a larger stain and a torn or dented edge on
   the armor. Use fixed places per step, clipped to the body as `clipToTorso` does, so frames don't flicker.
3. Bloody weapon: a red gradient on the outer third of blades and points; a dark smear on blunt heads; nothing on bows and staves.
4. Healing back above a threshold plus 5% steps down again, so the look doesn't flip back and forth.
5. Reset `bloody` in `reset()`. In a Catacombs run the wounds follow the carried life by themselves.

## Watch out for

- The cache holds 1,400 frames at about 0.4 MB each on a phone. Six looks per fighter mean more baking in mid-bout: bake the new step's idle and run frames over a few
  frames, as `warm` does for creatures, to avoid a stutter at 60% and 30%.
- Creatures are not included.
- AGENTS.md art direction: readable at arena distance, stylized, no anatomical close-ups.

## Done when

- At 375x812 the three stages are clear on plate, leather, robes and a bare body, on both teams.
- No visible hitch when a fighter crosses a threshold.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
