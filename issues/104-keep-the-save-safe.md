---
title: Keep the save safe
status: in-progress
depends_on: []
priority: 10.0
tokens: 4k
tags: [open-issue, in-progress]
source: ideas.md
---
**Goal:** a player never loses weeks of play to one damaged or evicted browser entry.

## What happens now

The whole game is one localStorage entry, `ash-and-obol.shade.v1`, written by `save()` in `idle/src/state/store.ts`.
`load()` returns null for a missing save and for one it can't read, so a damaged save shows "Your gladiator", and
creating one overwrites it. The browser is never asked to keep the data. Save codes exist (`rules/saveCode.ts`, card at
the bottom of `ShadeSheet.tsx`), but only an Encyclopedia page mentions them.

## What to do

1. **Backup.** Write a copy to `ash-and-obol.shade.backup.v1` as `{ at, save }`, at most once a day, and only from a save
   that has just loaded properly. Never write a backup from a save that failed to load.
2. **Tell missing from damaged.** Keep `load()` as it is for its callers (`App.tsx`, `Grind.tsx`) and add a function
   that says `none`, `ok` or `damaged`. Put the decision in a pure function that takes strings, so tests need no browser.
3. **Restore card.** In `Grind`, a damaged save shows a card instead of `NewShade`: "Your save could not be read",
   **Restore the copy from <date>** when a backup reads properly, a box for a save code (reuse `importCode` and
   `replaceSave`), a button that copies the damaged text, and **Start over**, which asks first.
4. **Ask the browser to keep it.** Call `navigator.storage?.persist?.()` once a shade exists. Ignore a refusal.
5. **Reminder.** From level 10, show a small note on Hunt: "Your shade lives only on this device. Copy a save code."
   It links to the Shade screen and can be dismissed. Show it at most every 14 days, and not within 14 days of copying
   a code. Keep that date in its own localStorage key, not in the save.

## Watch out for

- `wipe()` (Delete shade) must remove the backup too, or a deleted shade comes back.
- `replaceSave` stops autosave until the page reloads. Keep that order when restoring.
- A full localStorage must not stop the main save: write the backup in its own `try`.

## Done when

- Setting the save to `{broken` in the browser and reloading shows the restore card, and restoring brings the shade back.
- A new player with no save still goes straight to "Your gladiator".
- Tests cover none, ok, damaged with a good backup, and damaged with a damaged backup.
- `docs/architecture.md` names the new keys.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Break the save by hand on a test shade, not on a real one. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
