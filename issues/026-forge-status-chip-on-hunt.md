---
title: Forge status chip on Hunt
status: done
depends_on: []
priority: 6.7
tokens: 3k
tags: [done]
source: ideas.md
---
**Goal:** the Hunt screen says what the anvil is doing, and the two queued orders can swap places.

## What happens now

The forge works while you hunt (`forgeWork` in `idle/src/rules/trades.ts`), but only Workshop → Smithing shows it.
`Forge.tsx` already has all the parts: `forgeLeft(shade, now)`, `forgeBlocked(shade)`, `Order` and `Slots`. A blocked anvil
(Pack full) is invisible from Hunt, so an overnight order can stand still without a hint. There is no way to reorder.

## What to do

1. Add `swapForge(shade, now)` to `trades.ts`: with exactly two orders, reverse them, remove `nextAt` from the one that
   moves back and set `nextAt = now + ms` on the one that moves up. Finished pieces (`made`) stay. Returns an error text or null.
2. In `Forge.tsx` `Slots`, show a "Swap orders" button when there are two. Say that the piece in hand starts over.
3. In `Hunt.tsx`, under `NextSteps`, add a one-line link when `shade.forge?.length`: "Forging 4 of 10 Bronze sword · 2 m left"
   to `workshopHref('smithing')`. When `forgeBlocked`, show "Anvil paused: Pack full" in the `warn` style, linking to the Pack.
4. Add rules tests: swap keeps `made` and scrap totals, one order returns an error, cancel after a swap refunds the right order.

## Watch out for

- Reuse `forgeLeft` for the time; don't add a timer of your own. `Hunt` already re-renders each second with `game.now`.
- The chip must not show before Smithing opens or with an empty queue.

## Done when

- The line counts down on Hunt, turns into the warning when the Pack is full, and opens the right screen when tapped.
- Swapping never creates or loses scrap or finished pieces.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update the forge lines in `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `b5a261c`, pushed and deployed (Pages run 51347448470); the live `/idle/` page serves the new build.

**Try:** `npm run build && npm run preview` in `idle/`. With Smithing open, start forging and open Hunt: the line under
What next counts down and opens Smithing. Fill the Pack and it reads "Anvil paused: Pack full" and opens the Pack.
With The Second Anvil done and two orders queued, press **Swap orders**.

- The time on Hunt is for the order in hand (`forgeLeft` on that order alone), not the whole queue.
- The line says which piece is on the anvil ("1 of 4"), while the Smithing banner counts pieces made ("0/4").
- Checked at 375x812 and 1280x800 with a test save edited to open Smithing and fill the Pack.
- Console: the only error on a clean load was service worker registration, which this browser pane refuses;
  offline caching was therefore not checked.
