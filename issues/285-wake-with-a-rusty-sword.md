---
title: Wake in hell with a rusty sword in hand
status: on-hold
depends_on: [281, 282, 283, 284]
priority: 52.7
tokens: 15k
tags: [open-issue, on-hold]
source: docs/game-3d-plan.md
---

**On hold with [283](283-hunts-in-3d.md).**

[Stage 1, step 5](../docs/game-3d-plan.md#stage-1--the-first-hunts). A new weapon, the Rusty sword: Varro's blade in rust, worse than bronze. A new shade wakes with it equipped, so the first fight of the game is in 3D.

- It moves like the sword (`base: 'sword'`). Start at 9 damage, between bare hands (6) and the Bronze sword (13), and check the first ten kills with the pacing tool.
- One metal only, never sold by the Sutler or forged, worth next to nothing. Goblins drop it now and then.
- The first kill still drops the Bronze sword. The tutorial says to swap rust for bronze.
- Shades that exist keep what they have. Follow the [save protocol](../docs/architecture-plan.md#save-schema-migrations) if the format is touched.
- Item picture, Encyclopedia and `docs/mechanics.md` in the same commit.

**Done when** a new shade holds the rusty sword from the first second, sees it in the first 3D hunt, and sees a different blade after equipping bronze. Bronze can share the clean blade until
the metals get finishes in stage 2.
