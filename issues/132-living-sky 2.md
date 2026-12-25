---
title: Paint the crack in the vault of hell
status: on-hold
depends_on: []
priority: 10.0
tokens: 4k
tags: [open-issue, on-hold]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#132--paint-the-crack-in-the-vault-of-hell) for A Glimpse of the Living Sky. The narrow opening and the brief glimpse have distinct illustrations.

## Result

On hold: needs an image generator. The Chronicle paintings are painterly scenes with figures and architecture,
and the agent that picked this up had no tool that paints them. `idle/tools/item-art.mjs` only draws flat SVG
item icons, so no stand-in was made. Nothing in the game changed and no files are left uncommitted.

To finish it, run it in a session that can generate images (the [ideas.md](../ideas.md) row suggests Codex), or add
the two paintings by hand. Set `status: open` first so the work queue picks it up.

1. Add `sky-active.jpg` and `sky.jpg` to `idle/src/ui/art/chronicle/`, following the prompt above.
2. In `idle/src/rules/errands.ts`, drop `art: 'last-ember'` from the `sky` quest.
3. In `idle/src/ui/GuideArt.ts`, add `sky: 'sky-active'` to `activeQuestArt`, and add the same pair to `active`
   in `idle/tests/art.test.ts`.
4. Run the checks in the prompt at 375x812 and 1280x800.
