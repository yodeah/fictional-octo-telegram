---
title: Combos between second attacks
status: open
depends_on: []
priority: 2.9
tokens: 14k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** second attacks set up follow-ups: a hamstring, then a lunge into the slowed rival, called out as a combo.

## What happens now

Each weapon has a second attack (`techniques` in `data.js`), chosen by `altRules` in `sim.js` when the moment fits. What they cause is already there: `hinderedUntil` (Hamstring, Leg wrap, Leg sweep), `guardDownUntil` (Low stab, Shield-pinning throw), `stunnedUntil`, and interrupts. But `decide` doesn't look for them afterwards: the next
attack is an ordinary one at the usual pace.

## What to do

1. When an alt attack lands its effect, set `f.opening = { kind, foe, until: duel.time + 1.2 }` on the attacker (`slowed`, `guard`, `reeling`).
2. In `decide`, with an opening on the current rival in reach, attack at once, with `action.combo = true`: windup ×0.75, damage ×1.15, once per opening.
3. Where it fits, the follow-up is a set move: `slowed` steps in with a lunge, `guard` a heavy blow at the open side, `reeling` the weapon's main attack.
4. Emit `combo` with a name for the pair ("Hamstring · Lunge"). `render.js` prints it like `technique`, and the Fight Sim's log writes it.
5. Rated and unrated bouts both use it. Balance: `node tools/arena-balance.ts` must keep every weapon within 30–70% and the spread under 9 points.

## Watch out for

- Weapons without a setup (bow, crossbow, staff, greatsword) fall behind. Give shooters one: Snap shot, then a dash back.
- The identity HASH changes: run `node tools/hades-balance.js` and re-pin with a comment.
- Don't let two fighters chain each other for ever: an opening ends when its target dashes.
- Bouts get shorter; the median should stay above 18 s.

## Done when

- A combo lands in about two of three bouts with a weapon that has one, balance tests pass, and combos are listed in `docs/mechanics.md`.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Watch ten bouts. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
