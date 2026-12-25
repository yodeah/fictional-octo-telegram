---
title: Never overwrite a save that can't be read
status: open
depends_on: []
priority: 13.3
tokens: 3k
tags: [open-issue, ready]
source: ideas.md
---
If reading storage fails, the game reports no save and offers creation, so a new shade could overwrite the old one. Found while separating the storage adapters (236).

Tell an unreadable slot apart from an empty one and refuse creation over it, with an explanation. Done when tests cover throwing reads and the stored bytes stay unchanged.
