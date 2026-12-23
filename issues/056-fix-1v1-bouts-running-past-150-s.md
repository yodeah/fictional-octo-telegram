---
title: Fix 1v1 bouts running past 150 s
status: done
depends_on: []
priority: 2.0
tokens: 10k
tags: [done]
source: ideas.md
---
Find why some 1v1 loadouts (a sword or war hammer main) still run past 150 s now and then

Impact 2, estimated 10k tokens. The backlog suggests `claude-sonnet-5-5`.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

Not reproducible any more, checked on 2026-12-23. 2,080 unrated bouts with a sword or war hammer as main weapon (every kit as opponent, three shields, three armors, three maps) had a longest bout of 64 s. 250 rated
bouts with five weapons had a longest of 48 s. Nothing came near the 150 s limit.
