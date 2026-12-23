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
4. Implement it on the current branch. No new branch, no pull request, no `gh issue` or `gh pr`.
5. Run the checks and follow the commit, changelog and deploy rules in `AGENTS.md`.
6. Set `status: done`, add a `## Result` section (commit hash, what to try, what is left unchecked),
   run the update script, commit the changed issue and backlog files and push.

If you can't finish, set `status: failed`, write why under `## Result` and list any files you left
uncommitted. Run the update script, then commit and push only the issue and backlog files.
