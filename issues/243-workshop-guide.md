---
title: Give Workshop its own guide and styles
status: done
depends_on: [235]
priority: 4
tokens: 10k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone E](../docs/architecture-plan.md#milestones).

Pin the layout and navigation before splitting style.css. Move Workshop entries and selectors in order and verify search, tutorial links, deep links, Back and overlays at both widths.

## Result

Commit `80a3d2c` moved the guide and styles, built CSS byte-identical. [Pages run 51839711801](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51839711801) published `index-Dvda5FR2.js`, verified on the live page.
