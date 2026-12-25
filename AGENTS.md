# Repository instructions

After each coherent change passes verification, create a Git commit for it.

- Run the checks appropriate to the change before committing.
- Review the diff and stage only the files relevant to the change. Leave unrelated edits alone.
- Use a concise commit message that describes the outcome.

## Update log and deployment

- Every commit gets its own entry in `CHANGELOG.md`, in that same commit. Commits that only update `issues/` need none.
  The entry goes above all older ones and has a timestamp (date and time with time zone, from `date`), a 2–3 sentence
  summary of what players can see or do, and how to check it:

  ```
  ### 2026-12-23 07:42 +0100 · Short title

  Two or three sentences.

  **Check:** what to open and what to look for.
  ```

  The game's start screen is built from these entries (`date '+%F %H:%M %z'` prints the timestamp), so write them
  for players. The dated bullet lists below them are older and stay as they are.
- Push and deploy after each step: once a commit is verified, push it, deploy to GitHub Pages and confirm the live
  `/idle/` page serves the new build, before starting the next step or reporting completion.
- The Pages workflow runs on `swords-and-sandals` and builds Ash & Obol from `claude/idle-rpg-6210f4`. After pushing the game branch, run `gh workflow run pages.yml --ref swords-and-sandals` and follow the run through deployment.

## One game

Ash & Obol is the only game here, in `idle/`. The arena engine (`idle/public/engine/`) and the Fight Sim (`idle/public/fight.html`) are parts of it. Don't treat them as a separate game in code, docs, UI text or `ideas.md`, and don't bring back the "Underworld Duel" name or a root-level `index.html`.

## Architecture

Read and follow the [architecture and testing guidelines](docs/architecture-guidelines.md)
before changing code. Define typed interfaces at module boundaries, check implementations and
callers against them, and add or update automated tests for changed behavior in the same commit.
Give every new or edited test a `GIVEN … WHEN … THEN …` title and cover 100% of changed
JavaScript and TypeScript lines, including functions and branches starting on those lines.
Keep the [TypeScript allowances](idle/tsconfig.debt.json) shrinking. Before changing the
save format follow the [schema migration protocol](docs/architecture-plan.md#save-schema-migrations).
Use the [incremental rewrite plan](docs/architecture-plan.md#incremental-rewrite) for migrations.
Read `docs/architecture.md` before changing the save, the rules, the engine or the deploy. Keep it true in the same change.

The [pre-commit hook](.githooks/pre-commit) checks staged files for the 1,000-line limit
(2,000 for tests), BDD titles, architecture, TypeScript and full-suite coverage. Install dependencies
in `idle/` with `npm ci` on a fresh checkout. Run `npm run prepare` there to activate the hook
in an existing checkout. Fix failures before committing.

## Playable build

Every commit that changes the game must be a meaningful improvement in a working state that I can start and test.

- The app is React + Vite + TypeScript. The engine and Fight Sim stay plain scripts with no build step of their own; Vite copies `idle/public/` as it is.
- Checks: `npm test` and `npm run typecheck` in `idle/`, then `npm run build` and play `npm run preview` (http://localhost:8164): create a shade, hunt, run a Fight Sim bout to the end and check the console for errors.
- Validate every player-facing UI change in the preview at both mobile and desktop viewport sizes. Check legibility, clipping or horizontal overflow, and that the changed controls work at both sizes.
- Don't commit half-finished or broken work.
- After committing, give me the commit hash, the command that starts the game (`npm run build && npm run preview` in `idle/`) and what to try.
- If you couldn't run the game, say so and don't call the commit tested.

## Ideas backlog

`ideas.md` lists improvement ideas with an impact (1–5), an estimated token cost and a score (impact per 10k tokens), sorted best first.

- When you notice a good idea while working, add it to `ideas.md` with its impact, estimated tokens and score, and keep the table sorted by score.
- When asked what to do next, take the highest-priority `ready` issue (see Issues).
- Remove an idea in the commit that implements it.
- Ideas about the arena fight itself go in `fighting-ideas.md` (same format); `docs/fighting-plan.md` orders them into tested tasks.

## Subagents

- Work in the primary agent by default.
- Use one read-only subagent only when I ask, or to review a risky change to combat logic (timing, hit detection, resources). Give it the diff and a specific question.
- Don't run parallel agents that edit code.
- The work queue is the exception to the first two: running it asks for its `issue-worker` agent, which edits
  code. One at a time.

## Arena art direction

Fighters, creatures and arenas stay painted by code; we improve that art instead of replacing it. Don't propose Blender or other 3D models, painted
sprite sheets or Spine for them. The user decided this on 2026-12-25. `docs/arena-look-plan.md` has the reasons, the principles and the order of work.

The arena leans gory. Use stylized blood at the point of impact, stains on the sand and occasional bloody weapon-specific finishes. Keep injuries readable at the normal arena camera distance. Reserve severing for rare or signature executions. Keep the violence brief and leave anatomical close-ups and prolonged suffering out of the presentation. A heavy weapon should visibly shift the opponent’s weight in the direction of the blow.

## Game mechanics

`docs/mechanics.md` lists what the game does, with its numbers. When a change adds, removes or alters a mechanic or its numbers, update that file in the same commit. Check it against the code, not the design plan.

## Premise and content

- Update the in-game Encyclopedia with relevant player-facing information in the same change whenever major mechanics, progression, quests, stages or enemies change. Keep the optional tutorial aligned with the screens and actions it describes.
- Ash & Obol follows a gladiator who died on the sand and is trapped in hell fighting for eternity. A fleeting glance at the living world is the closest they come to redemption. Keep this premise consistent across quests, onboarding and art.

## Issues

Queued work lives in `issues/`, one file per issue, named `NNN-short-name.md` with the next free number.
No GitHub issues, labels or pull requests are used. Each file starts with:

```
---
title: Short outcome
status: open
depends_on: []
priority: 5.0
tokens: 6k
tags: []
source: docs/some-plan.md
---
```

The body says what to do and when it is done. Link the plan or backlog it comes from instead of copying it.

- `status` is `open`, `in-progress`, `done`, `failed` or `on-hold` (needs something no agent here can do,
  such as a server, an image generator or an artist; say what in the body). You set it.
- `priority` is a number, higher first. Catacombs stages are 100. The fight comes next, by the user's decision of 2026-12-25:
  its poses and looks group in `docs/arena-look-plan.md` is 101–112, above everything else, the plan's other issues have a set place from 61 to 99, and every other idea in `fighting-ideas.md` is 50 plus its backlog
  score. Everything else is its backlog score: impact (1–5) per 10k estimated tokens.
- `tokens` is the estimated cost of the work, the same figure as in the backlog row.
- `depends_on` lists the numbers of the issues that must be `done` first. Fill it in when you create an issue.
- `tags` are written by `node issues/update.mjs`, never by hand. Unfinished issues are tagged `open-issue`
  plus `ready` (can be picked up), `blocked`, `in-progress`, `failed` or `on-hold`.
- Run the script after adding an issue or changing a status or dependency, and commit what it changes.
- If you start work that has an issue, set it to `in-progress` first, and `done` when it is pushed.
- When you add an idea to `ideas.md` or `fighting-ideas.md`, create its issue too, and end the row
  with its link in the Issue column: `[103](issues/103-name.md) ready`. The script keeps the state there
  (`ready`, `blocked by 103`, `on-hold`) up to date. When asked to queue
  something from `tasks.md` or a plan in `docs/`, create an issue with `source` pointing there.

`/work-queue` (Claude Code) or `$work-queue` (Codex) works through the ready issues one at a time. The steps
are in `.claude/commands/work-queue.md` and `.claude/agents/issue-worker.md`; the Codex files in `.agents/`
and `.codex/` only point there, so change the steps in `.claude/`.
