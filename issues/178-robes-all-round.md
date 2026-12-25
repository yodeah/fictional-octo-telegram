---
title: Make robes go all the way round
status: done
depends_on: []
priority: 105
tokens: 6k
tags: [done]
source: tasks.md
---

**Pose review, 2026-12-25:** hunt enemies have a different fault from the champions. In `figure` their robe is a flat hexagon, so from the side the Ember Cultist, Pale Banshee, Frost Revenant and Storm Wraith stand in a box and no legs or cloth move when they walk. Fix both.

Follow the [Catacombs review prompt](../tasks.md#178--make-robes-go-all-the-way-round) for every mage: the shade, Livia, rivals and enemies in robes.

**Done when:** A robe is a robe from the front, side and back, standing and running.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `9773915`.

**Try:** open Catacombs, pick Livia and descend; or give a Fight Sim fighter Ember vestments or a Rime-woven robe.

One `gown()` in `sprites.js` draws every robe on both bodies, in each robe's own colors.

**Not checked:** a real phone, frame times, the Cinder Pit, a live Ember Cultist hunt, and every armor, facing and animation by eye.
A blink still has no pose of its own, so nothing swings after it. From behind, the cape hides most of the robe, as before.
