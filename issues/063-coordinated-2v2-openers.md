---
title: Coordinated 2v2 openers
status: open
depends_on: []
priority: 1.5
tokens: 20k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** in 2v2, partners work together: one draws the blow, the other comes in from behind.

## What happens now

In `sim.js`, `pickTarget` gives each fighter some team sense (finish the wounded, help a shooter), and `steer` keeps partners from bunching (`alliesOf`). Nobody plans together. Measured over 60 bouts at level 40 with mixed paths, 8.7% of damaging hits in 2v2 come from behind; rear hits are always critical.

## What to do

1. A plan per team, renewed every 2–3 s in `step` before the fighters act: `duel.plans[team] = { kind, bait, striker, foe, until }`, for two living partners against at least one foe.
2. **Bait and flank:** when both partners could reach the same foe. The bait faces the foe at the edge of its reach, prefers blocking and short jabs, and doesn't dash away. The striker circles to more than 120° behind it at 2.5–3.5 units, then dashes in when the foe starts a windup at the bait.
3. **Cover:** a blade stands between a shooting or casting partner and the nearest enemy blade.
4. Implement it as weights in `steer` (a target point), `pickTarget` (the shared foe) and `decide` (the striker waits). No new movement code.
5. A small sign when it works: "FLANKED" on the first rear hit of a plan.
6. Measure: rear hits up to 14–18% of hits, bout length within 15% of now, and no draws.

## Watch out for

- 1v1 must not change at all: plans exist only with two living partners. The identity HASH covers 2v2 as well, so it changes once; run `node tools/hades-balance.js` and re-pin.
- Both sides use it, so ladder odds stay fair; check that no path (blade, bow, staff) gains more than 5 points in mixed teams.
- The striker must give up after `until`, or two teams circle for ever.

## Done when

- The measured numbers are in this issue, and in three watched 2v2 bouts a planned flank can be seen.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch five 2v2 bouts in the Fight Sim. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
