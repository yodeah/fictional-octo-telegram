---
title: Wording fixes in the Gloam
status: in-progress
depends_on: []
priority: 20.0
tags: [open-issue, in-progress]
source: ideas.md
---
Wording fixes in the Gloam. **(playtest 2026-12-23)** A lost attack reads "Pell the Quiet beat you off and took 1,400 obols", and raids say "You beat off Senna Bonelamp". Both read as a sex joke in the middle of a fight. Say "drove you off" and "drove off". The Infamy board also still says your raids "open with PK in a coming update", which shipped long ago.

Impact 2, estimated 1k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- No player-facing text says "beat you off", "beat off" or "beating off" (`Gloam.tsx`, `Grind.tsx`, `Board.tsx`, `rules/raid.ts`, `rules/pk.ts`).
- The Infamy board note describes the Gloam as it is today.
- Its row is removed from [ideas.md](../ideas.md).
