---
title: Catacombs door details fit a phone screen
status: done
depends_on: []
priority: 6.7
tokens: 3k
tags: [done]
source: ideas.md
---
**Goal:** on a phone, everything about the chosen Catacombs door is on screen, and the door doesn't move under the finger.

## What happens now

Measured in practice mode at 375x812 (room 1): the arena ends at y 628 and `.door-strip` starts at 636. It is 76 px tall when
empty, 180 px for a fight door and 236 px for an elite door, so it ends at 816 or 872 on an 812 px screen. "Tap the door again
to go in" is the last line, so it is what gets cut. In Lanternfall the tab bar and the "Banked" line take more room.

The strip is built in `idle/src/ui/catacombs/Doors.tsx` (`strip`) and styled at `.door-strip` and `.creature-portrait` (72 px) in
`idle/src/ui/style.css`. The arena height is `.resting .catacomb-arena canvas { height: min(52dvh, 150vw) }` in portrait.

## What to do

1. In portrait under 760 px, lay the strip out in two columns: creature portraits (44 px) on the left, text on the right.
   Shorten the last line to "Tap again to enter".
2. Give the strip a fixed height that fits the tallest door (about 130 px), so choosing a door never changes the layout.
3. Set the resting arena height from what is left: `calc(100dvh - header - strip - tab bar)`, not below 40dvh.
4. Keep the full text for screen readers: it is already on each door button's `aria-label`.

## Watch out for

- The door buttons are placed from the drawn frame, so a changed canvas height moves them correctly only if nothing else shifts after it.
- Check both practice (`#catacombs`) and a run inside Lanternfall, which has the extra header, banked line and tab bar.

## Done when

- At 375x812 and 375x667 the whole strip is visible for fight, elite, font, hoard, boss and stair, in both places, with no scrolling.
- The doors' positions are the same before and after a tap.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors.  Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `8ce642f`, pushed and deployed; the live `/idle/` page serves the same build files as the local build.

In portrait up to 760 px the strip is 130 px tall with 44 px portraits beside the text, and a room at rest fills
exactly one screen, the arena taking what is left. To fit 375x667 inside Lanternfall the head is packed tighter:
the room number and path share a line, and held boons are one row that swipes sideways.

**Try:** `npm run build && npm run preview` in `idle/`, open `#catacombs` at phone size, press Descend and tap
each door and the stair. The same from the Catacombs tab in Lanternfall.

Measured at 375x812 and 375x667 in practice and in Lanternfall: fight, elite, font, hoard, boss and stair all fit
with no page scroll, and a tap does not move the doors.

Unchecked: a real iPhone (only an emulated viewport was used), and screens narrower than 375 px. The desktop and
landscape layouts are unchanged.
