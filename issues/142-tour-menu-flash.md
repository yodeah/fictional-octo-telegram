---
title: Flash the menu button for every tour step on another screen
status: open
depends_on: []
priority: 5.0
tokens: 2k
tags: [open-issue, ready]
source: ideas.md
---

The guided tour flashes the closed ☰ button only for the lesson's own screen: `ui/Grind.tsx` passes
`lessons[lesson].tab` to `NavDrawer`, so a step that sends the player elsewhere (the recovery path of
Arm your gladiator, Claim A Line in the Black) highlights nothing until the menu is opened.
Pass the current step's screen instead. Done when the ☰ button flashes for those steps at 375 and 1280 px
and stops once the player is on the screen.
