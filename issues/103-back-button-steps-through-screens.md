---
title: Back button steps through screens
status: open
depends_on: []
priority: 13.3
tags: [open-issue, ready]
source: ideas.md
---
Back steps through the game screens. **(playtest 2026-12-23)** Going Hunt, Shade, Pack and then pressing Back lands on the title menu, because `selectTab` in `Grind.tsx` replaces the history entry instead of adding one. Back is the main way around on a phone. Add an entry per screen, and let Back close an open menu, bout or dialog first.

Impact 4, estimated 3k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- Hunt, Shade, Pack, then Back twice returns to Shade and then Hunt; the title menu comes after that.
- With the menu drawer, a watched bout or an enemy card open, Back closes it and stays on the screen.
- Tapping the screen you are already on adds no entry, and the guided tour still works.
- Its row is removed from [ideas.md](../ideas.md).
