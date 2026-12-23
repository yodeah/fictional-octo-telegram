---
title: Zoom on the killing blow
status: done
depends_on: []
priority: 6.7
tokens: 3k
tags: [done]
source: ideas.md
---
**Goal:** the camera leans in on the killing blow for about a second, then eases back to the wide shot.

## What happens now

The hit-stop (0.14 s) and slow motion (1.1 s at 0.3×) already run: `FightView.tsx` `useBout` and
`engine/main.js` `handleEvents` start them on the `death` event that settles `duel.winner`. The camera does the
opposite of a zoom: `aimCamera` in `idle/public/engine/render.js` adds `sprawl` 1.5 as soon as there is a winner
and caps zoom at 2.45 (portrait) or 1.18 (wide), so it pulls back at the moment of the kill.

## What to do

1. In `onEvent`, on a `death` with `duel.winner !== null`, remember the point between killer and fallen
   (`{ x, y, age: 0 }`). Clear it in `reset()`.
2. Age it in `updateEffects` with real frame time. Slow motion scales `dt` by 0.3, so 0.35 s of `dt` is about 1.1 s on screen.
3. In `aimCamera`, while it is young, use the existing `close` branch (built for the boss introduction): aim at that
   point with zoom about 2.9 in portrait and 1.6 wide. After it, the current framing takes over through the same easing.
4. In a pack, only the kill that ends the room zooms.

## Watch out for

- The `close` branch is already skipped for `reducedMotion`; keep that.
- Skipping a bout sends only its deaths to `onEvent`, so the zoom must also look right when it starts from a wide shot.
- The portrait branch at the end clamps zoom so both fighters fit. The `close` branch returns before it; keep it that way.

## Done when

- The last kill is visibly closer than the shot before it at 375x812 and 1280x800, and both bodies are back in frame within 2 s.
- Kills that don't end the bout leave the camera alone.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `2cd029d`, pushed and live on GitHub Pages.

**Try:** `npm run build && npm run preview` in `idle/`, open the Fight Sim, press **Begin duel** and watch the last
blow. **Watch a kill** on Hunt shows it too.

Changed from the plan above:

- Portrait zoom is 3.5, not 2.9: the shot before a melee kill is already 2.85, so 2.9 could not be seen. Wide is 1.6.
- The shot follows the fallen body, which the blow slides up to a few units, and leans at most half a unit toward
  the killer. A fixed midpoint left the body cut off or framed bare sand after a ranged kill.
- The camera closes in faster than in the boss introduction, because the slow motion slows it too.
- After a kill the portrait "keep both in view" clamp stays off, or the zoom out would snap instead of easing.

**Checked:** tests, typecheck and build; zoom and framing sampled in Fight Sim 1v1, 2v2 and pack bouts at 375x812
and 1280x800 (frames stepped by script), the live hunt, a watched hunt bout and its **Skip**. Kills that leave the
bout running keep the normal framing.

**Unchecked:** how it feels at real frame rate on a phone, and whether the portrait close-up looks soft there; a
Catacombs room in the app (the Fight Sim pack stood in); reduced motion (read in the code only). At 2× speed the
zoom lasts about half as long. The preview browser logged a service worker fetch error on `http://[::1]`; this
change does not touch the service worker.
