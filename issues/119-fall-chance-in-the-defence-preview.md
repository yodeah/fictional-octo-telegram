---
title: Show the fall chance in the Defence preview
status: open
depends_on: [27]
priority: 6.7
tokens: 3k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** the point preview on Shade shows what Defence is for on a risky hunt.

## What happens now

`statPreview` in `idle/src/rules/statPreview.ts` compares XP an hour and life lost a kill. Since issue 027 a point of
Defence also lowers the fall chance (`HuntInfo.fall`), but on a risky hunt the line under Defence on Shade shows only
the slower XP and the extra life lost.

## What to do

When the measured hunt is risky and the point changes the fall chance by enough to show, lead the line with it.

## Done when

A test shows the Defence line on a risky hunt naming the lower fall chance, and safe hunts read as before.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at phone and desktop sizes with no
console errors. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this idea's
row from [ideas.md](../ideas.md).
