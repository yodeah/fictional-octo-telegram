---
title: A tomb to spend obols on
status: open
depends_on: [106]
priority: 1.6
tokens: 25k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** obols keep a purpose for months, in a place the player builds and likes to look at.

**Blocked** until issue 106 (crafting income) is done, because every price here depends on what players earn.

## What happens now

The dearest fixed prices are 25,000 obols (the Ferryman's Lantern and one masterwork), and an attentive hunter held 3.6M on
day 30 (measured 2026-12-23).

## The idea

The living still tend a gladiator's grave. Obols sent up the river pay for it: a bare mound becomes a tomb. It fits the premise,
since being remembered is as close as the shade comes to the living world. Read "Premise and content" in `AGENTS.md` and the
glimpses in `rules/story.ts` before writing any text.

## What to do

1. **Rules** in a new `idle/src/rules/tomb.ts`: twelve pieces in a fixed order, bought one at a time, kept as
   `shade.tomb?: number`. For example: a wooden marker, a cut stone with the shade's name, a lamp, a low wall, a relief of the
   first weapon, an offering bowl, a cypress, a statue for each beaten boss, a roof, a mosaic, an eternal flame.
2. **Prices** climb by about 1.7 times. Set the first at half a day of income at level 15 and the last at about ten days at
   level 80, both read from the pacing tool after issue 106. Write the figures into `docs/mechanics.md`.
3. **Comforts**, on four of the twelve, never combat power: +4 Pack slots, 4 instead of 5 minutes on the shore, the Vault fee
   halved, 2 extra items in a Sutler's daily stock.
4. **Scene.** A new `Tomb` screen paints a dusk hillside on a canvas or as SVG, one layer for each piece, in code. The next piece
   shows as a faint outline with its price. Buying it fades it in with one line of text. No new painted art is needed; leave
   the layers easy to swap for paintings later.
5. **Ways in:** a row in the game menu from level 15, and a line on the Sutler screen when the next piece is affordable.

## Watch out for

- `PACK_SLOTS` is a constant used in several files. Turn it into a function of the shade everywhere, or leave that comfort out.
- Boss statues need the bosses' results from `story.ts` and `crossingChapter`. Without the win, that piece waits and says why.
- A Bloodmarked shade can still build. Obols in the Vault don't count until they are withdrawn; say so on the button.
- Don't animate the scene all the time on a phone.

## Done when

- Every piece can be bought in order, is seen in the scene and survives a reload and a save code.
- In the pacing tool an attentive blade who buys each piece as soon as it can finishes between day 50 and day 80.
- The scene reads well at 375x812 and 1280x800, empty, half built and complete.
- Tests cover order, price, too few obols, the boss pieces and each comfort. The Encyclopedia explains it.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Buy three pieces on each size, and look at the finished tomb with a test save. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
