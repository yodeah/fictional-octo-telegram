---
title: The Pale Coliseum
status: open
depends_on: []
priority: 1.0
tokens: 40k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the Pale Coliseum: a ladder of 30 named gladiators, climbed one bout at a time.

## What happens now

Nothing exists yet. Plan §6 in `docs/idle-rpg-plan.md` has the design: six tiers of five opponents from level 2 to 100 (Bone Pit, Iron Ring, Marble Sands, Obsidian Court, Gilded Hall, Pale Crown), rewards, marks and no cost for a loss. `docs/next-stages.md` stage 4 has an older prompt. The recruiting of a Sworn, mentioned there, is
already built in `ladder.ts`.

Pieces to use: `fighterFrom` and `sampleShade` (`build.ts`), `boutResult` (`pit.ts`) to decide a bout from a seed, `Watch` to show it, `useOdds` for trial odds, and `Progress.tries` in `story.ts` for a seed per try.

## What to do

Four commits, each playable:

1. **Rules and roster.** `idle/src/rules/coliseum.ts`: 30 opponents as data (name, epithet, level, path or custom gear, one line of dialogue, look). Built like a player of that level plus 5% to each stat. `shade.coliseum = { rung, tries, marks, day, repeats }`.
   `challenge(shade, sim, now)` decides the bout with `boutResult` from `hash(seed:coliseum:rung:tries)`, saves the result and returns the replay.
2. **Screen.** A page under the Gloam's neighbors in the drawer, not a new bottom tab: the ladder with portraits, your place, the next opponent's gear, odds and line. Beaten ones stay, greyed.
3. **Rewards.** First clear: 50 × level obols and marks equal to the tier's number; the last of each tier also gives a piece of gear of that tier's metal. Three repeat wins a day pay 25%. Marks buy +3 to +5 charms from a quartermaster.
4. **Balance.** `tools/coliseum.ts`: 40 bouts per rung for on-level blade, bow and staff. Target 45–65% each; tune gear, not hidden bonuses.

## Watch out for

- Save the result before showing the bout, so closing the window can't undo a loss.
- Varro and Cassian are the last two and use the painted champions (kits `murmillo` and `sagittarius` without `appearance`).
- Rungs should come up as the player levels: compare their levels with the days in `tools/pacing.js`, so there is a new one every two or three days.
- Obols from first clears add up to about 75,000 over the game. Check that against income at each level.
- Names must not repeat a bot's (`firsts`, `epithets`).

## Done when

- A shade can climb from rung 1 with real wins and losses, rewards are paid once, the balance table is in this issue, and the 30 opponents look and fight differently.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
