---
title: Reduce the cost of self-shadows in the 3D showcase
status: open
depends_on: []
priority: 56.7
tokens: 6k
tags: [open-issue, ready]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Verify the model responses and repeat the baseline. Compare the current shadow pass with a 512-pixel target on small screens at fixed detail. Trace the longest gap. Check the same poses for flicker and lost detail, then try automatic quality.

Reduce gaps over 25 ms per second by at least 20% in the four-fighter scene. Record p95 and FPS for both matchups and check the same seed at normal speed and half speed.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.
