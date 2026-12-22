---
title: Catacombs C6d · Bosses for dungeons II and III
status: done
depends_on: [87, 89]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C6d from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `54bcb5d`, deployed to GitHub Pages (live `/idle/` matches the local build).

To try: `npm run build && npm run preview` in `idle/`, open Catacombs, pick the Furnace Galleries or the Pale
Descent and play to the last room. Watch at 1x rather than skipping. Both bosses and their spell poses are also
in `sprite-preview.html`.

Left unchecked or outside the targets:

- Not tried on a phone or with a screen reader. Checked in the desktop preview at desktop and 375 px widths.
- Clear rates outside the targets: II for a blade at level 10 (77%), a bow at level 30 (73%) and a staff at
  level 10 (38%); III for a blade at level 10 (60%). The median Keeper or Warden fight is under the 40 s wanted
  for some bow and staff champions (34-47 s). Left for C8.
- The design's "Gate Hound fire leaves burning floor after Unchained" is not part of C6d and is still not built.
