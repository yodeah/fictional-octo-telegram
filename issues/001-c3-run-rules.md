---
title: Catacombs C3 · Run rules and balance tool
status: done
depends_on: []
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C3 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

Claimed by the running "Catacombs stage C3 build" session.

## Result

Done in `23e9bb7`, handed over in `edd8b61`. Try `node tools/catacombs.ts 30 40` in `idle/`: whole runs
for all three champions on all three dungeons. No screen uses the rules yet, so nothing was deployed (C1–C3
only need a push). Short of the design: rooms last 13–17 s and the boss 24–33 s at level 30.
