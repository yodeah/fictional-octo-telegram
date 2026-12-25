---
title: Extract shared bout operations from the Pit
status: done
depends_on: [240]
priority: 4
tokens: 10k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone D](../docs/architecture-plan.md#milestones).

Move common simulation behind typed arena operations. Keep Pit draws, room failures, event ordering, seeds and the unrated trace. Compare headless results with the rated fixtures.

## Result

Commit `0440381` covered all 50 changed lines with the rated fixtures unchanged. [Pages run 51844079222](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51844079222) published `index-BAm5ZLcV.js`, verified on the live page.
