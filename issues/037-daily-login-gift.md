---
title: Daily login gift
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a small gift each day you come back, growing over seven days.

## What happens now

The only daily thing is `claimDailyEnergy` (+2 Energy on the first Gloam visit of a UTC day, `pk.bonusDay`). There is no gift and no streak. Shops and gem stock also reset by UTC day (`exchangeDay`).

## What to do

1. Rules in a new `idle/src/rules/gift.ts`: `shade.gift?: { day: number; streak: number }`, `giftReady(shade, now)` and `claimGift(shade, now)`.
2. The seven gifts: days 1–6 pay obols equal to 5, 6, 7, 8, 9 and 10 minutes of the best safe hunt (use `goldPerHour` from `shadeHunt`, at least 30); day 4 adds two cooked fish of a tier you can cook; day 7 gives a +2 charm in the stat you've trained most. Then it starts over.
3. Missing a day lowers the streak by one step instead of resetting it.
4. A card at the top of Hunt when it is ready: "The ferry keeper left you something", seven marks and a Claim button. It is gone after claiming.
5. First gift on the second day, so it doesn't add to the crowded first minutes (`tests/first-minutes.test.ts`).

## Watch out for

- Days by UTC as elsewhere. A clock set back must not pay again: only claim when `day > gift.day`.
- Obols: about one hour of hunting a week. Compare the purse after 30 days in `tools/pacing.js` with and without.
- If the Pack is full on day 7, keep the gift waiting.
- Keep the tone of the premise: the dead get small mercies, no confetti.

## Done when

- Tests cover seven days in a row, a missed day, a clock set back and a full Pack.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
