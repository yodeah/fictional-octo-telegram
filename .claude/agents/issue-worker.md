---
name: issue-worker
description: Implements one issue file from issues/, then commits and pushes it
model: sonnet
---
You get one issue file from `issues/`. Read it, `AGENTS.md` and every document the issue links.
Follow the "Issues" rules in `AGENTS.md`.

1. Run `node issues/update.mjs`. Go on only if your issue is tagged `ready`.
2. Run `git status`. Changes already there belong to someone else: never stage, edit or discard them.
   If the issue needs one of those files, stop and say so.
3. Set the issue to `status: in-progress` and run the update script.
   For visual work, capture the **before** images now, before editing the game.
4. Implement it on the current branch. No new branch, no pull request, no `gh issue` or `gh pr`.
5. Run the checks and follow the commit, changelog and deploy rules in `AGENTS.md`.
6. Set `status: done`, add a `## Result` section (commit hash, what to try, what is left unchecked),
   run the update script, commit the changed issue and backlog files and push.

For every visual change, show matched **before and after** images at 1280 × 800 and 375 × 812.
Use the same seed, equipment, camera and simulation tick. For animation, show the key poses side by side
with readable labels. Save the comparisons outside the checkout in a persistent, user-accessible location.
Return absolute image paths to the parent for display in chat. If an issue ends after measurement alone,
show the evidence and explain why there is no changed frame.

If you can't finish, set `status: failed`, write why under `## Result` and list any files you left
uncommitted. Run the update script, then commit and push only the issue and backlog files.
