---
title: Migrate quests, trades and progression
status: done
depends_on: [251]
priority: 2.2
tokens: 18k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone H](../docs/architecture-plan.md#milestones).

Move remaining writes by feature. Retire wrappers after their final callers move and exercise old saves offline.

## Result

Commit `2124654` covered all 272 changed lines and removed `act` and the Catacombs import exceptions. Old v1 saves loaded offline at both widths. [Pages run 51864140295](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51864140295) published `index-tuLI0n--.js`, verified on the live page.
