---
title: Redraw the seven older weapons
status: open
depends_on: []
priority: 0.9
tokens: 32k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the seven oldest weapons look as good as the newer ones.

## What happens now

`weapon()` in `idle/public/engine/sprites.js` draws sword, greatsword, spear, mace, staff, bow and crossbow with a few flat shapes each, about 5 lines of code. The others go through `championGear` with shaded faces, bindings and edges (`katar`, `gladius`, `falx`, the recurve and long bow). Bow and crossbow even share one drawing. The reed
wand and the cinderstaff reach the arena as `staff` (`simWeapon` in `build.ts`) with no look of their own, so all three common staves are the same picture.

## What to do

1. Write `championGear` versions, one weapon a commit, in the order players meet them: sword, bow, staff, spear, mace, crossbow, greatsword.
2. Follow the nearest finished one: `gladius` for the sword and greatsword, `trident` for the spear, `hammer` for the mace, the recurve bow for the bow (with `kept` for the thin limbs), the heavy crossbow for the crossbow. Keep length and grip, so poses and trails still fit.
3. Staves: three heads (gem, bundle of reeds, burning coal), chosen by `weaponLook`. Send it for common staves too (`weaponLook` is only set for weapons with a `base` today).
4. Bow and crossbow need rest, half drawn and drawn (`charge` 0–1) and a string that goes to the hand.
5. Remove the old branch once nothing uses it. Uniques in `questGear` don't change.

## Watch out for

- Each weapon is drawn in 16 facings and all poses: check rest, windup, contact and the low carry in `tools/sprites.html?weapon=…` and `idle/public/sprite-preview.html` at 40 and 100 px per unit.
- Lines under 1.5 px vanish on phones (`minPx` in the recurve bow shows how that was solved).
- Bake time: compare `stats().averageMs`; keep it under 1.5× of before.

## Done when

- All seven stand beside the gladius on the contact sheet (issue 074) without looking older, at both sizes.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch one bout with each. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
