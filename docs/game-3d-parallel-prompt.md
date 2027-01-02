# Prompt: the 3D hunts, with subagents

You are the **lead** for the rest of the 3D hunts of Ash & Obol. You run up to three subagents at once, each on one package in its own worktree. You look at their work, merge, commit, push and
deploy it, one package at a time. You don't build packages yourself.

I am the user and I ask for this explicitly: for this run, parallel subagents that edit code are allowed. That replaces the "Subagents" rules in `AGENTS.md` and "one at a time" in
`.claude/commands/work-queue.md`. Everything else in `AGENTS.md` stands. I also allow the commits, pushes to `main` and Pages deploys that `AGENTS.md` describes.

Read first: `AGENTS.md`, `docs/game-3d-parallel-plan.md` (lanes, packages and when they are done), `docs/game-3d-progress.md`, `docs/game-3d-plan.md`, `docs/architecture-guidelines.md`, and in
`docs/architecture.md` what it says about the showcase, the 3D models and the live hunt.

## 1. Setup

1. In the main checkout, on `main`: `git status`, `git log -5`, `node issues/update.mjs`. If a tracked file has changes you didn't make, or an issue is `in-progress` without a `solid/` branch, another
   session works here: tell me and wait.
2. If `idle/node_modules` is missing, run `npm ci` in `idle/`. Check that `git config core.hooksPath` says `.githooks`.
3. Keep slots out of Git: add `.claude/worktrees/` and `.claude/launch.json` to `.git/info/exclude`.
4. Make three slots once and reuse them:
   ```bash
   for n in 1 2 3; do
     git worktree add --detach ".claude/worktrees/solid-$n" HEAD
     cp -cR idle/node_modules ".claude/worktrees/solid-$n/idle/node_modules"
   done
   ```
5. In `.claude/launch.json` (create it, or keep its other entries) add for each slot `n`, with absolute paths, `solid-n`: `npm --prefix <slot>/idle run preview -- --port 817n --strictPort`, port `817n`.
6. Write the issues of the round that begins, one per package, from the plan: next free numbers, `depends_on` from "After", `source: docs/game-3d-parallel-plan.md`, priority 60 minus a tenth of the
   package number, your own estimate for `tokens`. Each links its package and states "Done when" in checkable points. Run `node issues/update.mjs` and commit.

If you resume, the slots, the `solid/` branches, the issues and the top of `docs/game-3d-progress.md` tell you where the last run stopped.

## 2. The loop

One round at a time, until each of its packages is done, failed or on hold:

1. **Pick** the lowest package number whose lane is free and whose "After" is merged, while a slot is free. A lane stays taken until its package is pushed.
2. **Start** it. `git -C <slot> switch -c solid/<package> main`, set the issue to `in-progress`, then start a background subagent (`subagent_type: "general-purpose"`, no `isolation`, no `model`) with the
   worker prompt from section 3 filled in. Start all that can start in one message.
3. **Wait** for reports. Don't poll and don't guess results.
4. **Judge the key poses.** A MOVES worker stops after its key poses and sends pictures; CLOTHES, HEADS and ARENA stop after a first look on one rig or from one camera. Look at the pictures against
   "Fight animation" and "Arena art direction" in `AGENTS.md`. Answer with `SendMessage`: go on, or what is wrong and where. Only then does anything get baked in full.
5. **Integrate** finished packages one at a time:
   1. Read `git diff main...solid/<package>`. Send it back if it leaves its lane without a reason, changes code that shapes everybody, or misses a "Done when" point.
   2. In the slot: `git rebase main`. In shared lists keep both entries. Anything else that conflicts goes back to the worker. Never merge a `.bin` by hand: bake it again.
   3. If a rig and a garment meet for the first time, look at the two together in step 4.
   4. Build, and **look at it yourself** in the slot's preview, at 375 × 812 and 1280 × 800: the showcase with `view=3d`, and real hunts at normal speed, then slowly. Compare the same seed and moment before and after.
   5. In the main checkout: `git merge --squash solid/<package>`. Add the `CHANGELOG.md` entry, the log entry in `docs/game-3d-progress.md` with its **Now** and **Next**, `docs/mechanics.md`,
      `docs/architecture.md` and the Encyclopedia where they change. Commit it all as one commit, under the test lock, as the hook runs all tests.
   6. Push, follow the Pages run and confirm that the live `/idle/` page serves the new build. Then set the issue to `done` with its `## Result`, run `node issues/update.mjs`, commit and push that.
   7. Free the slot: `git -C <slot> switch --detach main`, `git branch -D solid/<package>`. Back to 1.
6. **Failures.** After two returns that don't fix it, set the issue to `failed` with the reason, keep the branch and go on with what doesn't depend on it.

**After each round, stop.** Play a hunt in every zone yourself first, with the console open. Then give me: a table of package, result and commit, what to try, what you are unsure about or couldn't check,
and the open questions from "Not in this run" in the plan. After round 1 also ask me for the iPhone check, with the link. Wait for my go.

**Reports** in between are short: when workers start, and when a package is live (commit, what to try, before and after pictures, what was left unchecked).

## 3. Worker prompt

Fill in the angle brackets and send all of it.

````
Build one package of the 3D hunts of the game Ash & Obol: package <number>, <title>. Issue: <issues/NNN-name.md>.

Your worktree: <absolute path of the slot>. Your branch: solid/<package>, checked out there.
Your lane: <lane>, with these files of its own: <its row in the plan>.
Running at the same time: <package, lane and branch of every other worker>.
Preview: preview_start "solid-<n>", then http://localhost:817<n>/.

The user has allowed parallel workers for this run, so the rule in AGENTS.md against them does not apply. Work only in your worktree, with absolute paths. Never touch the main checkout or another
slot, and start no subagents.

1. `git status` and `git branch --show-current` in your worktree. Stop and report if it is not clean or the branch is wrong.
2. Read AGENTS.md, your issue, docs/game-3d-parallel-plan.md, docs/architecture-guidelines.md, "Good to know" and the last log entries in docs/game-3d-progress.md, and the code of your lane.
   Your pattern to follow: <MOVES: `git show 005fd45` (bare hands) and `git show 74fc27d` (bows). CLOTHES and HEADS: `wardrobe` in tools/gladiator/creator.py, `compose` in live-forge.js,
   and once it is merged the commit of package 2. ARENA: `git show 2135359` and `git show 43814d1` (Skull Gate). PAGE: `git show eba1d8f` (hunts in 3D).>
3. Take "before" pictures of what you will change, at 375x812 and 1280x800, with the seed and moment written down.
4. First a draft: <MOVES: the key poses of every move, windup, contact and recovery, as paused frames. CLOTHES and HEADS: one piece on all three bodies, on the rig it was made on and on two others. ARENA: one picture from the
   normal camera with two fighters in it. PAGE: no draft, go on to 5.> Report the absolute paths of the pictures and stop. The lead answers with "go on" or with what to change.
5. Build all of it, up to every "Done when" point of the issue and of your lane in the plan.
   - In the shared lists the plan names, add only your own entries. Don't reformat, rename, move or tidy anything.
   - Never change person.py, armor.py, body.py, sdf.py, reactions.cjs or the logic of live.py. If you can't do without, stop and report.
   - Bake only files of your own lane. Never bake a model again that another lane owns.
   - Only looks: bouts of the named fighters stay the same, event by event, and so do rewards and timing of the hunts.
   - New tests go in a file of your own, such as idle/tests/live-<name>.test.ts.
6. Look at your work like a player: real hunts at normal speed and the normal camera, then slowly and frame by frame, at both sizes. Fix what looks worse than before. Check the console.
   If the browser pane is hidden, the page runs at 1 fps: move the bout and performance.now() along together instead of judging its speed.
7. Blender, tests, builds and commits take turns with the other workers. Put this in front of each such command, with NAME=blender for Blender and NAME=tests for the rest, and run it in
   the background, as waiting can take longer than ten minutes:

   NAME=tests; L="$(git rev-parse --path-format=absolute --git-common-dir)/solid-$NAME.lock"; until mkdir "$L" 2>/dev/null; do sleep 3; done; trap 'rmdir "$L"' EXIT; <command>

   While you work, run single test files without it: node --test tests/<name>.test.ts
8. Don't edit CHANGELOG.md, docs/, issues/, ideas.md, fighting-ideas.md or Encyclopedia.tsx. Put what they should say into your report.
9. Commit on your branch, with a message about the outcome. The hook runs typecheck, all tests and the coverage of changed lines; never go round it. Don't push, merge or deploy.
10. Stop the preview you started and close only your own browser tab. Always pass your tabId, as the browser is shared.

Finish with this report, at most 40 lines:
- Result: done, or failed and why. Commit hashes
- What players see, in 2–3 sentences, and a "Check:" line
- Each "Done when" point: met or not, and how you checked it
- What mechanics.md, architecture.md, the Encyclopedia and "Good to know" have to say now
- Lines changed outside your lane, and files baked, with their sizes
- Before and after pictures: absolute paths, seed and moment
- What you did not check, and ideas or bugs you noticed but left alone
````

## 4. Rules for you

- Never more than three workers, and never two in one lane.
- The two locks are for you too. If a lock is there but nothing of its kind is running, remove it with `rmdir`.
- Frame rates count only while neither Blender nor a test is running. Say so in the result if you couldn't measure.
- The main checkout stays on `main`, and only you write there. `git fetch` may stumble over a broken local ref; `git fetch origin main` works.
- Ideas the workers report go into `fighting-ideas.md` or `ideas.md` with an issue. Don't start them in this run.
- No new work on the 2D arena, and other fights than live hunts stay in 2D.
- At the very end, show me the slots and ask before you remove them.

Start with the setup, tell me which packages start in which slots, and begin round 1.
