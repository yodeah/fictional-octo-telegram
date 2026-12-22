---
title: Catacombs C5 · Spectacle and boss
status: done
depends_on: [2]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C5 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

Step 9 needs a frame-rate reading from the user's iPhone. Do everything else, then list that reading as still to do.

## Result

Commit `64f32d8`, deployed; the live `/idle/` page serves this build.

What to try: `npm run build && npm run preview` in `idle/`, then Catacombs, any champion, Descend. Watch a room, try
1.5× / 2× / Skip, and play through to the Gate Hound (The Flooded Stair is the shortest).

Checked: `npm test` (193 pass, Fight Sim hash untouched), typecheck, build; a run of each dungeon at level 30 (I on a
375 px view, II at 1280 px, III at 375 px), reduced motion, a shade's hunt and a Fight Sim bout at both widths, with no
console errors or sideways scrolling. Each boon effect, the howl, Unchained and a spawn were looked at in staged bouts.

Left unchecked:

- **Frame rate on the iPhone (step 9).** Still to do: open
  `https://yodeah.github.io/fictional-octo-telegram/idle/fight.html?preset=pack&seed=7&fps`, read the fps during the
  first bout (cold) and during a rematch (warm) with six creatures out. The target is 50 or more; if it misses, cut
  particles before creatures. Headless desktop Chrome held 60 fps, which says nothing about the phone.
- The first room of a run is not pre-baked, only rooms behind a later door screen.
- The boss's longer death and slow motion show fully only when it is the last to fall.
