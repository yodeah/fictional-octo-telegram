---
title: Coming back after a long absence never freezes the game
status: open
depends_on: [145]
priority: 5.0
tokens: 6k
tags: [open-issue, blocked]
source: tasks.md
---
**Goal:** the game answers within a second of opening, however long the shade was away.

## What happens now

`catchUpWithRaids()` (`idle/src/rules/raid.ts`) simulates each raid to its end on the main thread, before the first screen.
"Waking your shade…" stays up and nothing can be tapped.

| Shade | Away | Raids | Sim steps | Time in Node on a busy 8 GB Mac |
| --- | --- | --- | --- | --- |
| Level 22 archer | 24 h | 14 | 18,663 | 0.6 s |
| Level 52 tank | 24 h | 126 | 252,340 | 4.6 s |
| Level 90 mage | 24 h | 272 | 285,368 | 8.4 s |
| Level 100 blade | 24 h | 300 | 436,369 | 12.4 s |
| Level 100 blade | 48 h (Lantern) | 629 | 919,400 | 26.9 s |

In the browser, the level 100 shade took 5.5 s after 24 hours in WebKit. After 48 hours Chromium still showed no screen after
15 s. Other work was running on the Mac, so trust the step counts more than the seconds. No phone was measured.

[Issue 145](145-raids-a-day.md) removes most raids. Do it first, measure again, and close this issue as not needed if a
48-hour return at level 100 blocks for under 200 ms.

## What to do

1. Split the catch-up so it can pause between raids: a generator, or a function that resolves one raid and says whether more
   are left. The raid tests and any Node callers keep a plain version that runs to the end.
2. In `useGame`, run it in slices of about 12 ms and yield between them, as `useOdds.ts` does for practice bouts. Show progress
   under "Waking your shade…" once it takes over 300 ms.
3. Save only when the catch-up is complete. Closing the app halfway must leave the old save, so the next start gives the same
   result.

## Watch out for

- The catch-up changes the shade in place. Work on a copy and swap it in at the end, or autosave and `pagehide` could store half
  a day with `lastSeen` still in the past, and the next start would pay for it twice.
- `act()` runs a catch-up of its own before each action. It must not start while a sliced one is running.
- Time moves on during the slices. Fix `now` at the start and let the next tick cover the rest.
- React runs effects twice in development. Only one catch-up may finish.
- A long bout can take more than one slice by itself. Yield inside it if a single raid blocks for over 50 ms.

## Done when

- With a 48-hour absence at level 100, no single task blocks the page for more than 100 ms.
- The sliced and the plain version give the same save, field for field, for the five shades above.
- Closing the page halfway and opening it again gives the same result as one uninterrupted return.
- `docs/architecture.md` describes the new start.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Set `lastSeen` back 48 hours in a level 100 save and record a performance trace. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).
