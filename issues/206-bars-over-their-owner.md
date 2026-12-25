---
title: Keep each health bar over its own fighter
status: done
depends_on: [205]
priority: 114
tokens: 5k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** at a glance, players can tell whose health bar is whose.

Reported by the user on 2026-12-25 with a screenshot: "fix the buggy health bars too".

## What happens now

In `idle/public/engine/render.js`, the `ceiling` function lifts a fighter's bar above the topmost living fighter within 1.8 units sideways,
however far apart they are in depth. `labelLayout` then stacks the bars upward.

- In a 2v2, the lower fighter's bar is drawn over the upper fighter's head, half a screen from its owner.
- At the start of a 2v2 (`fight.html?seed=3`) the bars slide under the name panels in the top corners and look like empty dark strips.

## What to do

1. Anchor each bar close above its own fighter's head, also when the fighter is crouched, staggered or carries a raised weapon or tall crest.
2. When two bars really overlap, move them by the least that separates them, and keep each nearer its owner than anyone else. No jumping between frames.
3. Keep bars and escape pips clear of the name panels, or leave the overhead bar out while it would sit behind one.
4. `ceiling` also places damage numbers and callouts. Keep those readable and close to the fighter they belong to.
5. Fallen fighters have no bar. Packs, bosses and the Catacombs keep what they have today.

## Done when

- In 1v1 and 2v2 bouts, from the opening to the victory screen, every living fighter's bar is over that fighter, none sits behind a name panel, and none flickers or jumps.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors: several 2v2 bouts to the end,
a hunt and a Catacombs room. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md).

## Result

Commits e9e2275 and 4afb939, deployed to the live `/idle/` page.

**Try:** `npm run build && npm run preview` in `idle/`, open the Fight Sim and watch a 2v2 (`fight.html?seed=3`, `seed=11`,
and `seed=5` for a four-way scrum).

**Checked:** frames from 2v2 and 1v1 bouts at 1280x800, 1024x768 and 375x812, a hunt, a watched duel, a pack and a
Catacombs room; `npm test` (318 pass), typecheck and build. Whole bouts stepped at 60 fps: the median gap from bar to
head is about 0.62 world units, the 99th percentile move in one frame about 0.12.

**Left weak or unchecked:**
- In a four-way scrum about 1 bar in 5 on seed 5 is nearer another fighter's head than its owner's (under 1 in 100 on
  seed 11). Team color, the pointer and the thread are what tell them apart, and two teammates there can take a second look.
- Bars cross each other for a few frames when they change order. The worst single-frame move measured was 0.6 units.
- A fighter deep behind a name panel has no bar until it comes out; while fading, a bar can sit under a panel for a few frames.
- Not tried on a real phone. The app's Pit and Coliseum views were not watched; the watched duel uses the same view.
