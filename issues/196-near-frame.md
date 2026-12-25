---
title: Frame the phone picture with near shapes
status: open
depends_on: [189]
priority: 64
tokens: 5k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** the picture has a front, a middle and a back.

## What to do

1. Two or three large, dark, soft shapes at the bottom corners, nearer than the ring: heads and a raised hand of the front row, a broken column, hanging chain or leaves, by arena.
2. They move a little more than the floor when the camera moves, at most 4% of the screen, and fade when a fighter comes near.
3. On a wide screen keep them in the corners only.

## Watch out for

- Never over a fighter, a bar, a floor warning or a button. If that can't be kept, leave a side empty.
- Not in the live hunt's small picture if it feels crowded there.

## Done when

- Three bouts at 375x812 never have a fighter covered by a near shape, and the picture looks deeper side by side with the old one.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
