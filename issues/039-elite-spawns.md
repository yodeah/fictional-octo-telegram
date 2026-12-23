---
title: Elite spawns
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** now and then a hunt throws up a tougher, richer enemy, so watching and coming back have surprises.

## What happens now

`advance` in `farm.ts` repeats one kill at a time with fixed `info` (time, XP, obols) until the span is used. Nothing varies except obols (±50%) and drops. The Catacombs already have elites with three traits in `TRAITS`, a crown and a 1.35× size.

## What to do

1. In `advance`, decide each kill's variant from a hash of the shade's seed and `shade.kills`, not from `rng`: `spawnAt(shade, kill)` returns null or `hardened`, `burning` or `swift`, 1 in 25 together. Nothing before kill 25.
2. Variants: Hardened takes 1.6× as long to kill, Burning hurts 1.3× as much, Swift hurts 1.15× as much and carries double obols. All pay 2.5× XP and one sure scrap of the enemy's metal.
3. The next kill's cycle depends on its variant, so compute `cycle` for each kill: `info.cycle` for normal ones and one cached `info` per variant.
4. A risky variant never makes a safe hunt deadly: cap its `hurtShare` below `DANGER` when the hunt is safe.
5. `Report.elites` counts them, and the away card says "3 elites felled". The Journal gets a line for each.
6. Show it: name and tint in `HuntScene` and `Current` ("Burning Forge Thrall"), from the same function, so the picture and the reward agree.

## Watch out for

- One 24 h span and many one-second spans must give the same result. `spawnAt` by kill number ensures it; `carry` must be compared with the current kill's own cycle.
- `phase()` and `planBout` use the cycle for the live view; pass them the variant's.
- XP an hour rises by about 4–6%. Say so in the changelog and check the pacing.

## Done when

- A test proves split spans equal one span, and an elite can be watched in the preview (start with a save close to its next elite kill).

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
