---
title: Bottom bar on phones, side menu on desktop
status: open
depends_on: [103]
priority: 5.7
tokens: 7k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** the screens a player uses most are one thumb-tap away on a phone and always in sight on a desktop.

**Blocked** until issue 103 (Back button) is done: both change `selectTab` and the drawer.

## What happens now

Every change of screen is two taps: the menu button in the top left corner, then a row in the drawer (`NavDrawer.tsx`). The
badges of eleven screens show as one number on that button. On a 1280 px screen the content is a 1,000 px column with empty
margins beside it.

## What to do

1. **Phone, under 700 px.** A bar fixed to the bottom: Hunt, Shade, Pack, Workshop, More. Icon and label, at least 48 px high,
   above `env(safe-area-inset-bottom)`, with `aria-current` on the open screen. More opens the drawer. Badges sit on the
   buttons, and More counts the marks of the screens that are not in the bar.
2. **Desktop, from 1,280 px.** The drawer's contents become a 220 px column that is always open at the left, sticky under the
   app bar, with the menu button hidden. The content keeps its 1,000 px. In between, today's drawer stays.
3. Build all three from the same `tabs` and `marks` in `Grind.tsx`. Don't make a second list of screens.
4. Move the toast and the tutorial bar above the bottom bar (`.toast`, `.touring`, `.tutor-bar`) and give `.grind` enough
   padding at the bottom.
5. Hide the bar in a watched bout, in the full-screen hunt and during a Catacombs run (`.grind:has(.delve-run)`), where the
   arena needs the height.

## Watch out for

- The tutorial flashes `tab-<id>` on the drawer's button, or on the menu button while the drawer is shut. With the bar it must
  flash the bar's button, or More for a screen inside the drawer.
- Keep the drawer's focus handling, Escape, and Back closing it (issue 103).
- The phone keyboard must not push the bar over the name, stake and search boxes.

## Done when

- At 375x812, Hunt to Pack is one tap, and no screen has content hidden behind the bar when scrolled to the end.
- At 1280x800 the menu is always visible and the page doesn't scroll sideways.
- At 800 px wide the game works as today.
- Badges show the same news as before, and the tour runs through all its lessons on a phone.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Go through every screen at 375, 800 and 1280 px. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
