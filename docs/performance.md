# Ash & Obol on slower devices

## What to try first

Start with Gloam. In a 14.4-second visit, 49 tasks held the main thread for at least 50 ms.
One practice bout runs to completion before the browser can handle the next tap. The screen
can ask for 96 bouts at once. Time each bout before changing the scheduler.

The impact and token columns are estimates for implementation, tests and verification.
Impact ranges from 1 (small) to 5 (high). Score is impact × 10 divided by thousands of tokens.
Each row has its own acceptance target. Record the measured change in the last column after
each experiment, including when it fails. A dash means pending.

| Experiment | Measured starting point | Target | Impact | Tokens | Score | Measured change |
| --- | --- | --- | --- | ---: | ---: | ---: |
| [267](../issues/267-gloam-odds-worker.md) Move Gloam trials to a worker | 49 long tasks, 50 ms p95 frame gap | ≤10 long tasks in 14 s, p95 ≤25 ms | 5 | 9k | 5.6 | Long tasks 8 → 0 alone, 23 → 0 with a Sworn |
| [268](../issues/268-offline-art.md) Re-encode the largest paintings | 15.69 MB of JPEGs in 17.70 MB of offline files | Save ≥2 MB with readable art and offline access | 4 | 6k | 6.7 | 3.98 MB saved; install 17.1 → 13.1 s at 10 Mbit/s |
| [269](../issues/269-3d-shadows.md) Reduce the cost of 3D self-shadows | 1,486 shadow draws in 350 frames, provisional | ≥20% fewer gaps over 25 ms per second | 4 | 6k | 6.7 | None: 512 sheet not kept |
| [270](../issues/270-raid-schedule.md) Reuse daily raid times | 1.5–2.5 ms median per 250 ms callback across screens | ≥25% less callback time with identical raids | 2 | 5k | 4.0 | Median tick 1.7 → 0.9 ms (−47%) |
| [271](../issues/271-world-ranks.md) Reuse bot standings | 240 bots, two Pit calculations per bot per render | ≥90% fewer Pit calculations on Hunt | 2 | 4k | 5.0 | Pit calculations −98.8%; Hunt render 148 → 95 ms per 20 s |

## Initial measurements

The production build was made from `236bcd4` on 2026-12-28. Headless Chrome on macOS,
375 × 812 CSS pixels, DPR 2, touch enabled, DevTools CPU slowdown 4×. The GPU was the
host's. These are single samples for finding leads. A phone run is needed for device claims.

The synthetic blade shade was named Probe, seed 11, level 33, CL 14, stats 15/14/14/1/1,
5,000 obols, 36 distinct items from the first 36 unique Sutler keys in location order.
The clock started at 2026-12-28 20:45 UTC with creation ten days earlier. Start a Restless
Shade hunt, wait for two ticks, then visit Hunt, Pack, Highscores and Gloam in that order.
The Gloam offered 12 targets. Each screen's sample starts on entry, except Hunt after warm-up.

| Screen | Seconds | Frames | p95 gap | Worst gap | Gaps >33.4 ms | Tasks ≥50 ms | 250 ms callback median / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hunt | 5.09 | 275 | 33.3 ms | 66.7 ms | 10 | 2 | 1.5 / 3.6 ms |
| Pack | 5.08 | 305 | 16.8 ms | 16.8 ms | 0 | 0 | 1.8 / 3.9 ms |
| Highscores | 5.06 | 303 | 16.8 ms | 16.8 ms | 0 | 0 | 2.5 / 5.5 ms |
| Gloam | 14.41 | 673 | 50 ms | 133.2 ms | 58 | 49 | 2.2 / 5.5 ms |

The Gloam's longest task lasted 138 ms. The callback timings include session work but exclude
later React rendering. The source of the long tasks still needs confirmation. The daily raid
schedule is rebuilt by `raidCandidates` on live ticks. `useWorld` already caches bot views
for ten seconds but rebuilds entries and computes each Pit record twice per render.

The clean build's generated `sw.js` lists 391 files besides the root URL. Summing file sizes
in `idle/dist` gives 17,700,143 bytes, including 337 JPEGs totaling 15,688,725 bytes (88.6%).
The main JS bundle is 746,110 bytes. These are uncompressed file sizes for offline installation.
The 3D models are outside that cache.

### 3D showcase

Use `showcase.html?view=3d&bout=knight-wizard&step=0` and replace the bout with
`knight,wizard-demon,sword` for four fighters. The first bout uses seed 11. Step 0 pins
full detail. Start when the loading gate closes. The WebGL counter recorded indexed draws
and their viewport widths. The 1,024-pixel shadow pass submits the same mesh as the body.

| Match | Seconds | Frames | FPS | p95 gap | Worst gap | Gaps >25 ms | Long tasks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Corvin vs Isidor | 10.05 | 567 | 56.4 | 33.3 ms | 50 ms | — | 2 |
| Corvin and Isidor vs Azramel and Varro | 12.13 | 350 | 28.8 | 50 ms | 1,133.2 ms | 210 | 5 |

The four-fighter sample submitted 211.2 million triangles across 2,972 indexed draws.
The two-fighter run counted five gaps over 33.4 ms. Its counter also queried WebGL state
per draw, so use the same instrumentation for future comparisons.

**Provisional.** The preview on port 8164 served a 1,893,104-byte wizard model while the
clean build had 1,822,904 bytes. The preview later returned 404. Repeat the browser baseline
on an isolated port with verified assets before using these values for a before/after comparison.
The approval service blocked further runs. The 1.13-second gap also needs a trace before
attributing it to rendering.

## One experiment at a time

1. Build the current parent and candidate separately with `npm run build` in `idle/`.
   Run `npm run preview -- --host 127.0.0.1 --port 8176` for each in turn. Check the JS
   filename and model response sizes against each build. Use a disposable browser profile,
   bypass the service worker for timing and test a fresh offline install separately.
2. Reset the shade and clock for every visit. Keep the viewport, CPU setting, seed, camera,
   quality step and sampling window fixed. Alternate parent and candidate for at least three
   pairs. For 3D, repeat with automatic quality and compare the same poses at phone and desktop
   sizes. For Gloam, record time until the last odds appear as well as responsiveness.
3. Use consecutive `requestAnimationFrame` timestamps for gaps and a `PerformanceObserver`
   for `longtask`. Sort gaps and take the value at index floor(0.95 × count) for p95.
   Record the median of each run's metric, the range, and the change from its paired parent.
   Report gaps over 25 ms per second for 3D. Check the console and the player's results.
4. Fill in the row below with the actual token count if available. Keep the raw runs in the
   issue. Accept or revert that experiment before taking the next baseline.

| Issue | Parent → candidate | Device and runs | Metric before → after | Change | Actual tokens | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| [267](../issues/267-gloam-odds-worker.md) | `eb12342` → the worker commit | Headless Chrome, 4× slowdown, 3 alternating pairs | Median long tasks 8 → 0 alone, 23 → 0 with a Sworn; p95 16.8 → 16.7 ms alone, 33.3 → 16.8 ms with a Sworn | All long tasks gone; same odds | Not measured | Kept |
| [268](../issues/268-offline-art.md) | `cd75030` → the WebP commit | Headless Chrome, paced 10 Mbit/s, 3 alternating pairs | Offline files 17.70 → 13.72 MB; install 17.07 → 13.14 s | −3.98 MB, −23% install time | Not measured | Kept |
| [269](../issues/269-3d-shadows.md) | `71dd1c7` → 512 sheet (dropped) | Apple M1, headless Chrome, 3 alternating pairs | Four fighters at 6×: 9.16 → 8.9 gaps over 25 ms a second (runs 4.2–9.9 and 2.8–13.5) | Within noise | Not measured | Dropped |
| [270](../issues/270-raid-schedule.md) | `71dd1c7` → the schedule commit | Headless Chrome, 4× slowdown, 3 alternating pairs | Median 250 ms callback on Hunt 1.7 → 0.9 ms; identical raids | −47% | Not measured | Kept |
| [271](../issues/271-world-ranks.md) | `6f3ccc2` → the rankings commit | Headless Chrome, 4× slowdown, 3 alternating pairs, 20 s on Hunt | Pit calculations 36,408–36,852 → 444; Hunt render 148 → 95 ms; identical ranks and tables | −98.8%, −36% render time | Not measured | Kept |
