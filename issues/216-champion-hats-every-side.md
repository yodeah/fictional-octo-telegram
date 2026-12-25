---
title: Make champion hats read from every side
status: open
depends_on: []
priority: 57.5
tokens: 4k
tags: [open-issue, ready]
source: fighting-ideas.md
---

The `cowl`, `greathelm`, `cage`, `foundry`, `huskface` and `forgemaster` hats lose the face from the side or the back: it hides behind thin spikes or flattens to a square or a line. The shade’s `murmillo` and `brimRing` hats look like the old bowl from the side. `headFrame()` in `sprites.js` already places enemy heads and should fit these.

**Done when:** each of these hats shows a face side and a back side in all 16 facings.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.
