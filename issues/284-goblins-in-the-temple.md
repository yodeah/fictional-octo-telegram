---
title: Goblins and skeletons to hunt in the Drowned Temple
status: on-hold
depends_on: [283]
priority: 51.6
tokens: 25k
tags: [open-issue, on-hold]
source: docs/game-3d-plan.md
---

**On hold with [283](283-hunts-in-3d.md).**

[Stage 1, step 4](../docs/game-3d-plan.md#stage-1--the-first-hunts). Two new enemies with the 3D models we have: **Goblin** (level 3) and **Skeleton** (level 8), both with sword, round shield and leather.

- Portraits are the pictures in `sprites/showcase/`. In the 2D arena they look like any fighter with that gear: no new 2D art.
- Stats, XP, obols and drops follow the formulas for their level. Run `idle/tools/pacing.js` before and after: levels 1 to 12 may not get more than 5% faster or slower.
- Slayer tasks, "Move to a better safe hunt", the landing's goals and the tutorial still make sense with two more enemies.
- Encyclopedia and `docs/mechanics.md` in the same commit.

**Done when** a new shade can hunt both, each in 3D and in 2D, and old saves load unchanged.
