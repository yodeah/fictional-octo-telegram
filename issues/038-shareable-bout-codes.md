---
title: Shareable bout codes
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** copy a code for a bout you watched and send it; anyone can paste it and see the same fight.

## What happens now

A bout is fixed by `createBattle(lineup, seed, map, options)`. `Watch` gets exactly these as `slots`, `seed` and `map`. `saveCode.ts` has the pattern for codes: `PREFIX + base64(JSON)` with a checking `importCode`. The Fight Sim reads `?seed=` and other parameters, but can't take a rated
fighter from the game.

## What to do

1. `idle/src/rules/boutCode.ts`: `exportBout({ slots, seed, map })` and `importBout(text)`. Round numbers to 4 digits, leave out defaults, and add `v`, a format version, and `e`, an engine version.
2. `ENGINE_VERSION`: a number in `engine/data.js` raised whenever bouts change. Tie it to the test: when HASH in `tests/sim-identity.test.ts` changes, the number must change too. A code from another version says "Fought under older rules, it may end differently".
3. "Copy bout code" in `Watch` after a bout, using the same copy helper as the save code card in `ShadeSheet.tsx`.
4. "Watch a bout code" on the start page or beside the Fight Sim link: a text field that opens `Watch` with `again={false}`. It must work without a shade.
5. Tests: round trip gives the same winner and time, and broken or hostile codes give an error text.

## Watch out for

- A pasted code is outside data. Check everything against the known keys (weapons, armors, maps, spells), limit names to 24 characters and numbers to sane ranges, at most four fighters. React escapes text; don't build HTML from it.
- Don't include anything from the save but the fighter: name, look, gear and stats.
- Bouts with boons carry them in the entries (`withBoons`), so they come along. If hazards exist (issue 010), include that option too.

## Done when

- A Gloam win copied from one browser profile plays the same in another, and the code is under about 2,000 characters.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
