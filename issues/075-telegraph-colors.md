---
title: Telegraph colors
status: open
depends_on: []
priority: 55.0
tokens: 6k
tags: [open-issue, ready]
source: fighting-ideas.md
---
**Goal:** a viewer can tell from the floor mark whether a windup is heavy, unblockable, guard-breaking or a shot.

## What happens now

`telegraph(f)` in `render.js` draws the area of a windup in the team's glow color, whatever the attack. The action has no flags, but the data does:
`const w = weapons[a.weapon]; const move = a.alt ? { ...w, ...w.alt } : w` gives `heavy`, `breaks`, `guardBreak`, `unblockable` and `style`.
Kicks (`a.kind === 'kick'`) are unblockable and bashes interrupt.

## What to do

1. Add `threat(a)` returning one of `unblockable`, `guardbreak` (`breaks` or `guardBreak`), `heavy`, `shot` or `plain`, in that order of priority.
2. Keep the fill in the team color, so it stays clear whose attack it is. Color only the outline: unblockable red, guard break
   violet, heavy amber, shot and plain as now. Double the outline's width for heavy.
3. Don't rely on color alone: give unblockable a dashed outline and guard break a small notch or cross at its far edge.
4. Add the key to the Encyclopedia's fight article and as one line under the Fight Sim's controls.

## Watch out for

- Boss spells use `warningMark`, not `telegraph`. Leave those colors alone and check the new ones don't clash with them.
- In 2v2, up to four marks overlap: keep outlines at 0.75 alpha or less.
- Renderer only: no change in `sim.js`.

## Done when

- In the Fight Sim, a flail's Leg wrap, a mace swing, a greatsword swing and a longbow shot show four different outlines at 375x812.
- The Encyclopedia explains them in one short list.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
