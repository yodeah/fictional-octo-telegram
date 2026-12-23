---
title: Weekend events
status: open
depends_on: []
priority: 1.6
tokens: 25k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** something happens on weekends: a Blood Moon in the Gloam one week, a tournament the next.

## What happens now

Nothing depends on the calendar except daily resets. Time-based state is computed from `now` and seeds; there is no server.

## What to do

1. `idle/src/rules/events.ts`: `eventAt(now)` returns `{ id, starts, ends }` or null. Friday 18:00 to Sunday 24:00 UTC, alternating by week number.
2. **Blood Moon:** in the Gloam, wins pay double obols and Infamy, Energy returns every 2 h instead of 3, and bots raid twice as often. Three rules read the event: `goldTaken`'s caller, `pkState` and `raidCandidates`.
3. **Tournament of the Dead:** 16 shades near your level, you among them. Single knockout, one round every few hours or on demand, computed with `runBout` from seeds fixed by the week. Each of your bouts can be watched. Obols for each round, and a relic or title for the winner.
4. A banner on Hunt and a mark on the tab during an event, and "Blood Moon in 2 days" from Thursday.
5. The arena under a Blood Moon: a red sky and light for the garden and temple (`theme()` in `render.js`), driven by an option of `draw`.
6. Do it in two commits: the frame with the Blood Moon, then the tournament.

## Watch out for

- `pkState` works out Energy over a span that may start before the event: count the hours in and out of it separately.
- `catchUpWithRaids` covers days away: use the event at the time of each raid, not of the return.
- The tournament needs its state in the save (round reached, lost or not), or reloading would repeat a loss. A fight's seed must not depend on when it is opened, but should use your current gear.
- A clock set to the weekend can't be prevented. Just make sure one weekend pays once.

## Done when

- Tests with fixed times cover the start, the end, being away over a weekend, and a full tournament won and lost.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
