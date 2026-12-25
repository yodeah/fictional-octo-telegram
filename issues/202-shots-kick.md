---
title: Make every shot kick
status: done
depends_on: []
priority: 102
tokens: 5k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** you can see the moment a shot leaves, and that the weapon is empty afterwards.

## What happens now

The heavy crossbow has a kick, an empty groove and a reload in `sprites.js`. The crossbow and repeating bow have none of the three: their guard, hit and recovery pictures are nearly the same, with the bolt still loaded.
The longbow and composite bow loose well, but the body stays still.

## What to do

1. Give the crossbow and repeating bow the heavy crossbow's three steps, scaled down: kick up and back, empty, hand returns with a new bolt. The repeating bow works its lever instead.
2. Let the shoulders and head take the kick, and the string arm of the longbow and composite bow open wider.
3. Staff: the front foot steps in as the spell leaves, and the head of the staff stops high enough to stay clear of the opponent.

## Done when

- For each shooting weapon, guard, aimed, just fired and reloading can be told apart as black silhouettes at 46 pixels per unit, and no bolt is on the weapon right after firing.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `0fcc15f`.

**Try:** in the Fight Sim, choose Crossbow or Repeating bow, or open Armory exhibition, and watch the moment after each shot.

Guard, aimed, just fired and reloading differ on the sprite sheet for the longbow, composite bow, the crossbows, repeating bow, staff,
pilum and sling. For the staff, only the early recovery differs; later frames return to guard.

**Not checked:** a real phone, a hunt with a shooting shade, and front and back views as black silhouettes (colour only).
