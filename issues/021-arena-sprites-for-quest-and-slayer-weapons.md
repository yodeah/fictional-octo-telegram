---
title: Arena sprites for quest and Slayer weapons
status: done
depends_on: []
priority: 1.5
tokens: 20k
tags: [done]
source: ideas.md
---
Own arena sprites for the quest and Slayer weapons (they draw as the weapon they move like)

Impact 3, estimated 20k tokens. The backlog suggests `gpt-6.2-astra` high.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.

## Result

Already in the game, checked on 2026-12-23. All 54 weapons that move like another one (`base` in `idle/src/rules/gear.ts`: quest, Slayer, masterwork and dropped uniques) have their own drawing in `questGear` in
`idle/public/engine/sprites.js`, and `fighterFrom` passes it as `weaponLook`. What is left is the seven plain weapons in issue 023.
