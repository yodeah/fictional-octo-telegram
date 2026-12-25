---
title: Finish strict TypeScript and feature boundaries
status: done
depends_on: [252]
priority: 2
tokens: 20k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone H](../docs/architecture-plan.md#milestones).

Reduce allowances throughout the rewrite. Promote the remaining flags in order and remove the migration pass, debt file and two Catacombs exceptions once the base checks pass.

## Result

Commit `e32aeef` took 471 diagnostics to zero with all six flags in `tsconfig.json` and covered all 191 changed lines. [Pages run 51867377537](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51867377537) published `index-BIETJSux.js`, verified on the live page.
