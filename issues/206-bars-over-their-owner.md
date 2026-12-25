---
title: Keep each health bar over its own fighter
status: open
depends_on: [205]
priority: 114
tokens: 5k
tags: [open-issue, blocked]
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
