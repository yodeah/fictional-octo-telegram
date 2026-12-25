---
title: Validate v1 saves before restoration
status: done
depends_on: [232]
priority: 4
tokens: 10k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone A](../docs/architecture-plan.md#milestones).

Check required fields, finite values, quantities, clocks, gear, stats and active references. Separate unknown versions from damage. Confirm rejected payloads preserve both slots and that restored candidates survive a round trip.

## Result

Commit `a0f2e22` passed 357 tests and covered all 194 changed lines. [Pages run 51835127608](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51835127608) published `index-BCsbyd0_.js`, verified on the live page.
