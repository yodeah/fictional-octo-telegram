---
title: Ascension
status: open
depends_on: []
priority: 1.6
tokens: 25k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** at level 100, pay the Ferryman to go round again: back to level 1, with something kept forever.

## What happens now

At level 100, XP still counts toward `totalXp`, but nothing grows. One visit a day reaches it on day 83, others never before day 90 (issue 028 will push it later). The premise allows no redemption: the ferry goes nowhere, and that is the story here.

## What to do

1. Design in a few lines first, in this issue: name ("The Second Crossing"), cost, what resets, what stays. A proposal: needs level 100, all three story chapters and 100,000 obols.
2. **Resets:** level, XP, stats, story and lessons, zone, hunt, Slayer task, common gear. **Stays:** name, looks, uniques, relics, trades, Slayer rank, Infamy, collection, feats, half of the Vault.
3. **Permanent:** `shade.crossings = n`: +5% XP and +2 starting stat points each, up to 10. A mark on the sprite and the highscores.
4. `ascend(shade, now)` in `idle/src/rules/ascend.ts` builds a new shade with `newShade` and copies what stays, so a forgotten field resets rather than leaks. Write the list as data and test it against every key of `Shade`, so a new field can't be missed.
5. A two-step confirmation with the exact lists of what is lost and kept, and a fresh save code to copy first. After it, a short scene in the style of `Glimpse`.
6. Highscores: rank by crossings, then `totalXp`. `totalXp` goes on counting.

## Watch out for

- Uniques at level 1 can't be worn until stats allow, so early levels are quick but not trivial. Check the second climb with a new profile in `tools/pacing.js`: 55–70% of the first one's time.
- `shade.seed` and `created` decide the bot world. Keep both, or all rivals change; but `shadeProtected` uses `created` (72 h of safety), so check it by level.
- The apprentice lessons unlock trades (`skillOpen`): trades that stay must stay open.
- This deletes progress on purpose. The backup of the save (`saveSafe.ts`) should be written just before.

## Done when

- The key-by-key test passes, the pacing target is met, and going through it in the preview at both sizes gives a playable level 1 shade.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
