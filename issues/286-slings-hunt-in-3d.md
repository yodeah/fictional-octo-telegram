---
title: Slings hunt in 3D
status: in-progress
depends_on: []
priority: 59.9
tokens: 120k
tags: [open-issue, in-progress]
source: docs/game-3d-parallel-plan.md
---

Package 1, lane MOVES, of the [parallel plan](../docs/game-3d-parallel-plan.md#round-1--no-hunt-left-in-2d). The sling is the last weapon that sends a hunt back to the 2D arena.

- A slinger of his own (`sling.cjs`, `sling.py`), built like the [archer](../docs/game-3d-progress.md#good-to-know): whirl, loose and lob, and the shared reactions.
- With somebody next to him he only uses close moves, and gives up a throw he had begun, as the archer does.
- The sling in `HELD` of `idle/src/rules/figures.ts`, for the plain one and every named one. Nothing of it in the showcase's line-ups.

**Done when**

- [ ] no weapon in the game leaves `huntFigures` without a figure, and a test says so
- [ ] at least six attacks can be told apart by their outline alone; windup, contact and recovery each read in one paused frame; guard, hurt and both deaths are there
- [ ] the cords and the pouch follow the hand and go through neither head, arm nor ground; the stone leaves from the pouch at the moment of release and hits the body it is aimed at
- [ ] every close blow meets the body it hits, and flash and blood begin there
- [ ] up close he never begins a throw
- [ ] man, woman and between wear it, and `live-limbs.test.ts` passes for the new rig
- [ ] real hunts with kills of 3, 4 and 12 s end on time
- [ ] bouts of the named fighters are the same as before, event by event
- [ ] looked at in hunts at 375 × 812 and 1280 × 800, at normal speed and slowly, without errors in the console
