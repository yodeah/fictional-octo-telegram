---
title: Explain which meal feeds the current hunt
status: done
depends_on: []
priority: 13.3
tokens: 3k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#122--explain-which-meal-feeds-the-current-hunt) for Workshop, Cooking and Hunt. The active meal, next meal and remaining stock agree with the hunt.

## Result

Commit `8673e9e`, deployed by Pages run 51618984145; the live `/idle/` page serves the same build.

**Try:** `npm run build && npm run preview` in `idle/`. Start a hunt, choose a food under **Next meal** (Hunt or
Workshop, Cooking), then Stop and Hunt again: one piece is eaten and shows as **Current meal**. Pick another food
and switch targets: the current meal stays.

**Checked:** 289 tests, typecheck and build. In the preview, at 375 × 812: an older-style save with a running unfed
hunt, the last piece, changing food and switching target while fed, eat nothing, choosing food during an unfed hunt
then switching, the tour step and the Encyclopedia search. At 1280 × 800: Cooking, keyboard focus on the select,
the empty stack on Hunt, a new shade with no meal UI, and a 1v1 Fight Sim bout to the end. No console errors.

**Left unchecked:** a real touch device; a save actually written by an older release (the test one was built by
removing fields); travel and falling ending a meal in the preview (their code did not change); the tour and the
Encyclopedia at desktop size; offline loading.
