---
title: Match the risk guide to the hunt buttons
status: done
depends_on: []
priority: 20.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#126--match-the-risk-guide-to-the-hunt-buttons) for Encyclopedia and enemy details. The risk lesson agrees with the live buttons and enemy sheet.

## Result

Commit `72402da`, pushed to `claude/idle-rpg-6210f4` and deployed to Pages (the live `/idle/` serves the same
bundle as the local build). Start it with `npm run build && npm run preview` in `idle/`.

**Try:** open the Encyclopedia, search for `risky` and unfold Risky hunts and Choose a hunt. On Hunt, compare them
with the rows and an enemy's card.

**Checked in the preview at 375x812 and 1280x800:** the guide and tour text, a safe hunt, Risk it and Dare it
rows, the enemy card, a Slayer-locked row, a meal lowering the life share and fall chance, banking by switching
enemy and by Stop and keep it, a fall while away, and a Fight Sim bout to the end. Some of these used an edited
test save. 287 tests and the typecheck pass.

**Left unchecked:** banking by travel (read in `rules/farm.ts` only), a far-beyond-you row and a physical phone.
The Slayer screen's task button says Risk it even when the hunt is Deadly; the guide names the Hunt buttons only.
