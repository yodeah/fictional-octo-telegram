---
title: Keep the save safe
status: open
depends_on: []
priority: 10.0
tags: [open-issue, ready]
source: ideas.md
---
Keep the save safe. **(playtest 2026-12-23)** Weeks of play sit in one localStorage entry. The game never asks the browser to keep it, a save that fails to parse sends the player to "Your gladiator" where a new shade overwrites it, and only an Encyclopedia page points at the save code on Shade. Ask for persistent storage, keep a daily backup copy, offer it when the main save will not load, and suggest copying the save code now and then.

Impact 4, estimated 4k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- `navigator.storage.persist()` is requested once a shade exists.
- A second key holds a copy at most a day old; a broken main save offers "Restore yesterday's shade" and is never overwritten without a choice.
- From level 10, a dismissible note suggests copying the save code, at most once every two weeks.
- A test covers a corrupt save and the restore.
- Its row is removed from [ideas.md](../ideas.md).
