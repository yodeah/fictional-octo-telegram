---
title: Bounties
status: open
depends_on: []
priority: 2.5
tokens: 12k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** put obols on a rival's head, and see that someone collects.

## What happens now

The Gloam has targets, a ladder and raids on you (`pk.ts`, `ladder.ts`, `raid.ts`). `shade.raids` names the bots who robbed you, and you can't do anything about it beyond hunting them if they're in range. Bots don't fight each other; their state is computed from name and time.

## What to do

1. `shade.bounties?: { bot: number; pot: number; at: number }[]`, at most three. Post from a raid entry, a target row or a profile. Pot at least 10 × the target's combat level; it leaves your purse at once.
2. Someone collects: `bountyClaim(bot, pot, at)` gives the hunter and the time from `hash`: between 6 h and 5 days, sooner for a bigger pot, by a bot whose level is in range. Nothing is stored until it is due, as with `botInfamy`.
3. When collected: a Journal line ("Varn the Pale brought down Mirelle Coldwake for your 400 obols"), the target's purse counts as robbed (`pk.robbed`), and you gain 5 Infamy.
4. You can claim bounties too: about three bots at a time have one posted by others (from `hash(day)`), shown on their row in Targets; winning pays the pot.
5. Rules in `idle/src/rules/bounty.ts`, applied in `catchUpWithRaids` so time away counts.

## Watch out for

- Money must not come from nothing: bounties you claim are new obols. Keep their total under about 10% of an active player's daily income.
- A target who levels out of range before you attack keeps the bounty for the others.
- Cancelling returns 90%.

## Done when

- Tests cover posting, collecting while away, cancelling, reloading and two bounties on one bot.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
