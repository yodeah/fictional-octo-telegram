---
title: Bout recap
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** after a bout, see why it went as it did: damage by weapon and move, blocks, glances, staggers.

## What happens now

`Watch` shows two lines at the end: damage dealt and glances, from `BoutEnd.fighters`. The sim emits everything else as events, which `useBout` in `FightView.tsx` hands to the renderer and drops (`duel.events.length = 0`). When a player skips, the loop passes on only `death` events.

## What to do

1. `idle/src/fight/tally.ts`: `createTally(n)` with `add(event, duel)` and `result()`. For each fighter: damage by source (main weapon, second attack by name, secondary, spells, kicks and bashes, burns and bleeds), hits, glances, criticals, blocks, parries, dodges, staggers caused, biggest blow and time of the first blood.
2. The attacker's current move isn't in the `hit` event. At that moment read `duel.fighters[e.by].action` (`kind`, `alt`, `name`, `weapon`); for shots, use `technique` and `cast` events and the held weapon.
3. Call `add` in both loops, the normal one and the skip loop, before the events are cleared. Put the result on `BoutEnd`.
4. In `Watch`, a "How it went" section after the verdict: two columns, a bar for each damage source, then a small table, and one sentence picked by the numbers ("You were hit from behind four times").
5. Tests on 20 seeded bouts: each fighter's sources add up to `dealt`, and a skipped bout gives the same tally as a watched one.

## Watch out for

- `dot` damage and `echo` are separate events or have no `by`. Read `stepDots` and `strike` first, or the sums won't match.
- Don't add fields to events: the identity test hashes them.
- 2v2 needs four columns: on a phone show one side at a time.

## Done when

- The sums test passes, and the recap reads well at 375x812 after a 1v1, a 2v2 and a skipped bout.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
