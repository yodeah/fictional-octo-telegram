---
title: Two open tabs never overwrite each other
status: open
depends_on: []
priority: 6.7
tokens: 6k
tags: [open-issue, ready]
source: tasks.md
---
**Goal:** what a player does in one tab is never undone by another tab left open.

## What happens now

Every open tab keeps its own copy of the shade and writes it to `localStorage` every 5 seconds
(`idle/src/state/store.ts`). Nothing listens for the other's writes, so the last writer wins.

Reproduced in Chromium with a level 22 archer: Hunt open in tab B, a purchase in tab A. The purse went from 21,000 to 20,920
and the item arrived. Within 6.5 seconds the save read 21,000 with no item. Which copy survived depended on the tab closed
last. A rare find, a level or a spent stat point can go the same way.

From the code, not tried: an old tab can also write over an imported save code or bring back a deleted shade, because
`replacing` and `deleted` are known only to the tab that did it.

## What to do

1. One tab plays at a time and the newest wins. On start, `useGame` writes a random tab ID to its own key, such as
   `ash-and-obol.tab.v1`. A tab that sees another ID through the `storage` event goes to rest.
2. A resting tab stops the ticker and the 5-second save, and never writes again. That includes the saves on `pagehide`, on
   `visibilitychange` and in the effect's cleanup.
3. It shows a full-screen note: "Your shade is being played in another tab", with one button, **Play here**. The button takes
   the ID back and reloads the save from storage, not from memory.
4. Check the ID in `save()` as well, right before writing. A frozen phone tab can wake up and save before it hears the event.
5. Before a tab yields, it must not save: the newer tab has already loaded.
6. Apply the same rule to `replaceSave()` and `wipe()`, so other tabs rest after an import or a deletion.

## Watch out for

- `act()` changes a copy, saves it, then puts it in place. If the tab lost the ID, return an error and change nothing.
- The title menu calls `load()` too, only to read. It must not claim the save. Practice Catacombs and the Fight Sim don't use it.
- A reload is a new tab ID in the same tab and must never show the note. Neither should Back and Forward, which can revive
  a page from the browser's cache: check the ID on `pageshow`.
- If `localStorage` throws, the game must run as it does today.
- A Catacomb room being fought is saved by its seed. Taking over in the middle must not refight it differently.

## Done when

- The purchase above survives with both tabs open for 30 seconds and after closing them in either order.
- Play here in the old tab shows the newer purse, and the other tab rests.
- Import and delete in one tab leave the other resting.
- The ownership rule is a pure function with tests. `docs/architecture.md` describes it beside the save.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Repeat the two-tab purchase in Chromium, Firefox and WebKit. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).
