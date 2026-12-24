---
title: Keep the three travel names inside their columns
status: done
depends_on: []
priority: 15.0
tokens: 2k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#121--keep-the-three-travel-names-inside-their-columns) for Hunt and the descent map. Every place name fits inside its own selectable area.

## Result

Commit `b5cd0dc`, pushed to `claude/idle-rpg-6210f4` and deployed (Pages run 51617652501). The live `/idle/` page serves the
same script and stylesheet names as the local build.

The three places now share their rows, so names, gate notes and Travel buttons line up, and names wrap inside their own
column. Travel sits beside the name when the card is at least 37em wide (from a 579 px window at the default text size,
where it was 601 px before) and under the gate note otherwise. At 18em or less the places stack.

**Try:** `npm run build && npm run preview` in `idle/`, open **Hunt** at phone width, preview each place under the ferry
map, return and travel once.

**Checked:** 320, 375, 390, 600, 601 and 1280 px with locked and open destinations (no text outside its button or column,
no overlapping hit areas, no sideways scrolling), previews, return, travel at 375 and 1280 px, keyboard focus at 375 px,
and larger text set by an injected style. 287 tests, typecheck, build, a new shade's first hunt and one Fight Sim bout with
no console errors.

**Unchecked:** a real phone, Safari and Firefox, and the browser's own text-size settings. The preview pane was hidden, so
the Fight Sim bout ran on a scripted frame clock.
