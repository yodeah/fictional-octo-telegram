---
title: Keep fighters visible under Judgement
status: done
depends_on: []
priority: 10.0
tokens: 3k
tags: [done]
source: tasks.md
---

Follow the [Catacombs review prompt](../tasks.md#170--keep-fighters-visible-under-judgement) for the Pale Warden’s Judgement.

**Done when:** The champion and the Warden can be made out in every frame of the strike.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Done in `3e2b902`, deployed to Pages (run 51770980274). Claude Code's auto mode first blocked the worker's commit,
push and deploy; they were run after the user asked to try again.

**What to try** (`npm run build && npm run preview` in `idle/`): in Catacombs, descend the Pale Descent to the Pale Warden and watch
Judgement go off.

**What changed:** soft light falls on each struck circle behind whoever stands in it, overlapping lights take the stronger one, a thin
ring and a short glow mark each circle, and there are fewer and smaller sparks (8 a circle, not 18). The sparks were not in the prompt.
All the pillars share one depth, behind the rearmost circle and anyone standing in one, instead of each sorting at `spot.y - .3`.

**Checked:** `npm test` (317 pass), typecheck and build. A shade created and hunting, and a Fight Sim bout run to the end. The Pale Warden
watched in the built game at phone and desktop sizes (before the sparks were thinned; the thinned version was checked in a scratch page
running the same `render.js`). In three seeded boss fights at both sizes, effects changed at most 36% of the champion's part of the
picture (83% before, same measure; limit 45%) and 37% of the Warden's. The only console error was the preview browser's script fetch
failure already noted in `tasks.md`.

**Left unchecked:** real phones. The pillars are subtle on the garden's pale floor; the rings carry which circles were struck.
