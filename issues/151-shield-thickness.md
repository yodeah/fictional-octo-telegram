---
title: Give shields thickness from the side
status: done
depends_on: []
priority: 10.0
tokens: 4k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#151--give-shields-thickness-from-the-side) for fighters seen from the side.

**Done when:** A round, buckler or kite shield is a solid object in all 16 facings.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `3182675`, pushed and deployed. The live `/idle/` page serves the new `sprites.js` and app bundle.

**What to try:** run `npm run build && npm run preview` in `idle/`, open **Fight Sim**, give one fighter a
**Round shield** and the other a **Kite shield**, and watch them face left and right.

**Checked in the preview:** old and new art side by side for buckler, round and kite shields in all 16
facings at rest, plus running, bashing, blocking, stunned, hurt, cracked and fallen sheets (not every pose
with every shield), on the shared body and on the champion body. A Fight Sim bout to the end and live hunts
with no console errors, and views at 375×812 and 1280×800. `npm test` and `npm run typecheck` pass.
Median bake time per frame, old and new: buckler 2.09 and 2.07 ms, round 1.98 and 2.07 ms, kite 2.10 and
2.09 ms.

**Changed in looks:** the kite shield used to show its front or back at the wrong turn for some facings.
A fighter facing right now shows its wooden back, and one facing left its red face.

**Left unchecked:** real phones and real frame rates, 2v2 and the Catacombs.
