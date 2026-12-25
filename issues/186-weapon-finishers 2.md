---
title: Add rare finishers for each weapon family
status: open
depends_on: [17, 185]
priority: 77
tokens: 16k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** about one death in twelve is one you tell someone about.

## What to do

Build the seven weapon finishers in the table of the [arena look plan](../docs/arena-look-plan.md#fighters-proposals): The Sand Nail, Split the Board, Bare-Headed, The Last Bow, Crest and All, Pinned Shadow and Ash to Ash.

1. Choose from `hash` of the bout's seed and time, so a replay shows the same one. 1 in 12 deaths of a non-monster; severing in at most 1 in 40.
2. A finisher is a list of steps (pose, moment, loose piece, effect) on top of the falls of issue 017 and the staging of 185, not a new system for each.
3. Loose pieces (helmet, shield half, standing shaft, crest) are small sprites with a short flight that end in the blood layer.
4. Show its name once, small, where the label of a technique appears.
5. Pick only what fits: no Split the Board without a shield, no Bare-Headed without a helmet.
6. Add the finishers to the Encyclopedia and `docs/mechanics.md`.

## Watch out for

- AGENTS.md: brief, stylized, no close-ups, no lingering. The body lies still afterwards.
- With `prefers-reduced-motion`, use the plain falls.
- Issue 015 (crowd favor) wants to force the rarest: keep the choice in one function.

## Done when

- Each finisher can be forced in the Fight Sim with a URL parameter, reads at 375x812 and lasts under 2 s.
- In 200 seeded deaths the rates are within a third of the target.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
