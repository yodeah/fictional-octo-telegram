---
title: Wording fixes in the Gloam
status: done
depends_on: []
priority: 20.0
tags: [done]
source: ideas.md
---
Wording fixes in the Gloam. **(playtest 2026-12-23)** A lost attack reads "Pell the Quiet beat you off and took 1,400 obols", and raids say "You beat off Senna Bonelamp". Both read as a sex joke in the middle of a fight. Say "drove you off" and "drove off". The Infamy board also still says your raids "open with PK in a coming update", which shipped long ago.

Impact 2, estimated 1k tokens. The backlog suggests `claude-sonnet-5-6`.

Done when:

- No player-facing text says "beat you off", "beat off" or "beating off" (`Gloam.tsx`, `Grind.tsx`, `Board.tsx`, `rules/raid.ts`, `rules/pk.ts`).
- The Infamy board note describes the Gloam as it is today.
- Its row is removed from [ideas.md](../ideas.md).

## Result

Commit `73d8001`, deployed to the live `/idle/` page.

**Try:** open **Highscores**, choose **Infamy** and read the note under the table. At combat level 10 or higher,
attack a shade in the **Gloam**: a loss reads "drove you off", and a raid you win reads "You drove off" in the
away report and under **Raided**.

**Left unchecked:** the replay of a won raid was not played to its closing line. Journal lines already written
into a save keep the old wording until they scroll out.
