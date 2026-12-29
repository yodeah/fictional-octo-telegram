---
title: Keep the Gloam responsive while it sizes up rivals
status: done
depends_on: []
priority: 5.6
tokens: 9k
tags: [done]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Move the seeded trials in useOdds to a worker. Time individual bouts first and confirm the source of the long tasks. Keep the same odds, trial counts and final order in both modes. Discard stale results after a change of kit, ally or screen. Test worker failure and offline use.

Reach at most ten long tasks in 14 seconds and a p95 gap of 25 ms or less. Record time to the last odds and compare all wins with the synchronous version.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.

## Result, 2026-12-29

Parent `eb12342` against the worker, headless Chrome on macOS, 375 × 812, DPR 2, touch, 4× CPU slowdown,
service worker bypassed, 14.4 s from entering the Gloam, parent and candidate alternated. The shade is the one in
the report with the blade path's starting sword, shield and leather, and the report's clock.

**Source of the long tasks.** The 96 trial bouts, timed one by one on the slowed page: 3,170 ms in all, median
32 ms, p95 57 ms, longest 88 ms, 11 of them 50 ms or more. In a CPU profile of a parent visit the sim files held
2.9 s of the 3.8 s of busy time and the app bundle 0.4 s.

| Pair | Build | Mode | Long tasks | Longest, ms | p95 gap, ms | Worst gap, ms | Gaps >25 ms | First odds, ms | Last odds, ms |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | parent | alone | 7 | 72 | 16.8 | 66.8 | 27 | 437 | 3526 |
| 1 | parent | with Sworn | 24 | 89 | 33.3 | 83.3 | 44 | 570 | 3008 |
| 1 | candidate | alone | 0 | 0 | 16.7 | 33.4 | 1 | 188 | 909 |
| 1 | candidate | with Sworn | 0 | 0 | 16.8 | 33.4 | 1 | 193 | 928 |
| 2 | parent | alone | 8 | 70 | 16.8 | 66.6 | 27 | 444 | 3537 |
| 2 | parent | with Sworn | 23 | 87 | 33.3 | 83.4 | 45 | 644 | 3003 |
| 2 | candidate | alone | 0 | 0 | 16.7 | 33.3 | 1 | 208 | 941 |
| 2 | candidate | with Sworn | 0 | 0 | 16.8 | 16.8 | 0 | 195 | 934 |
| 3 | parent | alone | 12 | 72 | 16.8 | 83.3 | 30 | 448 | 3598 |
| 3 | parent | with Sworn | 21 | 87 | 33.3 | 83.4 | 43 | 649 | 2965 |
| 3 | candidate | alone | 0 | 0 | 16.7 | 33.4 | 1 | 194 | 929 |
| 3 | candidate | with Sworn | 0 | 0 | 16.7 | 33.3 | 1 | 238 | 992 |

All six runs of each mode gave the same wins for all 12 rivals. `tests/trials.test.ts` compares the worker with the
page bout for bout, alone and with a Sworn. The odds also appear with the server gone, from the installed offline
copy, and with `Worker` removed the page fights the bouts itself as before.

**Time to the last odds does not improve on a slow device.** Chrome's CPU slowdown does not reach workers: a fixed
loop took 12.0 s on the slowed page and 4.2 s in a worker. The times above for the candidate are therefore the
desktop's own speed. The same bouts at the slowed speed add up to 3.2 s, against 3.5 s for the parent.

The report's single sample had 49 long tasks. On a quiet machine this parent had 7 to 12 alone and 21 to 24 with a
Sworn. The report was probably taken under load: a first pair run here at a load average near 50 gave 57.
