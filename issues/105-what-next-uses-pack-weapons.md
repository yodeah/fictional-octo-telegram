---
title: What next uses the weapon in your Pack
status: in-progress
depends_on: []
priority: 10.0
tokens: 2k
tags: [open-issue, in-progress]
source: ideas.md
---
**Goal:** "What next" on Hunt offers the better weapon you already own instead of sending you to buy one.

## What happens now

Seen 2026-12-23: a shade with Strength 15, a bronze weapon and four Iron swords in the Pack reads "Iron weapon. You can
wield one. Forge it or buy it from a sutler". `nextGear` in `idle/src/rules/next.ts` looks in the Pack only when the
shade is bare-handed.

## What to do

1. Add a step `{ kind: 'wear', key }` to `GearStep`. Return it when the Pack holds a weapon that `equip()` accepts and
   that beats the worn one.
2. "Beats" means more `killsPerHour` from `shadeHunt` against the enemy being hunted, by at least `AUTO_EQUIP_GAIN`, and
   not turning a safe hunt risky. Try it on a copy of the shade, as `autoEquip` in `farm.ts` does. Use its helper if
   it can be shared; don't write a second formula. With no hunt running, fall back to a higher metal in the same style.
3. When several qualify, take the best one. It comes before `wield` and `train` and after `equip` (bare-handed).
4. In `idle/src/ui/NextSteps.tsx` show the weapon's name, "In your Pack · +12% kills an hour" and an **Equip** button that
   calls `equip` through `game.act` and reports an error with `say`.

## Watch out for

- `Hunt` redraws four times a second. Work the step out only when gear, Pack, stats or hunt change (`useMemo` with a key,
  as `Pack.tsx` does).
- A two-handed weapon stows the shield. The comparison has to include that, which `equip()` on a copy does.

## Done when

- The case above names the best weapon in the Pack, and Equip puts it on and moves the step along.
- With nothing better in the Pack the old texts show.
- `tests/next.test.ts` covers a better Pack weapon, one the stats don't allow, and a worse one.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Equip from the card once on each size. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
