---
title: Rebalance the older weapons
status: done
depends_on: []
priority: 2.0
tokens: 10k
tags: [done]
source: ideas.md
---
Rebalance the older weapons: the axe, mace and greatsword win only 15–25% against Varro's own gladius

Impact 2, estimated 10k tokens. The backlog suggests `claude-sonnet-5-5`.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

No longer true, checked on 2026-12-23. In the unrated Fight Sim against Varro (60 seeded bouts each, same body): greatsword 90%, falx 88%, axe 50%, hammer 45%, sword 38%, mace 35%. In rated bouts
`node tools/arena-balance.ts` gives the axe 51%, the mace 45% and the greatsword 61%, and `tests/arena-balance.test.ts` keeps every weapon between 30% and 70%.
