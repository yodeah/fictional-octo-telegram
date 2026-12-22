---
title: Catacombs C4 · Playable practice mode
status: done
depends_on: [1]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C4 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commits `ea6171c` (shared `useBout()` frame loop) and `8c98e8d` (practice mode). Deployed: the live
`/idle/` serves the same build as the local one (`ash-obol-bcc106372d9b`).

**Start it:** `npm run build && npm run preview` in `idle/`, then open http://localhost:8164/#catacombs.

**Try:** tap Catacombs on the start screen, pick a champion, a level and a dungeon, and Descend. Take an
elite door for a boon, walk out once, lose once in the Pale Descent, then Descend again.

**Checked:** `npm test` (193 pass), typecheck and build. Full wins at 375 px with Varro (dungeon I) and
Cassian (III), a fall at desktop width with Livia (III, at the boss) and at 375 px with a level 1 shade;
walk-out, Descend again, hunt, a Cinder Pit bout and a Fight Sim bout. Most runs were played with the sim
sped up 8 times.

**Left unchecked:** a real phone, frame rate, the reduced-motion setting, and keyboard use beyond taking a
door. Speed control, Skip and the spectacle are stage C5.

**Differs from the guide:** the arena's gladius hits for 11 against the sword's 13, which dropped Varro to
12% in dungeon III. His melee power is raised to match; 200 runs at levels 10, 30, 60 and 90 keep him
where the sword champion was (III at level 90 is 24%, one point under the 25% target).
