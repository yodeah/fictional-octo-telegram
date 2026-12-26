---
title: The test suite finishes sooner, measured before and after
status: open
depends_on: []
priority: 0.7
tokens: 30k
tags: [open-issue, ready]
source: idle/package.json
---

Split the four slowest test files into smaller ones, so Node's parallel runner spreads them over the cores.
**Measure first, change second, measure again.** The task is not done without both sets of numbers.

## Baseline on 2026-12-26 (8 cores, Node 25.6.1, busy machine)

`npm test` 95 s, `npm run test:coverage` 116 s, `npm run typecheck` 1 s. Slowest files while all ran in parallel:
`catacombs-balance` 78 s, `render-traces` 65 s, `arena-balance` 58 s, `raid` 50 s, then `sprite-traces` and
`signatures` at 26 s. The 88 files added up to 535 s. These are rough: take your own baseline.

## 1. Measure before editing

- Record `uptime`, then the wall time of `npm test` and `npm run test:coverage` in `idle/`, two runs each.
- Time every test file in a parallel run (`ls tests/*.test.ts | xargs -n1 -P8`, one `node --test` per file), and
  each test inside the four files, to decide where to cut.
- Save the sorted list of test names with their pass status.

## 2. Split

- Only move tests. Do not weaken, remove or change any assertion, threshold, seed, sample size or fixture.
  Keep the titles; change one only if it must be unique.
- Put shared setup in a helper file not ending in `.test.ts`. Do not make several files recompute the same
  expensive setup.
- Keep a single long test whole, unless its independent cases can be divided with the same cases and the same
  pass criteria. Statistical checks keep their full sample.
- Update anything that names the old files.

## 3. Measure again

- Repeat step 1 under a similar load. Compare the test name list: same names, same count, all passing.
- Report before and after in a table (both commands, the longest file, the test count) in the final message and
  in the `CHANGELOG.md` entry's **Check:** line.
- If the full run is not clearly faster, say so, and do not commit a split that gains nothing.

Out of scope: changing the test runner, skipping coverage, or running fewer tests in the commit hook.
