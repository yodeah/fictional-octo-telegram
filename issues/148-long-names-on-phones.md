---
title: Fit long names in Highscores and the hunt bars
status: in-progress
depends_on: []
priority: 10.0
tokens: 2k
tags: [open-issue, in-progress]
source: tasks.md
---
**Goal:** a 24-letter name, the longest the game allows, never pushes numbers off a phone screen.

## What happens now

Tested with "Maximus Aurelius Corvinus" at level 52. The page clips sideways overflow, so what runs off can't be scrolled to.

- **Highscores, 375 px, in Chromium and Firefox:** the card ends at x=363, but the table reaches 393 on Overall, 399 on
  Attack, 401 on Infamy and 405 on Pit. The Total XP column is cut off. The same happens at 320 px in WebKit.
- **Hunt, 320 px, in WebKit:** the enemy's life bar and its numbers run past the right edge.

Shorter names fit, which is why earlier checks missed it.

## What to do

1. In `.duel` (`idle/src/ui/style.css`) the two bars are `1fr` columns whose names don't wrap, so the name sets the width. Use
   `minmax(0, 1fr)` and `min-width: 0` on `.hp`. The ellipsis already in `.hp small` then works.
2. In `.board`, let the name column shrink and wrap between words, and break a single long word. Keep rank, level and Total XP
   on one line each. Numbers must never be shortened with an ellipsis.
3. If a nine-digit XP still doesn't fit at 320 px, use a smaller gap or font on the numbers before hiding anything.

## Watch out for

- Test one word of 24 wide letters (`WWWW…`) as well as a name with spaces.
- Rows carry rank emblems for 1v1 and 2v2 under the name. They must wrap too.
- The full name stays available to screen readers.
- Look at the same name in the away report, the matchup screen, the Gloam ladder and the drawer.

## Done when

- At 320, 375, 390 and 1280 px, on every Highscores tab, the table ends inside its card.
- At the same widths both life bars on Hunt are the same width and show their numbers.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Create a shade with a 24-letter name and open Hunt and every Highscores tab. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).
