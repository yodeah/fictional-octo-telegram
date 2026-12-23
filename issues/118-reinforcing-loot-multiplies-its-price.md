---
title: Reinforcing loot no longer multiplies what it sells for
status: done
depends_on: [106]
priority: 7.5
tokens: 4k
tags: [done]
source: ideas.md
---
**Goal:** reinforcing is for hitting harder, not for turning cheap scrap into obols.

## What happens now

Found 2026-12-23 while doing issue 106. `value()` in `idle/src/rules/gear.ts` adds 25% to a weapon's price per
reinforcing level, and looted weapons sell at 40% of it. A looted Lantern-gold sword pays 11,972 obols; at +8 (safe at
Smithing 8) it pays 35,916, for 72 flakes that sell raw for about 230. Forged weapons are not affected: `forgedPrice` in
`trades.ts` counts only the scrap. `tools/pacing.js` never reinforces, so it doesn't show this.

## What to do

Price the sale of a reinforced or enchanted weapon as the plain weapon plus about 1.5 times the raw value of the scrap
reinforcing took. Keep `value()` as it is wherever it is not a sale. Update `docs/mechanics.md` and the Encyclopedia.

## Done when

A test shows that reinforcing a looted weapon raises its sale price by no more than 1.5 times the scrap's raw sale value.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` with no console errors. Then follow
the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this idea's row from
[ideas.md](../ideas.md).

## Result

Commit `a83dcb9`, pushed and deployed to Pages (run 51414690385); the live `/idle/` page serves the new build.

A reinforced weapon now sells for the plain weapon's price plus 1.5 times the raw value of the scrap reinforcing took:
a looted Lantern-gold sword pays 11,972 plain and 12,319 at +8. An enchantment adds nothing to the sale. Reinforced or
enchanted weapons already in a save sell at the new price. Forged gear and `value()` are unchanged.

**Try:** `npm run build && npm run preview` in `idle/`, reinforce a looted weapon in Workshop, then open it in Pack and
compare its Sell value with a plain one of the same metal.

**Checked:** `npm test` (274 pass), typecheck, build, and in the preview a new shade, a hunt, the +8 sale value at phone
and desktop sizes, the Encyclopedia entry and a 2v2 Fight Sim bout to the end.

**Unchecked:** nothing on a real phone. In the built-in browser the service worker failed to register ("An unknown error
occurred when fetching the script"), the only console error seen. `sw.js` builds with valid syntax and is served, and
this change does not touch it, but offline install was not verified.
