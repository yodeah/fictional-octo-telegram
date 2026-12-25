---
title: Reject unreadable save codes before replacing a gladiator
status: done
depends_on: []
priority: 10.0
tokens: 4k
tags: [done]
source: docs/architecture-plan.md
---
Follow [the save compatibility finding](../docs/architecture-plan.md#save-compatibility).
Use the normal save reader to check a candidate before either import screen can replace a save.
Keep the current confirmation, code format, backup and recovery options.

Done when the missing-equipment example fails before any write, a healthy save and its backup
survive rejection unchanged, and valid current and legacy codes load with migrations applied once.
Cover both import paths, including a failed write, with automated tests and a preview in isolated
browser storage. Use synthetic shades for all replacement tests.

## Result

Commit `2068552` passed 346 tests and covered all 28 changed lines. Both import screens passed
rejection, quota failure and retry at both widths. [Pages run 51832275932](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51832275932)
published the verified `index-BiY6npjd.js` build.
