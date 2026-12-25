---
title: Lift the shadow over phone fights
status: done
depends_on: []
priority: 20.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#157--lift-the-shadow-over-phone-fights) for every arena on a phone held upright.

**Done when:** The edge shadow never darkens a fighter or a damage number at any canvas shape.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `274d5da`, deployed to Pages (run 51632394019); the live `/idle/` page serves it.

- The shadow is now drawn over the scenery and under everything that fights, so fighters, life bars and damage
  numbers are never darkened. On portrait canvases it is a soft oval of the canvas's shape.
- Landscape canvases use the same gradient as before. Pillars, braziers, crates and drifting mist near the edges are
  no longer dimmed, so they look a little brighter than before on a desktop.

**Try:** on a phone held upright, **Hunt** → **Full screen** or **Watch a kill**, or a Fight Sim bout.

**Checked** in the Chromium preview: draw order on all three maps at 16:9 and height-to-width 1.1 to 2.0 (no damage
number drawn under the shadow), before and after pictures, a hunt, Watch a kill, a Fight Sim bout to the end and the
catacomb pack bout, at 375 x 812 and 1280 x 800, with no console errors.

**Not checked:** a real phone, Safari or Firefox, frame rates, 2v2, the Cinder Pit, the technique demo and the
Catacombs screens inside the app.
