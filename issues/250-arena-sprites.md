---
title: Separate sprite painting responsibilities
status: done
depends_on: [249]
priority: 2
tokens: 20k
tags: [open-issue, in-progress]
source: docs/architecture-plan.md
---
Follow [milestone G](../docs/architecture-plan.md#milestones).

Pin contact sheets, poses, edges and cache behavior before splitting sprites.js. Compare seeded frames and cold and warm runs with the issue 009 baseline.

## Result

Commit `2c269ad` split `sprites.js` into plain scripts and covered all 4,675 changed lines, with matching canvas traces. [Pages run 51860097929](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51860097929) published `index-CqM7Ze0d.js` with its changelog entry on the live page.
