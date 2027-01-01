---
title: A rusty version of Varro's sword in the 3D showcase
status: open
depends_on: []
priority: 53.0
tokens: 10k
tags: [open-issue, ready]
source: docs/game-3d-plan.md
---

[Stage 1, step 1](../docs/game-3d-plan.md#the-rusty-sword-is-a-recolor). Varro's sword in rust, as a choice for the custom gladiator beside the clean one.

- A list of weapon finishes, rust the first, painted onto the blade, guard and pommel as the pack loads. No Blender, no new file.
- Rust in patches over dull iron, heaviest near the guard, with a worn bright edge. Lower the metal share where it is thick. Copy the tones of `tools/gladiator/skeleton.py`.
- The same sword always rusts the same way. Shield, skin and the shared mesh stay untouched, also when two fighters carry different finishes.
- Save the choice in the creator's record. Fighters saved before keep the clean blade.

**Done when** the rusty sword can be told from the clean one at the normal camera on phone and desktop, in the editor, the portrait and a whole bout, and the same seed plays the same bout with either.
