---
title: Ease the phone camera when creatures arrive
status: done
depends_on: []
priority: 10.0
tokens: 5k
tags: [done]
source: tasks.md
---

Follow the [Catacombs review prompt](../tasks.md#168--ease-the-phone-camera-when-creatures-arrive) for catacomb rooms on a phone held upright.

**Done when:** No wave and no introduction makes the picture jump, and the champion never leaves it.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Done in `883a585`, deployed to Pages (run 51768240798). Claude Code's auto mode first blocked the worker's commit,
push and deploy; they were run after the user approved them.

**Try:** `npm run build && npm run preview` in `idle/`, then on a phone-sized window open Catacombs and descend.

`tools/pack-camera.html` over 204 rooms (147 with waves), before to after:

| | 351 × 552 | 976 × 544 |
| --- | --- | --- |
| Zoom cut at a wave, middle / worst | 44% / 74% to 1.1% / 2.6% | 0% / 2.3% to 0% / 1.1% |
| Largest zoom step in a frame | 74% to 2.7% | 4.6% to 2.7% |
| Changes of zoom direction a minute | 45.9 to 13.4 | 7.6 to 0.9 |
| Champion wholly out of the picture | 0% to 0% | 0.08% to 0% |
| Champion partly cut off | 0% to 0.07% | 0.12% to 0% |

The figures leave out the time after the last kill, and the largest step also the black start of the walk in.

**Left unchecked or short of the goal:**

- On a phone, Livia's blink (4.2 units in one frame) can leave her partly off the edge for about 0.1 s, and the picture
  then slides up to 18% of its width in one frame so her middle stays in.
- Creatures are out of the picture in 1.03% of their phone frames.
- Watched in the preview: the Flooded Stair at 375 px, the Furnace Galleries at 2× and the start of the Pale Descent at
  1280 px. The second and third boss introductions were not looked at by eye, and no real phone was used.
- The preview browser logs "An unknown error occurred when fetching the script" (the service worker); the review before
  this change saw it too.
