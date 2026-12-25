# Working on the arena fight in parallel

How several subagents can work through the 56 open fight issues at once without breaking each other's work. Written December 25, 2026
against `c16afbf`. The prompt that runs it, with the full map, is [arena-parallel-prompt.md](arena-parallel-prompt.md). What to build and why
stays in [arena-look-plan.md](arena-look-plan.md) and the issue files.

## The problem

Almost every fight issue edits `sprites.js` or `render.js`, two files of nearly 5,000 lines each. Splitting work by file would leave one worker.
Splitting by **function** works: poses, bodies, heads, weapons, scenery and effects are separate blocks, and Git merges separate blocks cleanly.

## The solution

- **Ten areas.** Each is a named group of functions. An issue lists the areas it edits, and two issues run together only if they share none.
- **Up to four workers**, each in its own worktree and on its own branch, one issue per worker.
- **One integrator**, the main session. It alone merges, writes the changelog and backlog, pushes and deploys, one issue at a time.
- **Five rounds with a stop after each**, as the look plan asks: you look at the game, then say go.

| Round | Issues | You should notice |
| --- | --- | --- |
| 1 · Poses, looks, stage | 206, 182, 201, 203, 178, 153, 181, 202, 204, 190, 154, 188, 189, 184, 159, 161, 076 | Readable blows, dressed enemies, a crowd and a lit ring |
| 2 · Solid bodies | 179, 083, 191, 160, 162, then 009 alone | Round fighters, distinct enemies, three floors, smooth on a phone |
| 3 · Weight | 185, 080, 183, 017, 163, 192, 023, 177, 176, 175, 173, 174 | Blows and deaths with weight, better creatures |
| 4 · Character | 186, 078, 193, 194, 195, 079, 082, 155 | Finishers and three different places |
| 5 · Life | 187, 196, 197, 085, 172, 075, 165, 171, 081, 180, 084, 131, 086 | An arena that reacts, clearer effects |

## What it gains

A small scheduler ran the map with the real dependencies, counting every issue as equally long:

| Workers | Steps | Against one at a time (56) |
| --- | --- | --- |
| 3 | 26 | 2.2 times as fast |
| **4** | **23** | **2.4 times as fast** |
| 5 or 6 | 23 | No further gain: the areas are the limit |

Weighted by the estimated tokens, four workers give 2.3 times. Merging, repairs and your reviews come on top, so expect about twice as fast.
It does not save tokens: each worker reads the rules and the code afresh.

## Changes to the queue order

`priority` still decides inside a round. These issues move:

- **023 before 155**, so the seven old weapons are redrawn before metals are added to all of them.
- **009 before 080 and 017**, which add many frames to the sprite cache. It runs alone, because other workers would spoil its measurements.
- **173, 175, 176, 177 after 179**, because creatures are painted with the brushes 179 changes.
- **161, 076 and 162 early.** They change only the rules, so they fill a free place without delaying the look of the fight.

## Risks

| Risk | Answer |
| --- | --- |
| Two good changes look bad together | The integrator looks at the merged game before each push, and you look after each round |
| This Mac has 8 GB of memory and a test run uses more than three cores | Tests and builds take turns through a lock; four workers at most |
| Only about 1 GB of disk was free | `node_modules` is cloned, which takes almost no space. The run stops below 500 MB free. Free some space first |
| Another session works in the main checkout | Only one queue may run. Finish or stop the other one first |
| A pose fix makes something else ugly, as with 205 | Fixed views to compare before and after, in the prompt |

`AGENTS.md` still says not to run parallel agents that edit code. The prompt lifts that rule for this run only.
