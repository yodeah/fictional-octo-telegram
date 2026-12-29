---
title: Keep the Gloam responsive while it sizes up rivals
status: open
depends_on: []
priority: 5.6
tokens: 9k
tags: [open-issue, ready]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Move the seeded trials in useOdds to a worker. Time individual bouts first and confirm the source of the long tasks. Keep the same odds, trial counts and final order in both modes. Discard stale results after a change of kit, ally or screen. Test worker failure and offline use.

Reach at most ten long tasks in 14 seconds and a p95 gap of 25 ms or less. Record time to the last odds and compare all wins with the synchronous version.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.
