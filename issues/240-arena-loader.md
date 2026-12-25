---
title: Move the arena loader out of React
status: done
depends_on: [235, 239]
priority: 5
tokens: 8k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone D](../docs/architecture-plan.md#milestones).

Validate browser exports and test loading order, failure, shared canvas claims and Node compatibility. Migrate one caller at a time.

## Result

Commit `d41937f` covered all 111 changed lines. [Pages run 51842435512](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51842435512) published `index-DpSdHGAA.js`, verified on the live page.
