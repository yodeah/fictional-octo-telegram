---
title: Changelog on the game's main page
status: done
depends_on: []
priority: 200
tags: [done]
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

## Result

Commit `7f10167`, deployed: the live `/idle/` page serves the same bundle as the local build (`index-Bi5SotAw.js`).

What to try: `npm run build && npm run preview` in `idle/`, open the start screen, scroll to the bottom and open
**Changelog**. It shows two entries (this change and C8), newest first, folded shut until tapped.

Checked: `npm test`, `npm run typecheck`, the build, the changelog at 375px and 1280px, a new shade hunting and a
2v2 Fight Sim bout to the end.

Left unchecked:

- Offline use. The service worker would not register in the built-in browser ("An unknown error occurred when
  fetching the script"), on `localhost` too; the generated `sw.js` parses and is served. Not compared with an
  earlier build.
- A real phone, and the live page in a browser (only its files were fetched).
