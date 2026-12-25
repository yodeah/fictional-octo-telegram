---
title: Hold weapons up in guard
status: done
depends_on: [152]
priority: 109
tokens: 5k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** a fighter standing still looks dangerous. Guard is the pose players see most.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

One-handed blades rest at `pitch` .42, which on screen points down across the thigh. In the wide stance the free hand sits next to the head and looks like an ear.
A raised blade can also turn its thin edge to the camera and shrink to a stick, as in the "tried" picture.

## What to do

1. Blades point at the opponent's face, hand at chest height in front of the body. Axe, mace and hammer rest higher, ready to fall. Long weapons aim at the chest instead of the floor.
2. The free hand comes out in front of the chest, open, and swings back for balance in a lunge. Two-handers keep both hands on the grip.
3. Where a blade in guard would show its edge, turn `j.side` so the flat faces the camera. Ease it back before contact.
4. Give each family a small idle habit within the frames that exist: the tip circles, the shoulders roll, the weight shifts.

## Done when

- In guard, the weapon is visible in at least 14 of 16 facings and no hand overlaps the head from the side or front.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `ada5aa2`, pushed and live on `/idle/`.

- Blades are held in front with the point up at the opponent, the flat turned to the viewer (the cut roll from 199,
  now also used on guard; thrusting weapons ease it back over the windup). Axe, mace and hammer ride with the head up,
  long weapons point at the chest, the maul's head is off the floor.
- The free hand is open, low in front of the chest, and swings back in a lunge. Two-handers keep both hands on the grip.
- Idle habits by family (`habits` in `sprites.js`): blades circle the point, long points rock forward, heavy heads are
  hefted, two-handers roll the shoulders. No new frames.

Measured at 46 px per unit, champion and shared body, with and without shield, worst idle frame per facing, a weapon
counting as visible at 200 changed pixels or more:

- Visible facings of 16: before, gladius 10–11, sica 10–13 and katar 12–13 fell short; after, every melee weapon has 14 or more.
- Hand over the head (under .33 world units apart on screen): before, at facings 8 and 9 for most one-handers; after,
  none from the front or side. A few hands still graze it at facing 9, 22.5 degrees past side toward the back.
- 199 is unchanged: blade above the shoulder at the end of the windup and below the chest at the end of the hit in all
  16 facings, and the same visible blade pixels at contact for every melee weapon.

**Try:** `npm run build && npm run preview` in `idle/`, open Fight Sim, use the **Sun & Tide** link and watch the
opening; hunt once and watch the shade stand and walk.

**Checked:** `npm test` (318, with the sim identity tests; `sim.js` untouched), `npm run typecheck`, `npm run build`,
rendered sheets of all 17 melee weapons from 16 facings with and without shield, idle, walk, block, hurt and blow
sequences, and the preview at 375x812 and 1280x800 (new gladiator, hunt, a 2v2 bout to its end, two 1v1 bouts).
The only console errors were a failed service worker registration in the browser pane and a 404 from opening a wrong
local address.

**Left unchecked:** a real phone, the Catacombs, and the idle loops at full frame rate (judged from frame sequences and
screenshots of running bouts).
