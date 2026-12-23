---
title: Blood magic spellbook
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a fourth spellbook, blood magic: hurt yourself to cast more, heal by hurting them.

## What happens now

The engine has all three spells in `idle/public/engine/data.js`: Crimson Drain (20 mana, 14 damage, heals 50% of it), Scarlet Surge (36 mana, 25 damage, heals 27%) and Blood Pact (costs 9 life, returns 28 mana).
`pickSpell` and `supportScore` already use them, and `spellbooks.bloodmage` exists in `build.ts`. The game only offers `grimoires` in `idle/src/rules/magic.ts`: ember, frost and storm.

They work but are weak. A level 40 staff shade against a level 40 blade, 40 seeded bouts: ember wins 16, storm 14, frost 11, **blood 7**. Pact was cast 12 times in 40 bouts.

## What to do

1. Add `blood` to `grimoires`: name "Crimson Pact", Magic 15, spells `drain`, `surge`, `pact`, a summary, and hunt numbers: start at `damage: 17, incoming: .84` and compare with `tools/arena-balance.ts`-style hunts so it sits
   between ember and storm in XP an hour.
2. Raise the arena numbers until blood wins 11–16 of the same 40 bouts. Drain's damage first (14 → about 18), then Pact's threshold in `supportScore` (mana ≤ 26).
3. Show it where books are chosen and in the Encyclopedia (`Object.values(grimoires)` already lists them there). Add `staff:blood` to the arena balance tool, which takes its books from `grimoires`.
4. Look at the spells' pictures: bolts take the spell's `color`; Pact needs a small red self-effect in the `support` event.
5. Tests: unlocks at Magic 15, falls back to ember below it, wins stay in the band.

## Watch out for

- `Book` is a type from `grimoires` and is saved in `shade.book`: old saves are fine.
- `tests/sim-identity.test.ts` includes the blood mage kit, so changing the spells changes HASH. Re-pin it in the same commit with a comment, after running `node tools/hades-balance.js`.
- Pact must never kill the caster: `applySupport` already stops at 1 life.

## Done when

- A Magic 15 shade can choose the book, hunt with it and win its share of bouts.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch a bout with the new book. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
