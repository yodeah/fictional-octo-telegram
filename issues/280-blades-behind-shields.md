---
title: Blades that start behind a shield spark behind it
status: open
depends_on: []
priority: 52.0
tokens: 15k
tags: [open-issue, ready]
source: fighting-ideas.md
---

In the 3D showcase a few caught blows begin the search for the touch (`touch` in `showcase-shield.js`) when the blade is already past the edge of the shield and behind its face.
The spot, the sparks and the recoil then start up to 1.3 behind the wood. It happens with the shields everybody always had: Astrid's `backhand` against her own shield
(3 of 27 blocks, seeds 1 to 3), Varro's `stab` and `rising` at the rim of a tall shield.

Find the first moment the blade crosses the face from the front, or pass the blow beside the rim as one that misses the wood. Blows dealt with a shield (`slam`, `rim`, `shove`, `bash`)
are also measured at the blade in the other hand: measure them at the shield.

**Done when** every spot of a caught blow lies within .3 of the shield that is drawn, for all shields and weapons, and the balance of the named fighters is as before.
