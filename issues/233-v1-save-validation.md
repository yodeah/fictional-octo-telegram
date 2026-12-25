---
title: Validate v1 saves before restoration
status: in-progress
depends_on: [232]
priority: 4
tokens: 10k
tags: [open-issue, in-progress]
source: docs/architecture-plan.md
---
Follow [milestone A](../docs/architecture-plan.md#milestones).

Check required fields, finite values, quantities, clocks, gear, stats and active references. Separate unknown versions from damage. Confirm rejected payloads preserve both slots and that restored candidates survive a round trip.
