---
title: Only report fonts and deletions once saved
status: open
depends_on: []
priority: 10.0
tokens: 2k
tags: [open-issue, ready]
source: ideas.md
---
Entering a font shows its heal message even if the save fails. `wipe()` throws if storage refuses, after already marking the shade deleted, so autosave skips it.

Show success only after the write, and keep the shade saving if a deletion fails. Done when tests cover both failures.
