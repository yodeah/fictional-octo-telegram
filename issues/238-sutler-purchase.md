---
title: Commit a Sutler purchase through the session
status: done
depends_on: [237]
priority: 6.7
tokens: 6k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone C](../docs/architecture-plan.md#milestones).

Replay the first milestone with a fixed clock and a legacy save. Prove a failed write preserves the purchase state and retry debits and delivers exactly once across reload.

## Result

Commit `fe82d68` covered all 21 changed lines. [Pages run 51842892866](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51842892866) published `index-D5TRpjm2.js`, verified on the live page. The item page's Buy still uses `act`; only the stock list moved.
