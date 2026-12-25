---
title: Map browser coverage to original source
status: done
depends_on: [234]
priority: 4.4
tokens: 9k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone B](../docs/architecture-plan.md#milestones).

Prove the changed-line gate rejects an uncovered browser path. Exercise the original sources through the browser or a source-preserving harness and keep existing coverage checks.

## Result

Commit `46594b6` passed 367 tests, with no changed production lines. [Pages run 51837336797](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51837336797) published `index-BvxlehjL.js`, verified on the live page.
