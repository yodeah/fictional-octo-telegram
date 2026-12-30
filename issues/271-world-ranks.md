---
title: Reuse bot standings on Hunt and Highscores
status: done
depends_on: []
priority: 5.0
tokens: 4k
tags: [done]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Compute each bot Pit record once and reuse bot rows for the existing ten-second bucket. Keep the player entry live. Check changes of rank, ties, tab switches and the next bucket.

Cut Pit calculations by at least 90% during a steady Hunt visit. Compare the ranks and next rival with the original and report render time.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.

## Result, 2026-12-30

`ui/Board.tsx` now works out the bot rows once per ten-second bucket, with one Pit record per bot, and Hunt and
Highscores share them. Your own row is read on every call.

Apple M1, headless Chrome, 375 px, 4× slowdown, unminified builds, 20 s of a steady Hunt visit after 6 s of settling.
Counts and render times come from separate runs; pair 2 ran the candidate first.

| Pair | Build | Pit calculations | Hunt render, ms | of which rankings, ms |
| ---: | --- | ---: | ---: | ---: |
| 1 | parent | 36,408 | 147.9 | 70.4 |
| 1 | candidate | 444 | 100.1 | 17.1 |
| 2 | parent | 36,852 | 141.7 | 73.0 |
| 2 | candidate | 444 | 89.4 | 17.1 |
| 3 | parent | 36,852 | 152.3 | 76.3 |
| 3 | candidate | 444 | 94.8 | 19.6 |

Pit calculations fall by 98.8%. Median Hunt render time falls from 148 to 95 ms per 20 s (36% less), and the
rankings part of it from 73 to 17 ms. Garbage collection did not fall (139–166 ms per 20 s on both).

With the same save and clock, the Hunt rank line (at once, after a visit to Highscores and ten seconds later) and the
rows of all eight Highscores tabs were identical on both builds. `tests/world-ranks.test.ts` checks the rows against a
fresh count, ties, your live row, the next bucket and another save.
