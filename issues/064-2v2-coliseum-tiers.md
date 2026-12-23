---
title: 2v2 Coliseum tiers
status: open
depends_on: [68]
priority: 1.5
tokens: 20k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** the Coliseum for two: climb tiers with your Sworn beside you.

## What happens now

Depends on issue 068, which builds the 1v1 Coliseum: tiers, rungs, first-clear rewards and marks. The 2v2 parts exist from the Gloam: `recruitSworn`, `swornFighter`, `swornFor` (`ladder.ts`), `lineup2v2` (`build.ts`), and `boutResult` decides any line-up.

## What to do

1. Read issue 068's rules file first and extend its data: each rung gets an optional `partner`, so the same six tiers work for pairs. Give the 30 pairs a theme each (two brothers with nets, a mage and her guard).
2. A separate record `coliseum.pairs`, with its own highest rung. First clears pay 70% of the 1v1 obols and the same marks.
3. Your Sworn fights at the level `swornFighter` gives. Show both partners with `FighterPortrait` and the trial odds.
4. A switch "Alone / With your Sworn" on the Coliseum screen, as in the ladder.
5. Balance with 40 bouts a rung: an on-level shade with an on-level Sworn wins 45–65% on the rung of its level.

## Watch out for

- A Sworn is a bot whose level grows by itself: a strong one could carry a weak player. Limit it to your combat level + 5 here.
- The seed of a try comes from the save and the count of tries, as in 068.

## Done when

- All tiers can be entered with a Sworn, the balance table is in this issue, and rewards are paid once.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
