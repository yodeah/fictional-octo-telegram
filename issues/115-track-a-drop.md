---
title: Track a drop
status: open
depends_on: []
priority: 5.0
tokens: 6k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a hunter can pick one rare drop to chase and see how the chase is going.

## What happens now

130 uniques drop at odds from 1 in 700 to 1 in 20,000. The game shows the odds but gives nothing to aim for. The save counts
kills only in total (`shade.kills`), not by enemy.

## What to do

1. **Count.** Add `shade.slain?: Record<string, number>` and raise it by enemy id beside `shade.kills++` in `advance`
   (`idle/src/rules/farm.ts`), which also runs for time away. The Bestiary (issue 49) will use the same counter.
2. **Track.** Add `shade.tracked?: { key: string; from: Record<string, number> }`, where `from` holds the counts of the enemies
   that drop it when tracking began. One at a time; tracking another replaces it.
3. **Chance so far.** For kills since then, `1 − (1 − chance)^kills`, multiplied across the enemies that drop it. Put it in a
   pure function in `rules/uniques.ts`. The odds themselves never change.
4. **Buttons.** "Track this drop" on each unique in the enemy card (`EnemyDetails`) and on the item page (`ItemView.tsx`), only
   for uniques that drop.
5. **Hunt.** A small card under the current hunt: picture in its rarity frame, "Tidecaller harpoon · 1 in 700 from the Mire
   Lurker", "420 kills · 45% of hunters would have it by now", Stop tracking. If the current hunt can't drop it, say who does
   and where, with a Hunt or Travel button.
6. **Found.** When it lands, the card says "Found after 612 kills", with Close. If issue 112 is done, its card shows this too.

## Watch out for

- 45% is a chance, not progress: don't draw it as a bar that fills up to a sure drop, and never show 100%.
- Some uniques drop from two enemies (Victor's laurel), and some only come from quests, crafting or Slayer.
- The Slayer lock or a closed location can put the enemy out of reach. Say so instead of offering a dead button.
- Older saves start without `slain`.

## Done when

- Tracking the harpoon and hunting raises the count, also while away.
- 700 kills at 1 in 700 read 63%.
- Finding it, stopping and changing the target all leave a clean save.
- Tests cover the counter, the chance with one and with two enemies, and an old save. `docs/mechanics.md` has a line on it.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Track one drop from each place it can be started. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
