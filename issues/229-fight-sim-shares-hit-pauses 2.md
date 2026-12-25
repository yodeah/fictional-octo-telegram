---
title: Share the hit pauses with the Fight Sim
status: open
depends_on: []
priority: 53.3
tokens: 3k
tags: [open-issue, ready]
source: fighting-ideas.md
---

`engine/main.js` keeps its own copy of the pause times in `idle/src/fight/hitStop.ts`, and also holds 0.1 s on the first death of a 2v2, which watched bouts do not.

**Done when:** both pause alike, or the difference is written down as intended.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.
