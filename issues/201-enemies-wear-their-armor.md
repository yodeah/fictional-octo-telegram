---
title: Draw the armor enemies wear
status: done
depends_on: []
priority: 108
tokens: 10k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** an enemy looks like the gear it has and drops.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

`figure` in `sprites.js` draws the shared bodies (every hunt enemy except the two Pit Champions). It knows `plate` and `robes`; everything else is a bare chest with straps. A pixel comparison on the raider, hoplite, marksman
and executioner bodies found 17 armors identical to leather. In the hunts that hits the Shade Reaver and Garden Reaper (pelt), Drowned Centurion (segmentata), Slag Marksman (cuirass) and,
apart from their own looks, the Mire Lurker, Cinder Husk and Pale Banshee.

## What to do

1. Reuse `armorLooks`, which already draws all of them on the champion bodies. Give `figure` the same `surface`, `spine` and `clipToTorso` helpers and call `torso`, `hips`, `under` and `mantle` from it.
2. Do the armors enemies wear today first: pelt, segmentata, scale, cuirass, mantle. Then the rest, so [issue 034](034-new-armors-on-enemies-and-bots.md) can hand them out.
3. Keep the enemy's color on cape, crest and trim, so the sides stay easy to tell apart.
4. Add a test or a check on the contact sheet that no two armors give the same picture on a shared body.

## Done when

- All 20 armors differ on a shared body from the front, side and back, and each hunt enemy shows its own.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `6aace09` (the code; its message says "Close issue 201", and its changelog entry is in the commit after it).

**Try:** open Hunt and compare the portraits of the Restless Shade, Shade Reaver and Drowned Centurion. In fights only the Lurker, Husk and Banshee change; the other enemies already showed their armor on champion bodies there.

**Unchecked:** a live fight against the Lurker, Husk or Banshee, the Encyclopedia portraits, a real phone and bake time. Mail and the Rime-woven robe are hard to tell apart from behind.
