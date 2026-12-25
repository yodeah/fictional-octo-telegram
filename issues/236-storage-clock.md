---
title: Separate the browser storage and clock adapters
status: done
depends_on: [235]
priority: 5
tokens: 8k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone C](../docs/architecture-plan.md#milestones).

Test missing, inaccessible and damaged slots, failed writes, replacement, reload, deletion and stale cleanup. Coordinate ownership with issue 144 and preserve v1 keys.

## Result

Commit `bfcefa4` covered all 85 changed lines. [Pages run 51840683500](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51840683500) published `index-Cf6EzpIy.js` from `main`, verified on the live page.
