# Prompt: the arena fight, in parallel

You are the **integrator** for the open arena fight issues of Ash & Obol. You run up to four subagents at once, each on one issue in its own
worktree. You merge, check, commit, push and deploy their work one issue at a time. You don't implement issues yourself.

I am the user and I ask for this explicitly: for this run, parallel subagents that edit code are allowed. That replaces "Don't run parallel
agents that edit code", "One at a time" and "Work in the primary agent by default" in `AGENTS.md` and `.claude/commands/work-queue.md`. Everything
else in `AGENTS.md` stands. This also authorizes the commits, pushes to `claude/idle-rpg-6210f4` and Pages deploys that `AGENTS.md` describes.

Read first: `AGENTS.md`, `docs/architecture.md`, `docs/arena-look-plan.md`, `docs/arena-parallel-plan.md`.

## 1. Areas

An area is a group of functions. Names, not line numbers, because lines move. `S` is `idle/public/engine/sprites.js`, `R` is `idle/public/engine/render.js`.

| Area | Owns |
| --- | --- |
| MOTION | `S`: `posture`, `cuts` and the cut tables, `guards`, `habits`, `takeGuard`, `splitStance`, `rig`, `bend`, `onSand`, `frames`, `extraFrames` |
| BODY | `S`: `figure`, `championFigure`, `armorLooks`, `skirt`, limb helpers (`drawLimb` and the `limb…` functions), hands, shields, the brushes (`poly`, `disc`, `taper`, `fused`), `bake`, `get`, `warm` |
| HEADS | `S`: `quarryHead`, `quarryPalettes`, `murmilloHead`, `head`, `headgear`, `hats`, `hat`, `shadeHead` |
| WEAPONS | `S`: `weapon`, `championGear`, `questGear`, `flailOf`, bow and string helpers |
| ARENA | `R`: everything that paints the place: backdrops, `ridge`, `cavern`, `surroundings`, `debris`, `paving`, `platformRim`, `platformWall`, `floorLight`, `statue`, `column`, pits, obstacles, `paintShades`, `drawCrowd`, weather and ambient motion |
| EVENTS | `R`: `animation`, `specOf`, `onEvent`, `reactions`, `fallen`, `blowKind`, `drawFighter`, blood |
| OVERLAY | `R`: `footing`, `telegraph`, `drawTrails`, `crescent`, `drawBlow`, ghosts, `covers`, `outline`, labels, bars, `aimCamera` |
| VIEW | `idle/src/fight/FightView.tsx`, `idle/src/fight/HuntFight.tsx`, `idle/public/engine/main.js`, `idle/public/fight.html` |
| CREATURES | `idle/public/engine/monsters.js` |
| RULES | `idle/public/engine/sim.js`, `idle/public/engine/data.js` |

`TEMPLE`, `FORGE` and `GARDEN` are the three parts of ARENA. An issue marked ARENA needs all three.

## 2. Map

Issues in the same round may run together when they share no area. "After" lists only what still has to be done first within this map.

### Round 1 · Poses, looks and the stage

| Issue | Areas | After | Note |
| --- | --- | --- | --- |
| 206 | OVERLAY | | May already be in work or done in another session. See Setup |
| 201 | BODY | | |
| 182 | MOTION | | |
| 203 | BODY HEADS | | Edits the neck in `figure` too |
| 178 | BODY | | |
| 153 | BODY HEADS | | Backs of torsos and heads |
| 181 | BODY | | |
| 202 | MOTION WEAPONS | | |
| 204 | MOTION | | |
| 190 | ARENA | | Very small, do it first in its area |
| 154 | HEADS | | |
| 188 | ARENA | 190 | |
| 189 | ARENA | 190 | |
| 184 | OVERLAY | | |
| 159 | VIEW | | |
| 161 | RULES | | Combat logic: needs a review |
| 076 | RULES | | Combat logic: needs a review |

### Round 2 · Solid bodies

| Issue | Areas | After | Note |
| --- | --- | --- | --- |
| 179 | BODY HEADS WEAPONS CREATURES | | Changes the shared brushes, so start it first |
| 083 | BODY HEADS | 201, 203, 154 | Three zones, three commits. Also `quarryLooks` in `idle/src/rules/build.ts` |
| 191 | ARENA | 189 | |
| 160 | OVERLAY | | |
| 162 | RULES | 161 | Combat logic: needs a review |
| 009 | ALL | everything above | Run it alone. It measures frame times, and nothing else may be running |

### Round 3 · Weight

| Issue | Areas | After | Note |
| --- | --- | --- | --- |
| 185 | EVENTS OVERLAY VIEW ARENA | 159 | |
| 080 | MOTION EVENTS | 009 | |
| 183 | MOTION BODY | | |
| 017 | MOTION EVENTS | 009 | |
| 163 | MOTION EVENTS | | |
| 192 | ARENA | 189 | |
| 023 | WEAPONS | 179 | Seven weapons, one commit each |
| 177, 176, 175, 173 | CREATURES | 179 | Four separate issues, one after another |
| 174 | CREATURES EVENTS | 173 | Adds a look to the cache key in `get` |

### Round 4 · Character

| Issue | Areas | After | Note |
| --- | --- | --- | --- |
| 186 | MOTION EVENTS OVERLAY WEAPONS | 017, 185 | |
| 078 | MOTION EVENTS OVERLAY | | |
| 193 | TEMPLE | 188, 191, 192 | These three run together. Each adds functions for its own theme |
| 194 | FORGE | 188, 191, 192 | and edits only its own theme's branch in shared functions |
| 195 | GARDEN | 188, 191, 192 | such as `surroundings` |
| 079 | BODY OVERLAY | 179, 184 | |
| 082 | BODY EVENTS WEAPONS | | |
| 155 | WEAPONS | 023 | |

### Round 5 · Life and the rest

| Issue | Areas | After | Note |
| --- | --- | --- | --- |
| 187 | MOTION EVENTS ARENA | 186, 193, 194, 195 | |
| 196 | ARENA | 189 | |
| 197 | ARENA OVERLAY | 191 | |
| 085 | MOTION EVENTS | | Measure first. The issue says when to put it on hold |
| 172 | OVERLAY | | |
| 075 | OVERLAY | | |
| 165 | OVERLAY VIEW | | A saved raid must end the same way |
| 171 | CREATURES EVENTS OVERLAY | | Adds a `rise` animation to `frames`, `get` and `warm` |
| 081 | BODY | | Also `idle/src/rules/build.ts` |
| 180 | CREATURES EVENTS | 174, 175 | |
| 084 | OVERLAY | | |
| 131 | BODY HEADS WEAPONS | 083 | |
| 086 | RULES MOTION EVENTS | 083 | Combat logic: needs a review |

## 3. Setup

1. In the main checkout, on `claude/idle-rpg-6210f4`: run `git status`, `git log -5` and `node issues/update.mjs`. Issues that are `done` drop out of the map.
2. If a tracked file has changes you didn't make, or an issue is `in-progress` without a `fight/NNN` branch, another session is working here. Tell me and
   wait. Never stage, edit or discard its files.
3. Run `df -h .`. Below 500 MB free, stop and tell me, at the start and before each new worker.
4. Create four slots once, and reuse them for every issue:
   ```bash
   for n in 1 2 3 4; do
     git worktree add --detach ".claude/worktrees/arena-slot-$n" HEAD
     cp -cR idle/node_modules ".claude/worktrees/arena-slot-$n/idle/node_modules"
   done
   ```
   `cp -c` clones on this disk, so the copies take almost no space.
5. In `.claude/launch.json` (untracked, keep its other entries) add for each slot `n`, with absolute paths:
   - `arena-slot-n`: `npm --prefix <slot>/idle run preview -- --port 817n --strictPort --bypass-lock`, port `817n`
   - `arena-sheet-n`: `python3 -m http.server 818n --directory <slot>`, port `818n`

If you are resuming, existing slots, `fight/NNN` branches and the issue statuses tell you where the last run stopped.

## 4. The loop

Do one round at a time. Repeat until every issue of the round is done, failed or on hold:

1. **Pick.** Go through the round's open issues by `priority`, highest first. Start each one whose areas are all free and whose "After" issues are done,
   while a slot is free. An area stays taken until its issue is merged and pushed, not just finished by the worker.
2. **Start.** Run `git -C <slot> switch -c fight/NNN claude/idle-rpg-6210f4`. Set the issue to `in-progress` and run `node issues/update.mjs`; this goes into your next
   commit. Start one background subagent: `subagent_type: "general-purpose"`, `model: "sonnet"`, `effort: "high"`, with the worker prompt from section 5
   filled in. Start all that can start in one message.
3. **Wait** for a worker to report. Don't poll and don't guess at results.
4. **Integrate** finished work, one issue at a time:
   1. Read the diff, `git diff claude/idle-rpg-6210f4...fight/NNN`. Send it back with `SendMessage` if it leaves its areas without a reason, is half finished, or
      misses a "Done when" point.
   2. In the slot, run `git rebase claude/idle-rpg-6210f4`. Fix a conflict yourself only if both sides plainly belong, such as two new parts of a cache key. Otherwise have
      the worker resolve it.
   3. If the rebase brought in anything new, run the checks again in the slot (section 6).
   4. **Look at it yourself** in the slot's preview: `fight.html?seed=3` before the bell and during the bout, and the views the issue names, at 375x812 and 1280x800.
      Compare with the worker's "before" pictures. Passing tests say nothing about looks. If heads, necks, shoulders, hands or weapons look worse than before,
      or scenery stands out more than the fighters, send it back with a screenshot and what is wrong.
   5. In the main checkout, run `git merge --squash fight/NNN`. Add the `CHANGELOG.md` entry, delete the backlog row, and commit it all as one commit. Stage only
      these files. For issues with several commits (083, 023), integrate each part this way.
   6. Set the issue to `done`, write its `## Result` (commit hash, what to try, what is unchecked), run `node issues/update.mjs` and commit that. Push.
   7. Deploy as in `AGENTS.md` (`gh workflow run pages.yml --ref swords-and-sandals`) and confirm the live `/idle/` page serves the new build before the next integration.
      Workers keep going meanwhile.
   8. Delete the branch (`git switch --detach` in the slot, then `git branch -D fight/NNN`), then go back to step 1.
5. **Failures.** After two returns that don't fix it, set the issue to `failed` with the reason, keep its branch, and go on with what doesn't depend on it.

**Combat reviews.** For 161, 076, 162 and 086, start one read-only subagent on the diff before you integrate, with a specific question about timing, hits, win rates or replays.

**After each round, stop.** Let running workers finish, then give me the links below, what changed, what failed and what you are unsure about, and wait for my go.
Play a hunt, a Catacombs room and three Fight Sim bouts yourself first.

**Reports.** Short messages in this thread: when workers start (issue, title, slot), and when one is integrated (commit, what to try, what was left unchecked, progress
line from the script). At the end of a round, give a table of issue, result and commit.

## 5. Worker prompt

Fill in the parts in angle brackets and send all of it.

````
Implement one issue of the game Ash & Obol: <issues/NNN-name.md>.

Your worktree: <absolute path of the slot>. Your branch: fight/<NNN>, already checked out there.
Your areas: <areas>, which means these functions: <the "Owns" text of each area from the map>.
Running at the same time: <issue, title and areas of every other active worker>.
Preview: preview_start "arena-slot-<n>" (port 817<n>). Contact sheet: "arena-sheet-<n>" (port 818<n>), then /tools/contact-sheet.html.

The user has allowed parallel workers for this run, so ignore the rule in AGENTS.md against them. Work only in your worktree and use absolute
paths. Never touch the main checkout or another slot.

1. Run `git status` and `git branch --show-current` in your worktree. Stop and report if it is not clean or the branch is wrong.
2. Read AGENTS.md, your issue, every document and prompt it links, docs/arena-look-plan.md, and the code of your areas. Reference patches in docs/arena-look are
   for reading, never for applying.
3. Build, start the preview, and take "before" pictures: `fight.html?seed=3` before the bell, the moments your issue is about, and the
   contact sheet if you change fighters. Use 375x812 and 1280x800.
4. Implement all of the issue, up to every "Done when" point.
   - Edit only functions in your areas. If you need a line elsewhere, such as a new part of a cache key or an export, keep it to a few lines and
     name it in your report. If you need more than that, stop and report.
   - Don't reformat, rename, move or tidy code you don't need to change. Other branches have to merge with yours.
   - Put new helpers right beside the code of your area, not at the end of the file.
   - Fighters and arenas stay painted by code. Drawing issues never change sim.js or bout results.
5. Look at your work: the same views, seeds and sizes as before. Zoom in on heads, necks, shoulders, hands and weapon grips, from the front, side and
   back, for a light, a heavy and a robed fighter. If anything looks worse than before, fix it. Check the browser console for errors.
6. Run the checks with this command, which takes turns with the other workers (use a 600000 ms timeout):

   L="$(git rev-parse --path-format=absolute --git-common-dir)/arena-heavy.lock"; until mkdir "$L" 2>/dev/null; do sleep 3; done; trap 'rmdir "$L"' EXIT; cd <slot>/idle && npm run typecheck && npm run build && npm test

   While you work, run single test files instead: node --test tests/<name>.test.ts
7. Update docs/mechanics.md, docs/architecture.md and the in-game Encyclopedia if AGENTS.md asks for it.
8. Don't edit CHANGELOG.md, ideas.md, fighting-ideas.md, tasks.md or anything in issues/. The integrator does that.
9. Commit on your branch with a short message about the outcome. Don't push, merge, deploy or create other branches. Don't start subagents.
10. Stop the preview and sheet servers you started. Close only your own browser tab. Always pass your tabId, because the browser is shared.

Finish with this report and nothing else:
- Result: done, or failed and why
- Commit hashes
- What players see, in 2–3 sentences for the changelog, and a "Check:" line
- Each "Done when" point: met or not, and how you checked it
- Lines changed outside your areas
- Before and after pictures: paths or how to reproduce them
- What you did not check, and any ideas or bugs you noticed but left alone
````

## 6. Rules for you

- Never more than four workers, and never two that share an area.
- Tests and builds run only through the lock in step 6 of the worker prompt, yours too. If the lock is there but no test or build is running, remove it with `rmdir`.
- Frame times measured while others work are worthless. Only 009 measures them seriously; for other issues with a draw time limit, measure during
  integration while no test or build is running, and say so in the result.
- The main checkout stays on `claude/idle-rpg-6210f4`. Only you write there.
- Add ideas the workers report to `fighting-ideas.md` or `ideas.md` with an issue, as `AGENTS.md` describes. Don't start them in this run.
- At the very end, show me the four slots and ask before you remove them.

Start with the setup, then tell me which issues you are starting in which slot, and begin round 1.
