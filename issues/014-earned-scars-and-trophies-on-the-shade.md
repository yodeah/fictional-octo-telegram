---
title: Earned scars and trophies on the shade
status: open
depends_on: []
priority: 2.5
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** your shade carries its history: scars for falls, tokens for bosses beaten.

## What happens now

`shadeFighter` in `build.ts` sets `appearance` (skin, hair, color, gender, `bare`, `unarmed`, `helm`), and `sprites.js` reads it as `a`; the whole object is part of the cache key. Facts already in the save: `crossingWon`, `story` progress, `catacombs.cleared`, `pk.won`, `kills` and `ladder1v1`. The number of falls isn't stored.

## What to do

1. `marksOf(shade)` in `appearance.ts` returns at most three short ids: one scar and up to two trophies, the best earned ones.
   - Scars: 1 for the first fall, 2 for ten (add `shade.falls`, counted in `fall`).
   - Trophies: the Tollkeeper's coin on a cord, a slag shard (Marshal), a gate key (Gatekeeper), a hound's tooth (Catacombs I), a pale feather (III), a skull at the belt (100 PK wins).
2. Draw them in `figure`: scars on the skin (chest, arm, face), clipped to the body and hidden by armor; trophies on belt and neck, so they show over armor.
3. Add them to `appearance.marks`, so the cache key follows.
4. On the Shade screen, a line under the portrait names them, with a switch to hide each.

## Watch out for

- At arena size a trophy is 3–5 pixels. Use one strong shape and color each, and judge them on the larger portrait and in the Pack's preview.
- Bots have no marks at first.
- Raids store fighters: old ones simply have no `marks`.

## Done when

- Each mark can be seen on portrait and preview, all 16 facings draw correctly, and hiding works.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
