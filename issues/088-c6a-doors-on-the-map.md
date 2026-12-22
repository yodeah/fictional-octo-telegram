---
title: Catacombs C6a · Real doors on the fight map
status: done
depends_on: [4]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C6a from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `6db57b3`, deployed; the live `/idle/` page serves it.

**What to try:** `npm run build && npm run preview` in `idle/`, then **Catacombs** on the start screen and
**Descend**. Tap a door once to see what is behind it, again to walk through. Clear the room and watch the grates
rise on the same floor. Take a font to see its room. Tap the stair twice to walk out. With a keyboard: Tab to a
door, Enter.

**Checked:** tests, typecheck and build; in the preview at 375 px and desktop width, a cleared run, a fall in a
12-room run and a walk-out, by click and by keyboard; reduced motion by forcing `matchMedia`; no walking route
crosses stone in any room; a hunt, Watch a kill and a Fight Sim bout still play. The long runs were driven by a
script with Skip.

**Left unchecked:** a real phone, a screen reader, the system's own reduced-motion setting, and Cassian, Livia or
your own shade through a whole run on the new screen. No new shade was created: the preview already had one.
The champion still walks into the next room from the left, not out of a door.
