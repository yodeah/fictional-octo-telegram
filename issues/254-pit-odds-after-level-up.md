---
title: Pit odds follow the fighters after a level up
status: open
depends_on: []
priority: 15.0
tokens: 2k
tags: [open-issue, ready]
source: ideas.md
---
The Pit's odds are cached by card seed only, so after a level up they may show the earlier pair's odds. Found by reading the code on 2026-12-25; reproduce it first.

Key the cache on everything the odds depend on. Done when a test shows odds recomputed after the fighters change.
