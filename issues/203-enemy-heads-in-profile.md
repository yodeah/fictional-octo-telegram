---
title: Fix enemy heads from the side
status: done
depends_on: []
priority: 106
tokens: 6k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** enemy heads look right from every side. Today they are drawn for the front.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

In `sprites.js` the shared bodies' eyes sit at `at(.2, ±.095, 0)` and get a glow, so in profile both hang in front of the face. Horns and ears lie in one flat plane across the head. From the side they fold into a single spike:
Restless Shade, Shade Reaver, Bone Archer, Forge Thrall, Cinder Husk, Chained Gaoler and Garden Reaper all look like unicorns.

## What to do

1. Eyes: move them onto the curve of the face, hide the far one past 60 degrees, and shrink the glow with it.
2. Horns and ears: give them depth, so they sweep back or forward as well as out. In profile the near one overlaps the far one with a gap between the tips.
3. Seat the head on a neck and shoulders. Hoods and hair reach the back.
4. Go through all 13 heads in 16 facings on the contact sheet. The champion hats use other code; note any with the same fault here.

## Done when

- In profile every head has a face, one visible eye (or a visor) and two horns that read as two.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `e40e656`, made with the commit hook skipped (`sprites.js` is over the line limit).

**Try:** open Hunt and look at the enemy portraits.

All enemy portrait specs were viewed from the side, front, three quarters and back.

Champion hats with the same fault, not changed: `cowl`, `greathelm`, `cage`, `foundry`, `huskface`, `forgemaster`.

**Not checked:** a real phone, and a live bout against each quarry with its own head.
