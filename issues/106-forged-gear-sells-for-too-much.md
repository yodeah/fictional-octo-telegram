---
title: Forged gear sells for too much
status: open
depends_on: []
priority: 8.3
tags: [open-issue, ready]
source: ideas.md
---
Forged gear sells for far too much. **(playtest 2026-12-23)** Four Lantern-gold scrap (24 s of mining, no level needed) become a plate that sells for 16,764 obols after 60 s on the anvil. A level 33 hunter earns about 1,300 an hour. Mining reaches rank 8 in 9 minutes, so in the pacing tool a hunter who also forges holds 706k obols on day 3 against 88k for hunting alone, and a level 10 miner who only smiths holds 377k. Obols stop mattering in the first week. Bring forge resale into line with hunting.

Impact 5, estimated 6k tokens. The backlog suggests `claude-opus-5-6`.

Done when:

- In `node tools/pacing.js --days 30`, no crafting profile holds more than about 1.5 times the obols of the attentive hunter (10.9M and 20.7M against 3.6M today).
- Forged gear stays worth wearing, and gear found on hunts keeps its price.
- A test holds the ratio, and `docs/mechanics.md` gives the new numbers; its claim that a day of mining pays like a day of hunting holds for forged gear too.
- Look at issue 59 (longer skill curves) at the same time: rank 8 in 9 minutes is half of the cause.
- Its row is removed from [ideas.md](../ideas.md).
