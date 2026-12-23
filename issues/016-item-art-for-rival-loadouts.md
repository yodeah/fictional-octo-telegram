---
title: Item art for rival loadouts
status: done
depends_on: []
priority: 2.2
tokens: 9k
tags: [done]
source: ideas.md
---
Show the existing item art for rival loadouts on Gloam targets

Impact 2, estimated 9k tokens. The backlog suggests `gpt-6.2-sol` medium.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

Already in the game, checked on 2026-12-23. `Gear` in `idle/src/ui/Gloam.tsx` shows `ItemArt` for the weapon, shield, helm and armor of every target, and the Highscores profile shows the same through `EquippedGear`.
