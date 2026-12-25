---
title: Commit a Sutler purchase through the session
status: in-progress
depends_on: [237]
priority: 6.7
tokens: 6k
tags: [open-issue, in-progress]
source: docs/architecture-plan.md
---
Follow [milestone C](../docs/architecture-plan.md#milestones).

Replay the first milestone with a fixed clock and a legacy save. Prove a failed write preserves the purchase state and retry debits and delivers exactly once across reload.
