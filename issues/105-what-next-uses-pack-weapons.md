---
title: What next uses the weapon in your Pack
status: open
depends_on: []
priority: 10.0
tags: [open-issue, ready]
source: ideas.md
---
What next knows what is in the Pack. **(playtest 2026-12-23)** With four Iron swords in the Pack, What next still says "Iron weapon: forge it or buy it from a sutler". `nextGear` only looks in the Pack when the shade is bare-handed. Name the better weapon and offer Equip right there.

Impact 2, estimated 2k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- When the Pack holds a usable weapon that beats the worn one on the current hunt, the step names it with an Equip button.
- With none, the step reads as it does now. Covered in `tests/next.test.ts`.
- Its row is removed from [ideas.md](../ideas.md).
