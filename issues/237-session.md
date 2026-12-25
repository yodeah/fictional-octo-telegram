---
title: Extract the game session
status: done
depends_on: [236]
priority: 3.3
tokens: 12k
tags: [done]
source: docs/architecture-plan.md
---
Follow [milestone C](../docs/architecture-plan.md#milestones).

Pin tick and act ordering, readiness, catch-up, raids, away reports, moments, restocking and hide. Keep the existing act interface while moving the decisions to an independently tested session.

## Result

Commit `b7c3136` covered all 119 changed lines. [Pages run 51841606310](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51841606310) published `index-BO3w6E3s.js`, verified on the live page.
