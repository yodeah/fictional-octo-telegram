---
title: Loadout presets
status: open
depends_on: []
priority: 3.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** save up to three sets of gear and change between them with one tap.

## What happens now

`shade.equip` is one `Loadout` (weapon, reserve, shield, head, armor, charm). `equip(shade, key)` in `shade.ts` moves a piece from the Pack to its slot, checks the stat needed and handles two-handed weapons. Changing six pieces for the Gloam and back takes about 12 taps, and the spellbook (`shade.book`) and rations
are chosen elsewhere.

## What to do

1. `shade.sets?: { name: string; gear: Loadout; book?: Book }[]`, at most three. Rules in `idle/src/rules/sets.ts`: `saveSet`, `wearSet`, `renameSet` and `deleteSet`.
2. `wearSet` works on a copy: take everything off into the Pack, put on what the set names, and only then assign it to the shade. A piece that's gone (sold, lost, reinforced into another key) is skipped, and the slot keeps what it had. Return a list of what is missing.
3. A reinforced weapon changes its key. Update sets when `reinforce`, enchanting or socketing changes a worn or saved piece: one helper `renameInSets(shade, from, to)`.
4. A row above the paper doll in `Pack.tsx`: three buttons with names, the current one marked, and Save, Rename and Delete behind a small menu.
5. While `autoEquip` is on, wearing a set would be undone on the next kill. Turn auto-equip off and say so.

## Watch out for

- The Pack has a size limit. Taking off six pieces may not fit for a moment; working on a copy without checking until the end avoids that, but the end state must fit.
- A gear change moves the odds of the current hunt: tell the player when it becomes risky, as `Hunt` does.
- Selling an item that belongs to a set should ask first.

## Done when

- Tests cover missing pieces, two-handers with a shield in the other set, a full Pack and a renamed key. In the preview, two taps go from hunting to PK gear and back.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
