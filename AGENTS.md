# Repository instructions

Ash & Obol, in `idle/`, is the only game here. The arena engine (`idle/public/engine/`) and the Fight Sim (`idle/public/fight.html`) are parts of it, not a separate game: no "Underworld Duel" name, no root-level `index.html`.

## Update log and deployment

- Commit each coherent change once its checks pass. Stage only its own files and leave unrelated edits alone.
- Every commit gets an entry at the top of `CHANGELOG.md`, in that same commit. Commits that only update `issues/` need none.
  The game's start screen shows these entries, so write them for players: 2–3 sentences on what they can see or do.
  `date '+%F %H:%M %z'` prints the timestamp.

  ```
  ### 2026-12-23 07:42 +0100 · Short title

  Two or three sentences.

  **Check:** what to open and what to look for.
  ```

- Then push `main`, follow the Pages run (`gh run list --workflow pages.yml`) and confirm the live `/idle/` page serves
  the new build, before the next step or reporting completion.

## Architecture

- Before changing code, read the [architecture and testing guidelines](docs/architecture-guidelines.md). They cover typed interfaces,
  `GIVEN … WHEN … THEN …` test titles and 100% coverage of changed lines. Tests go in the same commit as the behavior.
- Read [docs/architecture.md](docs/architecture.md) before changing the save, the rules, the engine or the deploy, and keep it true in the same change.
- Before changing the save format, follow the [schema migration protocol](docs/architecture-plan.md#save-schema-migrations).
  Use the [incremental rewrite plan](docs/architecture-plan.md#incremental-rewrite) for migrations.
- The [pre-commit hook](.githooks/pre-commit) checks all this and a limit of 1,000 lines a file (2,000 for tests).
  On a fresh checkout run `npm ci` in `idle/`; `npm run prepare` activates the hook in an existing one.

## Playable build

Every commit that changes the game must be a meaningful improvement in a working state that I can start and test.

- The app is React + Vite + TypeScript. The engine and Fight Sim are plain scripts with no build step.
- In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then play `npm run preview` (http://localhost:8164): create a shade,
  hunt, run a Fight Sim bout to the end and check the console for errors.
- Check every player-facing UI change in the preview at mobile and desktop sizes: legibility, clipping, horizontal overflow and working controls.
- After committing, give me the commit hash, the command that starts the game and what to try.
  If you couldn't run the game, say so and don't call the commit tested.

## Fight animation

Fight animation has to be really good. Players watch the fight, so every blow must show what is coming, where it hits and what it costs.

1. **Weight.** Legs and hips load first, then the shoulders, then the weapon. Heavy weapons hang longer in the windup, carry past the target and take effort to
   lift back. A heavy blow visibly shifts the opponent's weight in its direction.
2. **Slow, fast, slow.** Hold the windup, strike almost instantly, hold the follow-through. Show weight in the windup and recovery, never by slowing the strike.
3. **Pose first.** Windup, contact and recovery each read in one paused frame, as a flat silhouette. Fix the key poses before adding frames or effects.
4. **Real contact.** The weapon meets the body it hits, and the trail, the mark and the blood start at that spot.
5. **The victim sells the hit.** The reaction shows the direction, the force and the kind of blow: a thrust folds, a crush rocks, a cut turns.
6. **Impact grows with the blow.** Pause, shake and blood are small for light hits and big for heavy ones. The killing blow is the biggest.
7. **Feet grip the ground.** Planted feet don't slide. Cloth, crests and straps arrive after the body and settle.
8. **Clear at play distance.** Judge at normal speed and the normal camera, on phone and desktop, then at 0.5×. Effects never hide the fighters or the weapon.

Animation is only drawn: timing, reach, damage and bout results stay the same unless the issue says otherwise.
Compare the same seed and moment before and after.

## Arena art direction

- **Fighting is real-time 3D only.** I decided this on 2026-12-28: the whole 2D fighting arena is being phased out. New fight work goes into the 3D fighters
  of `idle/public/showcase.html`. Build, tune and judge them there (`view=3d`); "screenshot" or "preview" of a fight means the 3D one.
- That covers the fighters, creatures and arenas painted by code (`sprites*.js`, `monsters.js`, `render*.js`), the Fight Sim, and the showcase's 2.5D pictures baked from
  Blender. They get no new art, features, bakes, checks or comparisons, and don't propose any.
  The 3D view draws through `render*.js` too: change those files where it needs it.
- Live hunts are in 3D for everybody since 2027-01-01, without a switch; I allowed that then. The 2D arena is their fallback and still has all other fights. Keep it
  working: fix what is broken, improve nothing, and don't remove it or move other fights to 3D until I say so.
- The 3D fighters are modelled in Blender (`tools/gladiator/`) and fight in the lava arena. I like both: keep them and iterate on them.
  This replaces my decision of 2026-12-25 to keep the arena painted by code ([docs/arena-look-plan.md](docs/arena-look-plan.md)).
- The arena leans gory: stylized blood at the point of impact, stains on the sand, occasional bloody weapon-specific finishes, and injuries readable at the normal
  camera distance. Severing is only for rare or signature executions. Keep violence brief, without anatomical close-ups or prolonged suffering.

## Premise and content

- Ash & Obol follows a gladiator who died on the sand and is trapped in hell fighting for eternity. A fleeting glance at the living world is the closest
  they come to redemption. Keep quests, onboarding and art consistent with this.
- When a change adds, removes or alters a mechanic or its numbers, update `docs/mechanics.md` in the same commit. Check it against the code, not the plan.
- When major mechanics, progression, quests, stages or enemies change, update the in-game Encyclopedia in the same change, and keep the optional tutorial true.

## Subagents

- Work in the primary agent. Use one read-only subagent only when I ask, or to review a risky change to combat logic (timing, hit detection,
  resources). Give it the diff and a specific question.
- Never run parallel agents that edit code. The work queue's `issue-worker` may edit, one at a time.

## Ideas backlog

- `ideas.md` lists improvement ideas and `fighting-ideas.md` those about the arena fight. Each has an impact (1–5), estimated tokens and
  a score (impact per 10k tokens). Keep the tables sorted by score.
- When you notice a good idea, add its row and its issue, and end the row with the link: `[103](issues/103-name.md) ready`.
- Remove a row in the commit that implements it.

## Issues

Queued work lives in `issues/`, one file per issue, named `NNN-short-name.md` with the next free number. We use no GitHub issues, labels or pull requests.
The body says what to do and when it is done, and links its plan or backlog instead of copying it. Each file starts with:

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

- `status`: `open`, `in-progress`, `done`, `failed` or `on-hold` (needs something no agent here can do; say what in the body).
  Set `in-progress` before you start and `done` once it is pushed.
- `priority`: higher first. Catacombs stages are 100, 3D fight ideas are 50 plus their score, and everything else is its score.
- Skip issues that only improve the 2D arena, whatever their priority: those of `docs/arena-look-plan.md` and most from `fighting-ideas.md`.
- `depends_on`: the numbers of issues that must be `done` first.
- `tags` and the state in the backlog tables are written by `node issues/update.mjs`, never by hand. Run it after adding an issue or changing a status,
  priority or dependency, and commit what it changes.
- When asked what to do next, take the highest-priority `ready` issue.
- `/work-queue` (Claude Code) or `$work-queue` (Codex) works through the ready issues. Its steps are in `.claude/commands/work-queue.md` and
  `.claude/agents/issue-worker.md`. The files in `.agents/` and `.codex/` only point there, so change the steps in `.claude/`.
