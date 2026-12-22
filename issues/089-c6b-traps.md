---
title: Catacombs C6b · Traps that hurt both sides
status: done
depends_on: [4, 87]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C6b from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `17affdf`, deployed to Pages (the live `/idle/` serves it).

**Try:** `npm run build && npm run preview` in `idle/`, open `#catacombs`, pick any dungeon and watch from room 2 on.
The Furnace Galleries shows vents soonest; the Pale Descent has bolt launchers. Spike plates only fire when stepped on.

**Checked:** tests (214, identity hash untouched), typecheck, build. Over 500 rooms the champion got out of 84% of the
marks they stood in. Every trap state was looked at on a staged floor, vents in a live run, and a replayed room showed
the champion dashing out of falling masonry that hit a hound. A Fight Sim bout ran to the end.

**Unchecked:** no phone or screen reader; the forge pit burn was not seen in a live run (it is covered by a test).
Balance moved a few points: III for a blade and a bow at level 90, and I for a staff at level 90, are now just under
their targets (table in `docs/catacombs.md`), left for C8.
