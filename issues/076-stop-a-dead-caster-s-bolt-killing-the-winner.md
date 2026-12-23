---
title: Stop a dead caster's bolt killing the winner
status: open
depends_on: []
priority: 5.0
tokens: 4k
tags: [open-issue, ready]
source: fighting-ideas.md
---
A dead caster's bolt kills the winner. **(signature review 2026-12-03)** A spell or arrow still in flight when its shooter dies can land after `duel.winner` is set, so the winner dies too and the Fight Sim logs a second death after VICTORY (12 of 60 seeded Stormcaller's rod mirrors). Drop a dead owner's projectiles, or stop them once the bout is decided, as `stepDots` now does for bleeds

Impact 2, estimated 4k tokens. The backlog suggests `claude-sonnet-5-5`.

Done when it works in the game and its row is removed from [fighting-ideas.md](../fighting-ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.
