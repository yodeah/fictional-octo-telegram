---
title: Show the whole face on the new-gladiator screen
status: open
depends_on: []
priority: 6.7
tokens: 3k
tags: [open-issue, ready]
source: ideas.md
---

The new-gladiator preview draws the shade bare-handed in its guard, so the raised fist covers the mouth and part of
the face on the screen where the player picks them. Turn or pose the preview (`idle/src/ui/ChampionPreview.tsx`) so
the face is clear there. Fights keep their guard.

Found while doing [issue 150](150-player-face.md). The row is in [ideas.md](../ideas.md).

**Done when:** The whole face is visible on the new-gladiator screen at 375 and 1280 px, for all three hair styles.

Remove this idea's row from [ideas.md](../ideas.md) in the same commit.
