---
title: Fight with a sword and no shield in 3D
status: open
depends_on: []
priority: 51.5
tokens: 20k
tags: [open-issue, ready]
source: docs/game-3d-plan.md
---

[Stage 1, step 2](../docs/game-3d-plan.md#stage-1--the-first-hunts). A new gladiator has no shield, but the sword always comes with one (`shieldFor` in `showcase-lineup.js`).

- "No shield" as a choice for the custom gladiator with the sword. The shield's pieces are left out of the model.
- He only uses the blows of Varro's that need no shield: slash, stab, rising, chop and kick.
- He wards blows off with the blade (`showcase-ward.js`) or takes them. No clip holds up a shield that is not there, and the empty hand looks natural in idle, run, guard, blows and both deaths.

Axe and flail without a shield can follow in the same way if it costs little.

**Done when** he fights goblin, Brutus and Kalypso to the end in 3D without a blow or guard that belongs to a shield, and the named fighters play the same bouts as before.
