---
title: Molten Forge hunts take place at Skull Gate
status: done
depends_on: []
priority: 59.7
tokens: 50k
tags: [done]
source: docs/game-3d-parallel-plan.md
---

Package 3, lane ARENA, of the [parallel plan](../docs/game-3d-parallel-plan.md#round-1--no-hunt-left-in-2d). All three zones are the lava arena today. Skull Gate exists, but only in the showcase (`?arena=skull`).

- Each zone names its arena in the rules, as plain data with a test. Temple and garden keep the lava arena until they have their own (packages 7 and 12), which then is one more entry.
- The hunt page opens the arena it is told to, and can change it when the shade moves to another zone without leaving the hunt window.
- PAGE runs nothing in this round, so `hunt-3d.js`, `huntStage.ts` and `HuntFight3D.tsx` may be changed for this, and for nothing else.

**Done when**

- [x] every hunt in the Molten Forge is at Skull Gate, every other one in the lava arena
- [x] only the arena that is needed is downloaded, checked in the network list; its small version for phones is at most 1 MB
- [x] changing between zones, also while an arena is still loading, always ends in the right one, with the right fighters
- [x] an arena seen once is there offline; if it cannot be fetched, the hunt falls back to 2D and comes back to 3D on reconnect, as before
- [x] fighters stand out from the ground at the hunt's closer camera, small window and full screen, and nothing hides them
- [x] the showcase looks and plays as before, with both arenas, and the same seed gives the same bout
- [x] looked at in hunts at 375 × 812 and 1280 × 800, at normal speed and slowly, without errors in the console

## Result

Done in `0265bc0`.

- **Try:** hunt a Forge Thrall in the Molten Forge, small and with **Full screen**, then hunt in another stage.
- **Left:** a fire in the corner can cover part of a name near the front rail. The red `lesser` is the hardest to see before the lava.
- **Unchecked:** a real phone, Safari and Firefox. Looked at as still pictures .1 s apart, and as frame times (60 fps in a headless Chrome on a Mac), not as moving video.
