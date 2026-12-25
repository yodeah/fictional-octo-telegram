---
title: Show the Bellows Keeper’s whole chimney
status: done
depends_on: []
priority: 20.0
tokens: 1k
tags: [done]
source: tasks.md
---

Follow the [Catacombs review prompt](../tasks.md#169--show-the-bellows-keepers-whole-chimney) for the Bellows Keeper from the front.

**Done when:** No creature is cut off at the edge of its picture in any facing or pose.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `bd95f86`, deployed; the live `/idle/` page serves the new build.

The chimney’s point was pushed inside the draw callback, which runs after the picture has been measured. It is now
pushed before. `?edges` also found soft glows clipped on the Bellows Keeper, the Pale Warden, the Gate Hound and the
Tomb Brute, so a creature’s picture now grows to hold its glows. Before: 2276 of 12544 frames touched an edge.
After: none, at 100 px per unit, normal and elite.

**What to try:** `npm run build && npm run preview` in `idle/`, open `/sprite-preview.html`, set Show to Bellows
Keeper and Facing to Front. For the check itself, serve the repository root and open `tools/sprites.html?edges`
(it takes a few minutes). The gallery also leaves room above creature sheets now, so a boss’s head is not clipped.

**Left unchecked:** the Keeper inside a Catacombs run or on a real phone (checked in the sprite preview at both
sizes, and a `?preset=pack` bout ran to the end without console errors). `?edges` was not run below 100 px per unit.
