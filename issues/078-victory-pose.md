---
title: Victory pose
status: open
depends_on: []
priority: 5.0
tokens: 8k
tags: [open-issue, ready]
source: fighting-ideas.md
---
**Goal:** the winner takes part in the victory: weapon raised, both fighters in frame, nothing printed over them.

## What happens now

- `animation(duel, f)` in `render.js` falls through to `idle` for the winner. There is no victory pose in `sprites.js` (`frames` lists idle, run,
  dash, windup, active, recover, hurt, brace, stun, dead).
- `labelFighter` returns only for the dead, so the winner's bar and dash pips float over the scene.
- In the Fight Sim, `#result` ("VICTORY" and the name) is centered over the arena after 0.7 s. In the game the verdict sits below the arena.
- `FightView` keeps drawing 1.6 s before reporting (`SETTLE`, longer for a boss) and 5 s after (`IDLE`), so there is time for a pose.

## What to do

1. Add a `victory` animation to `frames` (6) and `posture`: 0–0.4 turn and lift the weapon arm overhead, then hold with a slow sway of the
   chest. Two-handed weapons go up in both hands; bows and staves are lifted upright; an unarmed shade raises a fist.
2. In `animation`, return `['victory', null, t]` for a living fighter of the winning team once the last `fallen` age passes 0.7 s and they have no action or dash.
3. Skip `labelFighter` for everyone once `duel.winner !== null`.
4. In `aimCamera`, once there is a winner, leave room at the top (about 15% of the height) and keep winner and fallen in frame.
   Move `#result` in `fight.html` to that top band.
5. Check the pose in all 16 facings in `tools/sprites.html?rows=victory`.

## Watch out for

- The Catacombs show the winner walking on after a room. `Doors.tsx` `stand()` resets the champion, but `duel.winner` stays set, so the pose must stop when
  `draw` is called with `doors` at rest or `walk`.
- Creatures have no such pose. If the pack wins, they stay idle.
- The hunt loop restarts bouts quickly; the pose must not delay it.

## Done when

- Melee, bow, staff, two-hander, bare-handed and 2v2 winners all raise what they hold, clear of the title at 375x812 and 1280x800.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
