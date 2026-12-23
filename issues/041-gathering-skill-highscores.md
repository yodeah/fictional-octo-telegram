---
title: Gathering skill highscores
status: open
depends_on: []
priority: 4.3
tokens: 7k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** highscores for Mining, Smithing, Fishing, Cooking and Slayer, against the bots.

## What happens now

`Board.tsx` ranks `Entry` rows by `rankBy(entries, board)` for `overall`, `infamy`, `pit` and the five stats. Bots have no trades. They get such extras from their name and age without storing anything: `botInfamy` and `botPit` in `bots.ts` are the pattern.

## What to do

1. `botSkill(bot, now, skill, level)` in `bots.ts`: hours in the world × diligence × a per-skill taste from `hash(name:skill)` (a third of the bots don't practice it). XP an hour comes from the real rules: mining `5 × tier` every 6 s, fishing every 8 s, smithing about 20 × tier a piece, Slayer about
   `slayerXpPerKill` of its level's enemy for a tenth of its hours. Bots work the trade 5–20% of the time.
2. Skills cap at rank 8 (Slayer 20), so rank by XP and show the rank beside it.
3. Add the five boards to `BoardId` and `rankBy`. Thirteen tabs are too many for a row: use two groups, "Combat" and "Trades", as a small switch over the existing `.seg` tabs.
4. Your row reads `miningXp`, `smithingXp`, `fishingXp`, `cookingXp` and `slayerXp`.
5. Tests: the same bot gives the same number on reload, it never falls over time, and a new shade isn't last on every board.

## Watch out for

- `useWorld` runs on every ten-second tick for 240 bots; compute a trade's numbers only while its board is open.
- Rank a player who works a trade all day against the best bots: the top must be reachable within about 60 days.

## Done when

- All boards work at 375x812 without sideways scrolling, and your own row shows with its neighbors.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
