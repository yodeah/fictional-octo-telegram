---
title: Reuse bot standings on Hunt and Highscores
status: open
depends_on: []
priority: 5.0
tokens: 4k
tags: [open-issue, ready]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Compute each bot Pit record once and reuse bot rows for the existing ten-second bucket. Keep the player entry live. Check changes of rank, ties, tab switches and the next bucket.

Cut Pit calculations by at least 90% during a steady Hunt visit. Compare the ranks and next rival with the original and report render time.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.
