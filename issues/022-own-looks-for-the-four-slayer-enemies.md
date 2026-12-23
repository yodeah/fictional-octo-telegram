---
title: Own looks for the four Slayer enemies
status: done
depends_on: [74]
priority: 1.2
tokens: 25k
tags: [done]
source: ideas.md
---
Own looks for the four Slayer enemies, which reuse existing fighter kits

Impact 3, estimated 25k tokens. The backlog suggests `gpt-6.2-astra` high.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

Already in the game, checked on 2026-12-23. `quarryLooks` in `idle/src/rules/build.ts` gives the Mire Lurker, Cinder Husk, Pale Banshee and Chained Gaoler their own look, with palettes and heads in `sprites.js`. Drawn side
by side in the preview, all four differ from the Grave Warden's shared body. The enemies that still share a body are issue 083.
