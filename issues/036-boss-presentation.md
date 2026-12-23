---
title: Boss presentation
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the three story bosses feel like bosses: introduced by name, bigger, a proper fight, a memorable fall.

## What happens now

- The Tollkeeper (`Crossing.tsx`) is a level 5 Shade Reaver with a hood, on the fixed seed 6210. The Slag Marshal and the Gatekeeper (`story.ts`) are `thrall` and `warden` with a name. Each has a `line` of dialogue shown as text on Hunt.
- All open in `Watch` like any bout. The last playtest saw the Tollkeeper fall in about 15 s.
- The Catacombs already have what is needed: `useBout({ staged: true })` plays the walk-in and the introduction, and `nameCard` and `bossBar` in `render.js` draw the card and the wide life bar. Both ask for `kit.casts` (`isBoss`), which these three don't have.

## What to do

1. Add `title` (a name card line) to the lineup entry and let `isBoss` be `!!f.kit.casts || !!f.kit.title`. In `FightView`, the check for the introduction uses `kit.casts` too.
2. Give `FightView` and `Watch` a `staged` prop. The card shows the name and the boss's own line under it.
3. A boss is drawn 1.2× larger: `size` on the entry already scales the body in the sim. Set it for the drawing only, and check how `blit` handles it for fighters who aren't creatures.
4. Build the three in one function `storyBoss(id)` in `build.ts`: life ×1.8 and damage ×0.7, tuned so an on-level shade needs 35–45 s at the median over 40 seeds.
5. The fall: 2.2 s of slow motion (it follows from `isBoss`), a bigger blood burst and the `line`'s answer as the verdict.

## Watch out for

- The seeds are fixed so everyone gets the same bout, and changing stats changes who wins. For each boss, check that a level-appropriate blade, bow and staff win at least 6 of 10 tries. `Progress.tries` already changes the seed after a loss; the Tollkeeper always uses 6210, so
  give it the same.
- `isBoss` also changes the camera and the end delay in packs. Read each use before widening it.

## Done when

- All three open with a card, last 35–45 s at the median, and can be beaten by every path at the level their chapter opens.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play all three from a save at the right chapter. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
