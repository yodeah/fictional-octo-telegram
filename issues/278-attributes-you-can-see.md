---
title: Let every showcase attribute show in the fight
status: on-hold
depends_on: []
priority: 53.3
tokens: 12k
tags: [open-issue, on-hold]
source: docs/mechanics.md
---

**On hold until the user wants a balance pass.** Their words on 2027-01-01: "dont balance it its fine for now as it is".

224 seeded duels for each row, one fighter changed and the other at 50. At 50 he wins 50%, give or take 3:

| Attribute | Wins at 10 | Wins at 90 |
| --- | ---: | ---: |
| Combat intelligence | 51% | 52% |
| Attack | 32% | 51% |
| Agility | 47% | 73% (at 99) |
| Endurance | 34% | 55% |
| Weapon mastery | 38% | 59% |
| Vitality | 23% | 72% |
| Strength | 21% (at 1) | 76% (at 99) |
| Defence | 19% | 78% (at 99) |

- **Combat intelligence** changes which blows he picks, but not how well he does. It could also decide how often he blocks, wards and goes for an opening in time.
- **Attack** above the opponent's Agility only adds critical chance, and that critical is not shown: `hear` in `showcase-openings.js` keeps the word for openings and the back.
- **Strength and Defence** do not touch the reel of a very heavy blow, which is fixed (`reels` in `showcase-bout.js`). That is about four in ten of all reels.
- **Life lost through a sword's ward** (`costs` in `showcase-ward.js`) ignores both men's attributes.

**Done when:** each attribute from 10 to 90 moves the win rate clearly in one direction, and a player can see why.
