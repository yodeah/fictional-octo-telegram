---
title: Show what a stat point does
status: done
depends_on: []
priority: 7.5
tokens: 4k
tags: [done]
source: ideas.md
---
**Goal:** a new player can see what a stat point does before spending it.

## What happens now

`idle/src/ui/ShadeSheet.tsx` shows five stats with one line of help and +1 / +5 buttons. Nothing says what a point changes,
and undoing a choice costs a Draught of Lethe.

## What to do

1. Add a pure function in `idle/src/rules/`, for example `statPreview(shade, stat)`. It copies the shade, adds one point and
   compares `shadeHunt` before and after against the current hunt, or against the strongest safe enemy here when idle.
   Return the change in XP an hour in percent and the change in `hurtShare` (life a kill takes).
2. Under each stat, show the result in one short line: "+1.8% XP/h", "3% less life lost a kill", or "Nothing on this hunt".
   Say which hunt it was measured on once, above the list.
3. Name the next unlock with the points missing: the next weapon metal for the stat its style uses, the next armor metal for
   Defence (`tiers`, `requirement`), Dash at 10 (`DASH_STAT`), the spellbooks (`magic.ts`) and enchanting at Magic 30. The next
   technique is there already (`nextTechnique`). Show only the nearest of them all.

## Watch out for

- Use the same trick as `huntComparison` in `ItemView.tsx` so the first ten quick kills don't distort the figures.
- The page redraws four times a second. Use `useMemo` keyed on stats, gear, hunt, level and food.
- Weapon metals need the damage stat, not Attack. Read `requirement()`, don't assume.
- Show one decimal under 10%, and never "+0.0%".

## Done when

- With points to spend, a blade shade sees a gain on Strength and Attack, less life lost on Defence, and "Nothing on this
  hunt" on Magic.
- With no points left the preview is hidden and the next unlock stays.
- The rows don't get taller than about 100 px at 375 px wide.
- A test covers a blade, a bow and a staff shade.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Spend a point and see the lines change. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `7f5d224`, deployed to GitHub Pages (run 51293655337); the live `/idle/` page serves the new build.

**Try:** `npm run build && npm run preview` in `idle/`, open Shade with a point to spend, press +1 on Strength and watch
its lines change. With no points left only the next unlock shows.

- "Show only the nearest of them all" is read per stat: each row names its own nearest unlock, replacing the technique line.
- A point that makes a risky hunt safe reads "Makes this hunt safe" instead of a drop in XP from losing the risk bonus.
- Rows measure 85 to 102 px at 375 px wide.
- Checked in the preview: a new blade shade at 375x812 and 1280x800. Bow and staff shades, risky hunts and food are
  covered by the rules only (tests for bow and staff; none for risky hunts or food).
- The preview console showed one error, the service worker failing to register on the throwaway `check109.localhost`
  origin. Not checked on a real phone or on the live page beyond the build it serves.
