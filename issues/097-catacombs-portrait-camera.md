---
title: Closer Catacombs camera on portrait phones
status: open
depends_on: [168]
priority: 3.8
tokens: 8k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** on a portrait phone, the champion and the creatures near them stay large enough to read.

## What happens now

`aimCamera(duel, dt, close, room)` in `render.js` frames every living fighter. With creatures on both sides of a 20-unit room, `fit` becomes about `width / unit / 22`, and in portrait the last lines also force `camera.zoom` down so nobody leaves the frame. A 390 px wide screen
then shows the whole room and a champion about 40 px tall.

Issue [168](168-ease-pack-camera.md) goes first. It removes the hard zoom clamp in packs and adds a weight for each creature and eased zoom. Build
on those: this issue decides who gets a weight, and step 5 below is then mostly done.

## What to do

1. In a pack fight in portrait, weight who is framed: the champion always; creatures within 5 units; the current target; a boss always. Others may leave the frame.
2. Keep zoom at or above a floor so the champion is at least about 64 CSS px tall. Work the number out from `unit`, not from a constant for one phone.
3. Danger must not be hidden: any warning (`duel.warnings`) that covers the champion or lies within 3 units is framed too.
4. For each living creature off screen, draw a small arrow at the edge of the canvas in its direction (at most 4, elite in red). Draw it with the labels, in screen space.
5. Ease changes: use a slower rate for zooming in (1.5) than out (4), and 0.4 s of delay before zooming in again, or it pumps as creatures move in and out of range.

## Watch out for

- Landscape and 1v1 stay as they are.
- `places()` and `screen()` use the same camera for the door buttons. At rest the `room` branch is used; don't touch it.
- Wisps shoot from a distance: a shot from an unseen creature needs its arrow.

## Done when

- In three practice rooms with a pack at 375x812, the champion is never under 64 px tall, no hit comes from an unmarked direction, and screenshots before and after are in the commit's Check line.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Test all three dungeons, including each boss. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
