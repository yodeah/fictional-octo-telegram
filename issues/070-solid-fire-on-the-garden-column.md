---
title: Solid fire on the garden column
status: done
depends_on: []
priority: 20.0
tags: [done]
source: fighting-ideas.md
---
Solid fire on the garden’s middle column. `sacredFlame()` still adds its light to the pale marble, so it washes to a white-yellow blob beside the new brazier flames. Paint it with a colored body and hot core, as `brazier()` does

Impact 2, estimated 1k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when it works in the game and its row is removed from [fighting-ideas.md](../fighting-ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

Commit `adbec04`. The column's bowl now draws the braziers' flames (colored body, hot core) at 0.7 scale.

Try: `npm run build && npm run preview` in `idle/`, open the Fight Sim, choose the Elysian garden map and look
at the top of the middle column.

Unchecked: no real phone, only an emulated 375px viewport.
