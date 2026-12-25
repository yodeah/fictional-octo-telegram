---
title: A lost Tollkeeper duel can be won on a later try
status: done
depends_on: []
priority: 25.0
tokens: 2k
tags: [done]
source: tasks.md
---
**Goal:** losing to the Tollkeeper is a setback, not a wall. The next challenge is a new fight.

## What happens now

The card says "You can challenge him again if you fall", but `idle/src/ui/Crossing.tsx` always opens the bout with
`seed={6210}`. The same build gets the same fight every time.

- Played in WebKit with a level 6 staff shade (Bronze staff and robes): three challenges, three identical losses, each
  "Damage dealt 10 – 168 · glances 1 – 2".
- In the sim, that kit loses seed 6210 at every level tried (2, 3, 4, 5, 6 and 8). On 30 other seeds it wins 8 to 22 times.
  A bow with leather wins at levels 2 to 5, then loses at 6 and 8.
- The duel opens the Molten Forge, so such a player can't go on until their stats or gear change, and nothing says so.

## What to do

1. Count the challenges in the save, for example `shade.crossingTries?: number`, and raise it in the same `game.act` that
   starts a duel. `challenge()` in `idle/src/rules/story.ts` already does this for the Slag Marshal and the Gatekeeper
   (`seed + tries`). Put the Tollkeeper's version in `rules/quests.ts` as a pure function that returns the seed.
2. The first try keeps seed 6210. Each later one uses 6210 plus the number of earlier tries.
3. Pass that seed to `Watch` in `Crossing.tsx`. Fix it when the bout opens, so a redraw never changes a running fight.

## Watch out for

- Count when the duel starts, not when it ends, or closing a losing fight early would replay it.
- Older saves have no counter: treat it as 0. A shade with `crossingWon` set keeps its win.
- The hunt ticks four times a second while the bout is open. The line-up and the seed must stay as they were at the start.
- [Issue 036](036-boss-presentation.md) also mentions this seed. Leave its boss stats and staging alone, and delete the
  sentence there that asks for this change.

## Done when

- Two challenges in a row with the same build use different seeds, also after a reload between them.
- A test plays the level 6 staff shade above through its first ten tries and finds at least one win and one loss.
- The first try has the same result as today for every build in the tests.
- `docs/mechanics.md` says each challenge is a new bout, as it does for the other two bosses.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Lose to the Tollkeeper once with a staff shade, challenge again and compare the damage line. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).

## Result

Commit `ae4b2aa`, deployed by Pages run 51629776718; the live `/idle/` script holds the new text and the save field.

**Try:** `npm run build && npm run preview` in `idle/`, then challenge the Tollkeeper twice with the same build and
compare the damage line. A level 6 staff shade (Bronze staff and robes, Mage points) played in the preview:

| Try | Seed | Result | Damage dealt | Glances |
| --- | --- | --- | --- | --- |
| 1 (375x812) | 6210 | loss, the line the playtest saw | 10 – 168 | 1 – 2 |
| 2 (375x812) | 6211 | loss | 84 – 195 | 3 – 4 |
| 3 (375x812, after a reload) | 6212 | win, Claim reward appeared | 99 – 126 | 1 – 2 |

At 1280x800 a first duel closed early still counted, and the next one after a reload was the second bout.
`npm test`, `npm run typecheck` and the build passed, a Fight Sim bout ran to the end and no console errors showed.

A player who lost before this update has no counter, so their next try repeats seed 6210 once.

**Unchecked:** WebKit, Firefox and a real phone; Claim reward was not pressed in the browser; the live site was not
played. Seed 6210 gives 10 – 168 in the preview browser and 18 – 168 in Node (both losses), so tries can end
differently between engines.
