---
title: A tap after a long gap keeps the away report
status: open
depends_on: []
priority: 7.5
tokens: 4k
tags: [open-issue, ready]
source: ideas.md
---
If an action is the first thing processed after a gap over 90 s, the away report and moments are lost. An action also neither restocks nor notes why a hunt stopped, so a purchase right after day rollover sees old stock, and a failed away-report write waits for the 5 s autosave.

Give actions the same catch-up as the tick. Done when session tests cover each case.
