---
title: Small playtest fixes
status: open
depends_on: []
priority: 5.0
tokens: 2k
tags: [open-issue, ready]
source: ideas.md
---
Small fixes from the playtest. **(playtest 2026-11-30)** `fight.html` logs two "unknown error … fetching the script" messages (probably the service worker on 127.0.0.1; confirm), and every Gloam target may still read "Bloodmarked" in some saves; check

Impact 1, estimated 2k tokens. The backlog suggests `claude-sonnet-5-5`.

Done when it works in the game and its row is removed from [ideas.md](../ideas.md). If the game already does
this, remove the row, say so under Result and mark the issue done.
