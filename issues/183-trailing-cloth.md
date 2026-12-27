---
title: Let plumes, cloaks and straps trail the body
status: open
depends_on: [152, 261]
priority: 81
tokens: 8k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** soft parts start late, overshoot and settle, so a fighter feels heavy and alive.

## What happens now

Cloth follows one number, `p.sway`, set by the pose in the same frame. Crest, loincloth, cloak and hair move with the body, not after it.

## What to do

1. Compute a delayed sway inside `posture` from the animation's own progress: `lag(t)` samples the body's lean and turn a little earlier. No state between frames, so the baked cache still works.
2. Use it for crest tips, cloak and cape hems, loincloth, pteruges, tassels and long hair, more at the tip than at the root.
3. In recovery let it pass the rest position once and settle. After a dash the cloth arrives last.
4. Idle: slow breathing in the hem and crest, never in step on both fighters.

## Watch out for

- The cache key must not gain a new part.
- Cloth stays above the sand when a body lies down.

## Done when

- At half speed, a slash, a dash and a stop each show the cloth arriving after the body, with no jump between animations.
- Show matched before and after images at both sizes, including the moment the body stops and the cloth catches up.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
