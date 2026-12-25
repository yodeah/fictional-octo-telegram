---
title: Enemy-specific moves
status: open
depends_on: [83]
priority: 52.0
tokens: 20k
tags: [open-issue, blocked]
source: fighting-ideas.md
---
**Goal:** the special enemies fight in their own way: a wail, an ember burst, a chain pull, a trident drag.

## What happens now

Every hunt enemy uses its weapon's moves. Bosses have `kit.casts` with `startCast` and `releaseCast` in `sim.js`, but `isBoss` in `render.js` is `!!f.kit.casts`, so an enemy with a cast would get the boss bar, name card and
2.2 s of slow motion. Each weapon also has one second attack (`weapon.alt`, chosen by `altRules` in `tryAlt`), and that is the easier place to hook in.

## What to do

1. Let a fighter override the second attack: in `tryAlt`, `startAttack` and `landBlow`, read `f.kit.alt ?? weapon.alt` through one helper. `enemyFighter` in `build.ts` sets it for four enemies.
2. The moves, as `alt` data in `engine/data.js`:
   - **Pale Banshee, Wail:** `nova` shape, reach 2.6, low damage, `hinder` 1.8.
   - **Cinder Husk, Ember burst:** `slam` at its own feet, then a burn through the existing `dots`.
   - **Chained Gaoler, Chain pull:** `thrust`, reach 3.4, `push` negative (the flail's Leg wrap already uses `push: -.6`).
   - **Mire Lurker, Drag:** `hook`, `push` negative with a hinder.
3. Each is announced by the existing `technique` event. Reuse effects from `howl` and `drain` in `render.js`.
4. Tests: each move fires within 20 seeded bouts, and enemies without an override behave exactly as before.
5. Compare the four enemies' win rate against a level-matched `sampleShade` before and after (60 bouts a style). Keep it within 5 points by tuning damage.

## Watch out for

- `tests/sim-identity.test.ts`: fighters with no `kit.alt` must give the same HASH.
- Idle hunt odds don't know about moves. They stay as they are, which is why the win rate must not move.
- Unblockable pulls into a second enemy hurt in 2v2; these enemies only appear 1v1.

## Done when

- Each move is seen and named in a watched hunt, the tests pass, and `docs/mechanics.md` and the Encyclopedia list the four moves.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch a hunt of each of the four enemies. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
