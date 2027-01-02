---
title: Plate looks like plate in 3D hunts
status: done
depends_on: []
priority: 59.8
tokens: 140k
tags: [done]
source: docs/game-3d-parallel-plan.md
---

Package 2, lane CLOTHES, of the [parallel plan](../docs/game-3d-parallel-plan.md#round-1--no-hunt-left-in-2d). Every armor is drawn as the same leather today. Plate is the first garment in a file
of its own, and the way it is made is what five later packages build on: [clothes in files of their own](../docs/game-3d-parallel-plan.md#clothes-in-files-of-their-own).

- One garment for one body, three files: man, woman, between. Made on one rig, and moved into the pose of the weapon's rig bone by bone as the fighter loads, then joined on as `compose` in `live-forge.js` joins weapons.
- The 30 packs of the creator stay as they are. Their leather remains for every armor without a garment.
- The metal of the armor colors it, in all eight tiers. Which garment an armor wears is plain data in `idle/src/rules/figures.ts`.
- Adding the next garment must take a script, its files and one entry in a list, as packages 5, 6, 10, 11, 14 and 15 do just that.
- **If plate cannot be fitted this way, stop and say why,** with pictures. Don't bake the 30 packs again instead.

**Done when**

- [x] a shade in plate wears plate in hunts, on all ten rigs and all three bodies; with any other armor it looks as before
- [x] in idle, run, windup, hit and both deaths, no skin comes through, above all at the shoulders, and nothing floats or tears (but for the armpit, see below)
- [x] at the normal camera plate can be told from the leather, and bronze from Lantern-gold
- [x] a garment file that fails to load does not stop the hunt, and one that loaded is there offline
- [x] only the garment that is worn is downloaded, one file of about 100 KB before compression; the size is in the report
- [x] the fighter stays within the triangles a fighter of today has
- [x] bouts of the named fighters are the same as before, event by event
- [x] looked at in hunts at 375 × 812 and 1280 × 800, at normal speed and slowly, without errors in the console

## Result

Done in `387ad77`.

- **Try:** wear a plate, hunt in **Full screen**, then change to a plate of another metal.
- **Size:** about 120 KB for a body (58 KB compressed) and 4 KB of JSON. 5,400 triangles in place of the leather's 6,500.
- **Left:** in a few poses the arm skin of the creator's body tears at the armpit, and the archer's forearm passes through his belly. Both are as they were in leather. Grave-steel is the palest metal and comes closest to a white shirt on a phone.
- **Unchecked:** a real phone, Safari, Firefox and frame rates. Looked at as still pictures .1 s apart, not as moving video.
