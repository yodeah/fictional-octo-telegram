---
title: Changelog on the game's main page
status: in-progress
depends_on: []
priority: 200
tags: [open-issue, in-progress]
source: AGENTS.md
---

The user asked for this on 2026-12-23: push and deploy after each step, and keep a changelog on the main page of
the game where every commit has a 2–3 sentence summary, how to check it and a timestamp. The rule goes in
[AGENTS.md](../AGENTS.md), not the README.

Done when:

- `AGENTS.md`, "Update log and deployment", says to push and deploy after each step, and that every commit gets an
  entry in `CHANGELOG.md`, in that same commit, with a timestamp (date and time with time zone, from `date`), a
  2–3 sentence summary of what players can see or do, and how to check it. Commits that only update `issues/` need
  no entry.
- The game's main page shows those entries, newest first, readable and collapsible so it does not crowd out the
  start screen. It is built from `CHANGELOG.md`, so there is one place to write an entry.
- Entries in the new form exist at least for the C8 commit (`c34539f`, take its time from `git log`) and for this
  change. Older entries stay as they are and need not be shown in the new form.
- Works at phone (375px) and desktop widths.
