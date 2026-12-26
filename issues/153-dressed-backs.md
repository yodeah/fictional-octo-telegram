---
title: Dress the back of the fighters
status: done
depends_on: []
priority: 104
tokens: 5k
tags: [done]
source: tasks.md
---

**Pose review, 2026-12-25:** armor is part of this. From behind, plate shows its chest ridge, sunscale its front gem and the vestment its front stripes. Give each armor a back: straps, buckles or a plain plate. The back of the head is a bare ball: add a hairline, neck and ears.

Follow the [arena review prompt](../tasks.md#153--dress-the-back-of-the-fighters) for melee fighters from behind.

**Done when:** No fighter shows bare skin below the belt from behind, and the back has straps and muscle.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `92d642f`.

**Try:** `fight.html?seed=3`, or wear leather, plate or vestments and watch your own back in a hunt.

`seatCloth()` in `sprites-body.js` hangs the cloth on both bodies; armors with their own back drawing have a `back()` in `sprites-armor.js`.

**Not checked:** a real phone and frame times.
