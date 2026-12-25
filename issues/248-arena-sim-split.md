---
title: Split the plain simulation scripts
status: done
depends_on: [242]
priority: 2.5
tokens: 16k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone G](../docs/architecture-plan.md#milestones).

Coordinate with arena work before splitting sim.js. Preserve CommonJS, global order, offline precaching, all script consumers and rated and unrated traces.

## Result

Commit `a4923ec` split `sim.js` into seven plain scripts and covered all 1,699 changed lines. Old and new engines matched over seeded bouts, with the rated fixtures unchanged. [Pages run 51849017291](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51849017291) published `index-Db2gcm-v.js`, verified on the live page.
