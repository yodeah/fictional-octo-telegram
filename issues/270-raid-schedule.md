---
title: Reuse daily raid times between ticks
status: done
depends_on: []
priority: 4.0
tokens: 5k
tags: [done]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Profile raidCandidates before changing it. Cache the ordered daily schedule per roster and filter the exact requested interval. Bound the cache and check UTC rollover, split windows, clock rollback and offline catch-up.

Reduce median tick callback time by at least 25% on Hunt. Verify identical candidate order, raid results and rewards with and without the cache.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.

## Result, 2026-12-29

**Profile before.** In 20 s on Hunt under 4× slowdown, `raidCandidates` held 82 ms of the 143 ms spent in ticks. It
read all 240 bots for every 250 ms window. With the day's schedule kept, it holds 0.9 ms.

`raidCandidates` now works out each UTC day once per roster, in the same order, and each call picks its window from
it. Four days are kept, one more than a capped 48 h absence touches.

| Pair | Build | Ticks in 20 s | Median callback, ms | p95, ms | All callbacks, ms |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | parent | 81 | 1.6 | 2.5 | 127.9 |
| 1 | candidate | 80 | 0.7 | 2.5 | 69.8 |
| 2 | parent | 80 | 1.7 | 3.2 | 144.5 |
| 2 | candidate | 80 | 0.9 | 2.4 | 83.8 |
| 3 | parent | 81 | 1.8 | 3.4 | 167.2 |
| 3 | candidate | 65 | 0.9 | 7.7 | 101.9 |

Median of the runs' medians: 1.7 → 0.9 ms, 47% less. The machine was busy with other work (load 24 to 41), so the
p95 values are noisy; the pairs were alternated.

`tests/raid-schedule.test.ts` compares the kept schedule with the plain calculation for ticks, midnight, long
windows, a clock set back and split windows. A separate run played three worlds through 1,638 catch-ups on both
versions, with 33 raids, absences of up to five days and a clock set back a day: every raid record, report, purse and
Infamy was identical.
