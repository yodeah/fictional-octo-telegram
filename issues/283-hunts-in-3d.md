---
title: Show hunts in 3D when both fighters have a model
status: on-hold
depends_on: [282]
priority: 50.8
tokens: 80k
tags: [open-issue, on-hold]
source: docs/game-3d-plan.md
---

**On hold until the user says that 3D fighters may go into the game** ([AGENTS.md](../AGENTS.md#arena-art-direction)). Before that, look at the
[iPhone check](../docs/game-3d-plan.md#before-stage-1-one-look-on-the-iphone).

[Stage 1, step 3](../docs/game-3d-plan.md#how-it-fits-together), with the [table of stand-ins](../docs/game-3d-plan.md#who-stands-in-for-whom).

1. Take what plays a bout out of `showcase.js` into a script that both pages use. Same seeds, same bouts in the showcase.
2. The table from a game fighter to a 3D figure, or "not yet", with the Restless Shade and the Shade Reaver.
3. Load scripts, models and arena with the first 3D hunt and keep them for offline use, outside the app's install. Load only the motion of a rig whose body nobody sees.
4. Let the renderer change between the game's maps and the lava arena.
5. Fit a 3D bout to the kill: right length, normal speed, the shade wins. Work it out in the pause before.
6. A switch "3D fights" on the hunt window, off at first. Without WebGL 2, after a failed download or on a device that stays slow, the 2D fight is shown.

**Done when** a shade with a sword sees both enemies in 3D at 375 and 1280 px, small and full screen; the enemy falls as the kill lands, also in the first ten kills; XP, loot and the save are
the same with the switch on or off; a 2D bout watched over a 3D hunt works both ways; and frame times on a phone are written into [performance.md](../docs/performance.md).
