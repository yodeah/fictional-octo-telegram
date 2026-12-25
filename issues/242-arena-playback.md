---
title: Unify room, demo and playback contracts
status: done
depends_on: [241]
priority: 2.9
tokens: 14k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone D](../docs/architecture-plan.md#milestones).

Migrate rooms, demos and playback in order. Compare watched, skipped and resumed outcomes with headless results at first terminal step. Remove double casts and preserve each timeout policy.

## Result

Commit `8f6ee4e` covered all 73 changed lines with the rated fixtures unchanged. [Pages run 51845794195](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51845794195) published `index-DqkGrdjV.js`, verified on the live page.
