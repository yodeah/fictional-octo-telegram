---
title: Reuse daily raid times between ticks
status: open
depends_on: []
priority: 4.0
tokens: 5k
tags: [open-issue, ready]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Profile raidCandidates before changing it. Cache the ordered daily schedule per roster and filter the exact requested interval. Bound the cache and check UTC rollover, split windows, clock rollback and offline catch-up.

Reduce median tick callback time by at least 25% on Hunt. Verify identical candidate order, raid results and rewards with and without the cache.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.
