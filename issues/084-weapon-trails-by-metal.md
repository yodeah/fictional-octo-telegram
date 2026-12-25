---
title: Weapon trails by metal
status: open
depends_on: []
priority: 53.3
tokens: 6k
tags: [open-issue, ready]
source: fighting-ideas.md
---
**Goal:** the streak behind a swing has the color of the weapon's metal.

## What happens now

`drawTrails` in `render.js` colors every trail with `looks[t.team].glow`. `crescent(team, spread, heavy)` keeps one drawing per team, width and weight. The metal is on the fighter:
`f.kit.weaponTier` (1–8), or `f.kit.reserveTier` while `f.holding === 'reserve'`.

## What to do

1. On the `swing` event, store `tier` on the trail from the attacker's held weapon.
2. Add eight trail tints: Bronze warm orange, Iron grey, Grave-steel pale blue-white, Obsidian violet-black with an ember edge, Ember-forged orange-red, Styx teal, Nightglass deep blue, Lantern-gold gold.
3. Color the crescent's inner band and the thrust streak with the metal. Keep the outer edge in the team color, so the side stays readable.
4. Make `crescent`'s cache key team, spread, heavy and tier.
5. From tier 5, add 3–5 small glowing particles along the arc.

## Watch out for

- The Fight Sim sends tier 1 or 4 only ("Field", "Gilded"), so check the other metals in a hunt with a high-level shade.
- Boon and signature colors (`signatureEffect`) must still stand out over the trail.

## Done when

- A Bronze, a Grave-steel and an Ember-forged sword leave three different streaks, and red and blue sides are still clear.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
