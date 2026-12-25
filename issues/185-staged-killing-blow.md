---
title: Stage the killing blow
status: open
depends_on: [159]
priority: 83
tokens: 7k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** you know at once that this was the last blow, and it feels like it.

## What happens now

The winner's blow plays at 0.3x for 1.1 s with a short pause (`FightView.tsx`, `main.js`), and the camera eases toward the kill (`finisher` in `render.js`). The arena
looks the same as for any other hit.

## What to do

1. Hold the contact frame about 8 frames (0.14 s now), then release into slow motion that eases back to full speed instead of switching.
2. During the hold, dim everything but the two fighters: one dark layer between scenery and fighters at about 45%, gone within 0.8 s.
3. One strong effect at the wound, in the direction of the blow: a burst, then a single long arc of blood onto the sand.
4. The crowd falls still for the hold, then rises.
5. Hide damage numbers, bars and labels for that second.
6. Keep all of it in one function that says how far the staging has got, so issues 078, 186 and 187 can build on it. Use the same one in `main.js` and `FightView.tsx`.

## Watch out for

- The live hunt kills every few seconds: there use only the hold and the burst.
- With `prefers-reduced-motion`, no zoom or slow motion; a short dim is fine.
- In 2v2 and the Catacombs only the blow that decides the bout is staged.

## Done when

- In ten seeded bouts the final blow is never covered by text or another fighter's effects, and the whole staging takes under 1.6 s.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
