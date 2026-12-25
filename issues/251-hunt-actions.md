---
title: Migrate Hunt and Pack actions
status: done
depends_on: [244, 247, 250]
priority: 2.9
tokens: 14k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone H](../docs/architecture-plan.md#milestones).

Switch one action at a time to the session. Test refusals, inventory, offline progress and failed writes through the existing screens.

## Result

Commit `cb9bd1c` covered all 112 changed lines and added source maps to the coverage run. [Pages run 51862496118](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51862496118) published `index-BWKhN6Z7.js`, verified on the live page.
