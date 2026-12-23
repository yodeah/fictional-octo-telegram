---
title: Live hunt stays open
status: open
depends_on: []
priority: 5.0
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the live arena is part of the idle hunt for anyone who wants it, and shows what each kill paid.

## What happens now

`HuntScene` in `idle/src/ui/HuntScene.tsx` shows the arena for the first five kills of a hunt, then folds it behind "Show live
hunt". That choice is forgotten when you leave the screen. XP, obols and drops never appear on it. `Watch.tsx` starts every
bout at 1×, though the Catacombs remember their speed (`SPEED_KEY` in `CatacombFight.tsx`).

## What to do

1. **Remember.** Keep open or folded in localStorage under `ash-and-obol.live-hunt`, outside the save. With no choice made, keep
   today's five-kill rule.
2. **Pay-outs.** When a kill lands, float "+84 XP" and "+9" with the coin over the arena for about 1.5 s, and a drop's picture
   with its name. Use real numbers: the change in `totalXp`, `purse` and the Journal's newest entry between two ticks. Draw
   them as HTML over the canvas. Several kills in one tick become one line.
3. **Desktop.** From 1,000 px wide, put the current hunt and its arena in a left column that stays in view, with What next, the
   location and the enemy list on the right. Under that width keep one column.
4. **Rest when unseen.** `HuntFight` draws on every animation frame. Stop when the arena is off screen
   (`IntersectionObserver`) or the tab is hidden, and catch up on return. The catch-up code for that is there already.
5. **Speed.** Remember the speed chosen in `Watch` under `ash-and-obol.watch-speed`, checked against its `speeds` list.

## Watch out for

- One canvas is shared by all fights (`claimArena`, `showArena`). A watched bout takes it over and must give it back.
- The hunt's pay comes from the odds, not from this bout. The picture must never change the save.
- Selling, a quest reward or a raid also changes the purse. Only show obols when `kills` went up, and leave out the rest.
- Reduced motion: show the pay-out without floating.

## Done when

- Opened, left and opened again, the arena is as you left it, also after a reload.
- The floating numbers match the change in the header, and a drop matches the Journal.
- Scrolled away, the frame loop stops (check with a counter while developing, then remove it).
- At 1280x800 the arena stays in view while the enemy list scrolls. At 375x812 nothing overflows.
- A second watched bout starts at the speed chosen for the first.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch five kills in a row on each size. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
