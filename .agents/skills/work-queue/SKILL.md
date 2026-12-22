---
name: work-queue
description: Work through the ready issues in issues/ by priority, one at a time. Takes an optional number of issues.
---
Read `.claude/commands/work-queue.md` and follow it. It is written for Claude Code, so in Codex:

- `$ARGUMENTS` is the number in the user's message, as in `$work-queue 3`. No number means no limit.
- "Start an issue-worker subagent" means spawn the `issue-worker` custom agent and give it the issue
  file's path. Invoking this skill is the user's request to spawn it.
- If that agent isn't available, say so and stop. Don't implement the issue yourself.
