---
title: More hats
status: open
depends_on: []
priority: 3.3
tokens: 9k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** hats turn up everywhere other gear does: as loot, on enemies and rivals, and in the Fight Sim.

## What happens now

`helms` in `gear.ts` has the hats, each with its own arena drawing (`headgear` in `sprites.js`), and `fighterFrom` counts a head piece for power, armor and evasion. But:
- `dropTable` in `enemies.ts` only drops the weapon, shield and armor. Unique hats drop from a few enemies; common ones are sold only.
- `Enemy` has no head slot, and `botLoadout` in `pk.ts` returns none, so rivals are bareheaded and `Gear` in `Gloam.tsx` never shows a hat.
- The Fight Sim's builder (`buildLoadouts` in `engine/main.js`) has champion, two weapons, armor and shield.

## What to do

1. `Enemy.head?: string` for six enemies that suit one (Drowned Legionary and Centurion, Forge Thrall, Slag Marksman, Grave Warden, Chained Gaoler). It drops through `types` in `dropTable`. Don't add its stats to `enemyCombatant`, so hunt odds stay as they are.
2. Draw it: `appearance.helm` is how the shade's hat reaches the renderer. Pass it for enemies without a `quarryLooks` head of their own.
3. Bots: 60% wear a hat for their style, picked by `hash(name:hat)`, in `botLoadout` and so in `botFighter`. It adds a little to their strength; compare `useOdds` for ten targets before and after.
4. Fight Sim: a "Head" choice beside armor, look only.
5. New pieces: check the list first. The changelog says 16 were added after this idea was written, including the Murmillo helm. The laurel and a Murmillo helm exist; a wolf-head hood does not, so add that one.
6. Tests: every hat can be bought or found; bots' hats are the same on reload.

## Watch out for

- `dropTable` splits 1 in 60 over the kinds of gear. With a fourth kind the others drop less often: raise the total by the same share.
- Raids replay from stored fighters, so old ones stay the same.

## Done when

- A hat drops on a hunt in a seeded test, and rivals in the Gloam wear them.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
