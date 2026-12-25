---
title: Record rated bout fixtures
status: done
depends_on: [234]
priority: 5
tokens: 8k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone D](../docs/architecture-plan.md#milestones).

Capture a weapon swap, a 2v2 with boons, a boss with reinforcements and a trapped room. Pin the first terminal step, events, RNG, deaths and HP before moving any engine code.

## Result

Commit `96c4e8f` pins four rated bouts and the timeout policies. [Pages run 51839194246](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51839194246) published `index-DKHRMB_q.js`, verified on the live page.
