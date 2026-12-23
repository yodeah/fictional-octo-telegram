---
title: Balance idle hunt weapons
status: open
depends_on: []
priority: 5.0
tokens: 6k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** every common weapon is a fair choice for hunting: within about 10% of its style's average.

## What happens now

Kills an hour from `shadeHunt`, averaged over the enemies within 14 levels, as a share of the style's common weapons. The figures are the same at levels 20, 40 and 70 to within a point:

- **Melee:** falx 122%, katar 106%, sica 105%, flail, axe, maul and greatsword 103–104%, glaive 100%, khopesh and gladius 99%, rapier 98%, tidelance 96%, sword, spear and trident 95%, mace 94%, **hammer 83%**.
- **Ranged:** recurve 117%, crossbow 107%, pilum 101%, heavy crossbow 100%, longbow 99%, bow 92%, **sling 84%**.
- **Magic:** cinderstaff 105%, reed wand 100%, staff 95%.
- **Uniques:** the Last Harvest (a falx) leads with 158–163%; most others are at 105–135%.

There is no check for this. `tools/arena-balance.ts` covers the arena only.

## What to do

1. Add `idle/tools/hunt-balance.ts`: print that list for levels 20, 40 and 70 and export the rows. Add `tests/hunt-balance.test.ts`: every common weapon is within 88–112% of its style's mean.
2. Tune only `damage` in the `weapons` table of `idle/src/rules/gear.ts`: falx down, hammer and sling up, recurve slightly down. The kill rate includes looting and resting, so damage must move by more than the gap.
3. Uniques of a changed base take the same factor, so their ratio stays in the rarity band (`tests/uniques.test.ts`).

## Watch out for

- The arena uses `engine/data.js` damage for common weapons, so this doesn't touch it. It does use `def.damage / weapons[base].damage` for uniques (`powers` in `build.ts`), another reason to scale both.
- Recurve and gladius come from the Pit Champions: a small edge is fine; keep them under 112%.
- Prices don't depend on damage.

## Done when

- The new test passes, `tests/arena-balance.test.ts` and `tests/uniques.test.ts` still pass, and the weapon tables in `docs/mechanics.md` match.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
