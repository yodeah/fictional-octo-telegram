---
title: Reinforcing loot no longer multiplies what it sells for
status: in-progress
depends_on: [106]
priority: 7.5
tokens: 4k
tags: [open-issue, in-progress]
source: ideas.md
---
**Goal:** reinforcing is for hitting harder, not for turning cheap scrap into obols.

## What happens now

Found 2026-12-23 while doing issue 106. `value()` in `idle/src/rules/gear.ts` adds 25% to a weapon's price per
reinforcing level, and looted weapons sell at 40% of it. A looted Lantern-gold sword pays 11,972 obols; at +8 (safe at
Smithing 8) it pays 35,916, for 72 flakes that sell raw for about 230. Forged weapons are not affected: `forgedPrice` in
`trades.ts` counts only the scrap. `tools/pacing.js` never reinforces, so it doesn't show this.

## What to do

Price the sale of a reinforced or enchanted weapon as the plain weapon plus about 1.5 times the raw value of the scrap
reinforcing took. Keep `value()` as it is wherever it is not a sale. Update `docs/mechanics.md` and the Encyclopedia.

## Done when

A test shows that reinforcing a looted weapon raises its sale price by no more than 1.5 times the scrap's raw sale value.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` with no console errors. Then follow
the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this idea's row from
[ideas.md](../ideas.md).
