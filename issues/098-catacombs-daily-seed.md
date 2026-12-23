---
title: Daily Catacombs seed with a best-run board
status: open
depends_on: []
priority: 2.5
tokens: 12k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** one Catacombs run a day that is the same for everyone, with a board of the best runs.

## What happens now

A run is fixed by its seed: `startRun(dungeon, level, maxHp, seed)`, and doors, rooms and boons are drawn from it. `beginDelve` in `delve.ts` uses `hash(shade.seed:delve:runs)`. There is no server; the other shades are bots computed from the world's seed (`bots.ts`), and boards live in
`Board.tsx`. `run.time`, `kills` and `path` are already recorded.

## What to do

1. `dailySeed(day)` = `hash('daily:' + day)` by UTC day. The dungeon rotates I, II, III by day; locked ones fall back to the deepest open.
2. Everyone enters with a set champion (Varro, Cassian or Livia at level 60, the `practiceChampion`), so builds don't matter. Costs no Energy, one counted try a day. Further tries are practice.
3. Score: rooms passed × 1000, plus life left in percent × 5, minus seconds. Store `shade.daily = { day, score, rooms, time, best }`.
4. Bots: `botDaily(bot, day)` draws a score from the bot's name and the day, spread like the results of `tools/catacombs.ts` for that dungeon. Measure that spread first and use its percentiles.
5. A "Today's descent" card in the Catacombs tab with your score, rank and top 10, and a small reward by rank (obols, no XP).

## Watch out for

- The save must record the start of the try, or reloading gives another. Use `shade.delve`'s own rules: a room left in the middle is fought to its end (`resumeDelve`).
- A normal run may be open at the same time. Keep the daily in its own field instead of `shade.delve`.
- The board resets at UTC midnight; a run started before counts for its own day.
- Say plainly in the text that rivals are the shades of your world, not other players.

## Done when

- Tests: same day, same doors for two shades; one counted try; stable board on reload.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play one daily run in the preview. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
