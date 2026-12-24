---
title: Keep the first sword lesson on track
status: done
depends_on: []
priority: 10.0
tokens: 3k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#125--keep-the-first-sword-lesson-on-track) for Guided tour and Pack. The player can follow the guide from the first hunt through equipping the sword.

## Result

Commit `788711c`, pushed and deployed (Pages run 51622465911; the live `/idle/` page served the same bundle as the local build).

While the first kill is pending, the lesson names the Bronze sword and shows the fight's progress. A stopped hunt
gets **Back to Hunt**, a risky first hunt is sent to the Restless Shade, and a washed-up shade sees how long to
wait. Mining and smithing show only once the first kill has happened. A sword left in the secondary slot now
asks for **Swap**.

**Try:** `npm run build && npm run preview` in `idle/`, make a new shade, skip to lesson 3 before hunting and
follow it until the sword is equipped.

**Checked in the preview at 375×812 and 1280×800:** stopped hunt, the link back, live progress and equip at both
sizes; auto-equip at desktop; sword sold, then recovery as far as Mine Verdigris vein at desktop (first step at
phone size); stop before the first kill at desktop; secondary slot, risky first hunt and washed-up shade at phone
size (the shore time was set by editing the test save). A Fight Sim bout ran to the end with no console errors.

**Not checked:** a real phone or Safari, screen reader output, reduced motion, the lesson's ⓘ text open over the
progress bar, and the recovery steps after the vein (their code is unchanged). The live page was not played. The
Browser pane was hidden, so smooth scrolls ran slowly and the Fight Sim bout needed its frames driven by a test
script.
