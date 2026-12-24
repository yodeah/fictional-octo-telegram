---
title: Fade the pillar’s flame with the pillar
status: done
depends_on: []
priority: 10.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#164--fade-the-pillars-flame-with-the-pillar) for the Elysian Garden’s center pillar.

**Done when:** The flame fades together with its pillar.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `90b0d64`, deployed to GitHub Pages (run 51656668290); the live `/idle/` page serves it.

The flame now drops to a fifth of its strength while the center column hides someone (its layers stack, so it
reads about as faint as the column), and both ease over 0.2 s. All tall stone eases now; hearth fires ignore the fade.

**Try:** `npm run build && npm run preview` in `idle/`, then Fight Sim, Elysian garden, and watch a fighter pass
behind the middle column.

**Checked:** `npm test` (317), typecheck, build. In the preview at 1280x800 and 375x812: fighters placed behind the
column, real bouts with one behind it, bouts run to the end, the forge hearth with a fighter behind it, a new shade
hunting, no console errors.

**Left unchecked:** a physical phone, and the fade watched live at full frame rate (the preview tab was hidden, so
the ease was checked from the drawn opacity frame by frame).
