---
title: Fighters lit by the arena
status: open
depends_on: [179, 184]
priority: 71
tokens: 10k
tags: [open-issue, blocked]
source: fighting-ideas.md
---

Part of the [arena look plan](../docs/arena-look-plan.md). Issue 184 adds the cast shadow, so step 3 below is only its color and strength here. On its own, tinting the
present art was hardly visible in a test, so do it after 179 and make the difference between lit and shaded sides large.
**Goal:** fighters look as if they stand in the arena they fight in: warm in the forge, cold in the temple, moonlit in the garden.

## What happens now

`bake` in `sprites.js` takes shadow and rim color from the team look only (`looks[team].rim`), so a fighter is the same picture on every map.
`footing` in `render.js` draws a centered oval shadow. Map light exists only in the floor: `floorLight`, `theme().braziers` and the pits.

## What to do

1. Tint in the bake, not at draw time. A bout has one map, so add `setLight(theme)` to `HadesSprites` that works like `setResolution`: a new theme
   clears the cache. That adds no cache entries, and phones pay nothing per frame.
2. Give each theme (`temple`, `forge`, `garden`) a rim color, a shadow tint and a light direction, and mix them 35–50% into the team's rim so
   the two sides stay distinct. Call it from `draw` where `mapKey` changes.
3. In `footing`, offset and stretch the shadow away from the theme's light by 0.2–0.4 units.
4. Near fire (braziers and the forge pit, within about 2.5 units), add one extra `blit` with `lighter` at 0.10–0.18 alpha that flickers with
   `clock`, the way the hurt flash does.

## Watch out for

- Don't use `ctx.filter`: Safari on iPhone ignores it.
- Portraits and previews (`HuntScene.tsx`, `FighterPortrait.tsx`, `ChampionPreview.tsx`) share the sprite module. They need a neutral light, and switching back and
  forth must not re-bake every frame. Keep the light in the cache key if both can be on screen together.
- Team colors must still be told apart for red-green color blindness: check the ring and rim together.

## Done when

- Screenshots of the same two fighters on the three maps are clearly lit differently, and the sides are still obvious at 375x812.
- `HadesSprites.stats()` shows no more cached frames after a bout than before the change.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
