---
title: Reduce the cost of self-shadows in the 3D showcase
status: failed
depends_on: []
priority: 56.7
tokens: 6k
tags: [open-issue, failed]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Verify the model responses and repeat the baseline. Compare the current shadow pass with a 512-pixel target on small screens at fixed detail. Trace the longest gap. Check the same poses for flicker and lost detail, then try automatic quality.

Reduce gaps over 25 ms per second by at least 20% in the four-fighter scene. Record p95 and FPS for both matchups and check the same seed at normal speed and half speed.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.

## Result, 2026-12-29: no gain, not kept

Tried: a 512-pixel sun sheet on small screens (`Paint.open({ small })`, with the shader's sample offset read from
`textureSize`). Parent `71dd1c7`, headless Chrome on an Apple M1 through ANGLE Metal, 375 × 812, DPR 2, seed 11,
`step=0`, three alternating pairs. All 20 model responses matched the built files. Each cell lists the three runs.

| Fighters | CPU | Length | Build | FPS | p95 gap, ms | Gaps >25 ms a second | Worst gap, ms |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| four | 6× | 30 s | parent | 55.7, 49.7, 50.3 | 33.3, 33.4, 33.4 | 4.23, 9.93, 9.16 | 33.4, 66.7, 66.6 |
| four | 6× | 30 s | candidate | 18.8, 50.7, 45.6 | 33.4, 33.4, 33.4 | 2.8, 8.9, 13.49 | 18932.6, 66.7, 66.7 |
| two | 6× | 10 s | parent | 59.7, 56.7, 57.7 | 16.8, 16.8, 16.8 | 0.3, 2.7, 2 | 33.4, 50, 50 |
| two | 6× | 10 s | candidate | 58.3, 57.4, 58.5 | 16.8, 16.8, 16.8 | 1.2, 2.29, 1.3 | 66.7, 66.8, 50 |
| four | 4× | 30 s | parent | 60, 58.5, 56.7 | 16.7, 16.8, 33.2 | 0, 1.3, 3.03 | 16.8, 83.3, 66.7 |
| four | 4× | 30 s | candidate | 59.8, 59.9, 57.9 | 16.7, 16.8, 16.8 | 0.2, 0.13, 1.73 | 33.4, 33.4, 116.6 |
| four, no vsync | 1× | 20 s | parent | 467.4, 279, 314.6 | 3.9, 6.8, 6.3 | 0.4, 0.5, 0.35 | 220.9, 189.9, 109.2 |
| four, no vsync | 1× | 20 s | candidate | 351.7, 414.9, 343.1 | 6.4, 4.5, 5.3 | 0.69, 0.1, 0.15 | 243.8, 101.5, 99.6 |

- **The starting point did not reproduce.** At 4× slowdown both matchups hold about 60 FPS here, against 28.8 FPS
  for four fighters in the report. That sample had a model file that did not match its build.
- **No metric moves beyond the spread of its runs.** One candidate run at 6× stopped for 18.9 s; four repeats did
  not, so it is read as the machine and not the change. Other work was running on the machine throughout.
- **The sheet is not where the time goes.** Drawing one fighter's picture 400 times at a stretch, seven rounds:
  knight 0.615 → 0.593 ms, wizard 0.472 → 0.471 ms, demon 0.546 → 0.512 ms, blades 0.436 → 0.403 ms. The shadow
  pass still skins all 59,000 to 86,000 triangles of the man, whatever the sheet's size. The poses looked the same.
- **Longest gap, traced.** In a 20 s four-fighter bout it was 58 ms, 52 ms of it a major garbage collection on the
  main thread. The next two, 34 and 33 ms, were the page's own frame callback. The report's 1.13 s gap and a single
  417 ms gap seen here did not come back.

The automatic-quality and half-speed comparisons were not run, as nothing was kept to compare. A phone's graphics
chip could answer differently: it would take a timing on the device itself.
