---
title: Pin one unfinished quest
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** pin one quest and see its progress where you work on it.

## What happens now

`nextQuest(shade)` in `next.ts` already shows one quest step on Hunt through `NextSteps`, but the game picks it: first anything ready, then the story, then lessons, then the first open errand. A player saving up for one errand can't follow it, and for errands it only says "Open in the Quest Journal". The Workshop shows no quest at all.

## What to do

1. `shade.pinned?: string`, an errand id. A pin button on each open errand card in `Quests.tsx`; pinning another replaces it, and finishing clears it.
2. `errandProgress(shade, errand)` in `errands.ts`: one entry per need and delivery, `{ label, have, need, done }` (rank, level, items, obols). The card in Quests uses it too, so both agree.
3. `nextQuest`: anything ready to turn in still comes first, then the pinned errand with its first unfinished line ("Grave-steel scrap 7 of 12").
4. On each Workshop station, show a line when the pinned errand needs something from there: scrap at Mining, fish at Fishing, cooked food at Cooking, ranks at their station. Map keys by `item(key).kind` and `supply`.
5. On Hunt, if it needs essence or an enemy's drop, name the enemy to hunt.
6. Tests for the progress lines of all errands and for the pin clearing.

## Watch out for

- Reinforced or enchanted copies don't count for a delivery; use the same check as `errandReady`.
- The forge hands over scrap when an order starts: warn on the anvil if an order would use scrap the pinned quest needs.

## Done when

- With a pinned errand, Hunt and the right station show live numbers at 375x812.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
