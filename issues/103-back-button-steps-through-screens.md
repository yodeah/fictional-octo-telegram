---
title: Back button steps through screens
status: done
depends_on: []
priority: 13.3
tokens: 3k
tags: [done]
source: ideas.md
---
**Goal:** the phone's Back button returns to the previous game screen, and closes whatever is open on top first.

## What happens now

Seen 2026-12-23: Hunt, Shade, Pack, then Back lands on the title menu. `selectTab` in `idle/src/ui/Grind.tsx` calls
`history.replaceState`, so all screens share one history entry. Item pages, Workshop stations and Techniques use real
links and already work.

## What to do

1. In `selectTab`, add a history entry when the hash changes (`history.pushState` plus the `hashchange` event it
   already sends). Back then changes the hash, `App.tsx` re-reads the route and the `[start]` effect in `Playing`
   sets the tab. The `location.hash !== hash` test already stops a repeat tap from adding an entry.
2. Keep `replaceState` where an address is only tidied up: `#grind` and `#grind/tutorial` becoming a tab address.
   Make sure Back can't land on `#grind/tutorial` and restart the tour.
3. Add one small hook, for example `idle/src/ui/useBackCloses.ts`: while a layer is open it holds an extra history entry
   with the same address, and `popstate` closes the layer. Closing it with its own button calls `history.back()` so no
   dead entry stays behind.
4. Use the hook for the drawer (`NavDrawer.tsx`), watched bouts (`Watch.tsx`), the enemy card (`EnemyDetails` in
   `Hunt.tsx`), the shade profile (`Board.tsx`) and the full-screen hunt (`HuntScene.tsx`).
5. Picking a screen in the drawer must replace the drawer's extra entry with the new screen's. `history.back()` is
   asynchronous, so calling it and then pushing loses the new screen.

## Watch out for

- A bout in the Pit settles its wager in `onEnd`; Back must close it exactly as the Close button does.
- The away report has a button of its own and is not part of this.
- React runs effects again when a component remounts: one open layer means one extra entry.

## Done when

- Hunt, Shade, Pack, then Back twice shows Shade and then Hunt; one more leaves for where you came from.
- With the drawer, a bout, an enemy card or a profile open, Back closes only that.
- Opening and closing the drawer ten times, then pressing Back once, leaves the screen.
- The guided tour still moves between screens, and Forward works.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Try Back with the browser button at both sizes, since no test covers history. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `4d69900`, pushed and deployed (Pages run 51273381555); the live `/idle/` page serves the new build.
The glimpse dialog closes on Back too.

**Try:** Hunt, Shade, Pack, then Back twice. Open the menu, a watched bout, an enemy card or a profile and press Back.

**Left unchecked:**

- A real phone (iOS swipe back, Android system Back). Checked in the desktop Browser pane at 375x812 and 1280x800.
- The glimpse dialog on Back was not opened in the preview.
- The Catacombs run screen is not a layer: Back there goes to the previous screen, and the run waits under Resume.
- The pane logs "An unknown error occurred when fetching the script" on load, on the live site too. It looks like
  the pane refusing the service worker, which this change does not touch.
