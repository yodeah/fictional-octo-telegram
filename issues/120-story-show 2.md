---
title: Make Show find the active story chapter
status: done
depends_on: []
priority: 20.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#120--make-show-find-the-active-story-chapter) for Hunt and What next. Show takes the player to the active card on both screens.

## Result

Commit `1c235fe`, pushed and deployed (Pages run 51614406684; the live `/idle/` build contains the change).

Show now finds the current Crossing or story card by its step title, focuses the heading and scrolls the whole
card to just below the top bar (instantly with reduced motion). The whole card is aligned rather than the heading,
because on wide screens the heading sits at the foot of the painting and the objective would end up off screen.
Where the page ends below the card, as at 1280 × 800, it stops lower with the objective and button in view.

**What to try:** open **Hunt** and use **Show** beside the story step under **What next**.

**Checked** in the preview with made-up saves: Sound the landing, both deliveries, the Tollkeeper, the Slag Marshal
and the Gatekeeper with mouse or keyboard at 375 × 812 and 1280 × 800 (not every step with both inputs at both
sizes); no claim or hunt change from Show; Travel from another location; Show after a delivery moved the step on.
287 tests, typecheck and build pass; a new shade hunted and a Fight Sim bout ran to the end with no console errors.

**Left unchecked:** real touch on a phone (the preview sends mouse clicks), the reduced-motion setting itself
(tested by stubbing `matchMedia`), screen readers and the live page in a browser.
