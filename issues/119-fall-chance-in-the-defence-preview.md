---
title: Show the fall chance in the Defence preview
status: done
depends_on: [27]
priority: 6.7
tokens: 3k
tags: [done]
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

## Result

Commit `4bde58e`, pushed and deployed; the live `/idle/` page serves the new build (`assets/index-C4Gp9dxE.js`).

On a risky hunt, a stat line on Shade now starts with `Fall chance 90.0% → 36.0%` (one decimal) when the point
moves it. This applies to every stat, not only Defence. Safe hunts, and points that leave the chance as it was,
read as before.

The problem statement above is partly wrong: a point of Defence did not slow XP or cost more life. A sweep of 1,044
risky hunts found no such case, so only the missing fall chance needed fixing.

**What to try:** run `npm run build && npm run preview` in `idle/`, start a new shade, tap the risk button on a Bone
Archer, then open Shade and read the line under Defence.

**Checked:** `npm test` (286 pass), `npm run typecheck`, `npm run build`; in the preview, the risky line at 375x812
and 1280x800 with no horizontal overflow, the safe line at 1280x800, and a 2v2 Fight Sim bout to the end.

**Left unchecked:** a real phone, and offline use. The service worker failed to register in the built-in browser
(`sw.js` is served and parses), which was the only console error. The live page was fetched, not played.
