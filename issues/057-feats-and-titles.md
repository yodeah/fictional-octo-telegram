---
title: Feats and titles
status: open
depends_on: []
priority: 2.0
tokens: 15k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** feats for things worth doing once, with titles to wear on the highscores.

## What happens now

Nothing records achievements. Most facts can be read from the save: `kills`, `earned`, `level`, `slayerXp`, `pk` (won, lost, taken), `pit`, `ladder1v1`, `catacombs` (cleared, best, runs), `quests`, `crossingChapter`, `story`. Issue 115 adds `slain`, issue 051 `found`.

## What to do

1. `idle/src/rules/feats.ts`: about 40 feats, `{ id, name, text, title?, done(shade), progress?(shade) }`. Only what the save can prove; no counters just for this in the first version.
   Groups: the hunt, the sand (Pit and Gloam), the Catacombs, the trades, the story, gear.
2. `shade.feats?: Record<string, number>`, the time each was reached. `checkFeats(shade, now)` runs after `catchUp`, after each `act` in the store and at most once a second.
3. For old saves, everything already done is granted in one go with one Journal line, not forty.
4. A Feats page under Shade, by group, with progress bars and dates.
5. Titles: `shade.title?`, chosen on that page and shown behind the name on the Highscores, in your profile and in the arena's HUD. A third of the bots have one from `hash(name:title)`, fitting their level.
6. Each feat also pays a few obols by difficulty.

## Watch out for

- `act` runs often: keep `checkFeats` cheap by skipping feats already reached.
- Names are used in seeds for bots only; adding a title to a displayed name must not go into any `hash`.
- Titles stay in the premise ("Twice-Fallen", "Friend of the Ferry").

## Done when

- Tests go through every feat's `done` with a made-up save, and none is impossible.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
