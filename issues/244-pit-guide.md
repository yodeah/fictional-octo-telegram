---
title: Give the Pit its own guide and styles
status: done
depends_on: [241, 243]
priority: 6.7
tokens: 6k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone E](../docs/architecture-plan.md#milestones).

Move the Pit articles and selectors after its arena adapter. Repeat navigation and layout checks. Measure the independence of a new recipe and an unrelated guide edit after the pilots.

## Result

Commit `cc288b8` moved the Pit's guide and styles with byte-identical built CSS. [Pages run 51845023469](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51845023469) published `index-ILns6pux.js`, verified on the live page. Independence check: Pit and Workshop edits touch separate files. Limits: the Workshop test pins the total article count, so adding an article needs that test updated.
