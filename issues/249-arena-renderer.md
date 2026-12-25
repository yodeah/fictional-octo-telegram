---
title: Separate impact classification and drawing
status: done
depends_on: [248]
priority: 2
tokens: 20k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone G](../docs/architecture-plan.md#milestones).

Use issue 009 for baseline measurements. Characterize seeded frames before splitting render.js and compare camera, canvas handoff, load order and Fight Sim timings.

## Result

Commit `598e2c6` split `render.js` into plain scripts and covered all 4,764 changed lines, with identical canvas traces. [Pages run 51852400184](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51852400184) published `index-CnyZPJFg.js`, verified on the live page.
