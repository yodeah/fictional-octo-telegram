---
title: Armor tier looks
status: open
depends_on: [74]
priority: 53.8
tokens: 8k
tags: [open-issue, blocked]
source: fighting-ideas.md
---
**Goal:** better metal looks better: Bronze and Lantern-gold plate are easy to tell apart in the arena.

## What happens now

`armorLooks` in `sprites.js` has one drawing per armor type. The tier never reaches the renderer: `fighterFrom` in `idle/src/rules/build.ts` sends `armor` and
`weaponTier`, but no armor or shield tier. `createFighter` in `sim.js` copies any extra gear field onto `f.kit`, so a new field needs no sim change.

## What to do

1. In `build.ts`, add `armorTier` (and `shieldTier`) to the entry. Pass them on in `specOf` in `render.js` and in the sprite specs of `HuntScene.tsx`.
2. Add a `tierLook` table in `sprites.js` for the eight metals (Bronze, Iron, Grave-steel, Obsidian, Ember-forged, Styx-tempered, Nightglass, Lantern-gold): a trim color, a metal tint, and
   from tier 4 rivets or an edge line, from tier 6 a faint glow line.
3. Apply it to the shared parts: belt, shoulder edge, trim lines and shield rim. Don't redraw each armor. Cloth and leather change trim and stitching only.
4. Add both tiers to the cache key in `get`.
5. Review on the contact sheet from issue 074 and add a tier row there.

## Watch out for

- No armor (`appearance.bare`) and Varro's and Cassian's own outfits have no tier: leave them alone.
- The team color must stay the strongest color on the body.
- One bout has at most a few tiers, so the cache grows little; check `HadesSprites.stats()`.

## Done when

- Bronze, Obsidian and Lantern-gold plate can be told apart at arena size on a phone, and so can the same three in leather.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
