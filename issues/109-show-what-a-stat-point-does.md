---
title: Show what a stat point does
status: open
depends_on: []
priority: 7.5
tags: [open-issue, ready]
source: ideas.md
---
Show what a stat point does. **(playtest 2026-12-23)** Shade offers +1 on five stats with a line of help each, but nothing says what a point changes. For someone new to stats the choice is a guess, and it costs a Draught of Lethe to undo. Beside each +1, show its effect on the current hunt and the next thing it unlocks.

Impact 3, estimated 4k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- With points to spend, each stat shows the change to XP an hour (or "safer") on the current hunt, worked out with `shadeHunt`.
- It names the next unlock, such as "Iron weapons in 2".
- It is worked out only when gear, stats or the hunt change, not on every tick.
- Its row is removed from [ideas.md](../ideas.md).
