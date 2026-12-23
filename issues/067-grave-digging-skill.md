---
title: Grave-digging skill
status: open
depends_on: []
priority: 1.1
tokens: 35k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a new gathering trade, Grave-digging, that feeds crafting with bones, cloth and grave goods.

## What happens now

Gathering is generic in `gathering.ts`: `jobs` lists `mine` (scrap, 6 s) and `creel` (fish, 8 s), and both run together. Trades open through lessons (`skillUnlocks.ts`), have a station in `Workshop.tsx` and a rank from `skillLevel`. Armor can't be made well: of the 20 armors, only plate, sunscale and tideguard are in `patterns` (`trades.ts`), all for blades, and scrap is the only material.

## What to do

1. Write the numbers first, in this issue: eight materials by tier (from Wet linen to Moon-pale silk), a 10 s interval, XP 6 × tier, and what each makes. Check supply against demand: an hour of digging makes about two pieces of armor.
2. Rules: a third job `dig` with `shade.dig` and `diggingXp`, items `grave.1`–`grave.8` (kind `supply`) in `gear.ts`. `gather` merges two jobs in time order by hand (`first`, `second`): make it general for any number.
3. Crafting: robes, leather, cloaks and shrouds at the anvil's sister, a sewing bench that uses the same order queue (`queueForge`), with cloth in place of scrap.
4. Now and then a find: 1 in 400, a gem, a relic of low rank or a memory fragment (issue 048, if done).
5. A lesson quest after Cooking, a station in the Workshop with its own art, an entry in the Encyclopedia and a board on the Highscores (issue 041, if done).
6. `tools/pacing.js`: a digger profile, and the others unchanged.
7. Four commits: gathering, crafting, quest and art, balance.

## Watch out for

- `gather` must give the same result online and offline; its test has to include three jobs at once with one free Pack slot.
- `tests/skills.test.ts` and `seen.ts` (blocked carts) list the jobs by name.
- Selling materials must pay less than hunting; read issue 106 first, which found that raw scrap pays too well.

## Done when

- A shade can learn it, dig overnight, sew and wear a robe, and income per hour stays below hunting at every tier.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
