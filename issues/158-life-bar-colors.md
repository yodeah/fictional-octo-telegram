---
title: Match the life bars to the fighters
status: done
depends_on: []
priority: 15.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#158--match-the-life-bars-to-the-fighters) for hunt.

**Done when:** A fighter has the same color in the arena and on every life bar.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `8bfb668`, pushed and deployed; the live `/idle/` page serves the same bundle as the local build.

The Hunt bars had the arena's colors swapped. `.bar i` in `idle/src/ui/style.css` is now red and `.foe .bar i` blue,
and the two overrides that repeated the red (watched bouts and the Catacombs) are gone. No XP or skill bar uses `.bar`.

**Try:** `npm run build && npm run preview` in `idle/`, hunt any enemy and compare the rings under the fighters with
the bars below the arena.

**Checked:** 306 tests, typecheck and build. In the preview at 375x812 and 1280x800: Hunt, hunt full screen, Watch a
kill, a Cinder Pit bout, a Gloam attack, a raid replay and a Catacombs practice room, each with bars matching the
arena; no horizontal overflow on the screens measured. One 2 v 2 Fight Sim bout ran to the end at desktop size with no
console errors. The Gloam and raid checks used a prepared test save.

**Unchecked:** a real phone; the live site beyond its bundle; the Tollkeeper and quest duels and the Catacombs inside
Lanternfall (same components as the screens above); a Catacombs boss; the Fight Sim at phone size (not changed).

**Left open:** in a raid replay your shade is the second fighter, so it is blue there, in the arena and on its bar.
Queued as [issue 165](165-raid-replay-sides.md).
