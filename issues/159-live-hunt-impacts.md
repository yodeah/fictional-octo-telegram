---
title: Make blows land in the live hunt
status: done
depends_on: []
priority: 84
tokens: 5k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#159--make-blows-land-in-the-live-hunt) for the live hunt.

**Done when:** Heavy and critical blows pause in the live hunt as they do in a watched bout, and kills still land on time.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `725703a`. The commit hook passed.

**Try:** open Hunt, watch for a CRITICAL or heavy blow and see the picture freeze for an instant.

`hitStop.ts` holds the shared pause times and the hunt's catch-up clock. A hold is skipped if it would leave the picture more than
0.15 s behind or make the kill late. The Fight Sim page keeps its own copy of the times.

**Not checked:** the freeze was not judged by eye at real speed or on a real phone; the hidden-tab case was a simulated time gap.
