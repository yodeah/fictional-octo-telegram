---
title: A cancelled order leaves the anvil
status: done
depends_on: []
priority: 25.0
tokens: 2k
tags: [done]
source: ideas.md
---
**Goal:** cancelling an order can't give the scrap back and still forge the gear.

## What happens now

With one order on the anvil, **Cancel** returns the scrap but the order stays. It goes on to deliver its pieces, so
the gear is free and the scrap can be used again, as often as wanted. Seen in the preview on 2026-12-24 with a
Bronze mace order: straight after Cancel the stored save had no order and the 4 scrap back, and 6 seconds later the
order was in the save again with the scrap still there.

`cancelForge()` in `idle/src/rules/trades.ts` deletes `shade.forge` when the queue empties. `act()` in
`idle/src/state/store.ts` runs the change on a copy and writes it back with `Object.assign()`, which never removes
a key, so the running game keeps the old queue and the next autosave writes it out.

## What to do

Make `act()` drop keys the change deleted, so no other action can hit the same thing. Check the other top-level
`delete`s reached through it.

## Done when

- Cancelling the only order empties the anvil, and it stays empty after a few seconds and after a reload.
- Cancelling one of two orders still works.
- A test covers a change that deletes a field.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).

## Result

Commit `3ded37a`, pushed and deployed (Pages run 51648047386). The live `/idle/` bundle is identical to the local build.

The cause was as described. Before the fix, cancelling a Bronze sword order returned 4 scrap and the sword still arrived.
`act()` now copies back with `copyShade()` (`idle/src/rules/shade.ts`), which drops deleted fields.

No other action had the fault. The only top-level field a change run by `act()` deletes is `shade.forge` in
`cancelForge()`. `forgeWork()` deletes it too, but during catch-up, straight on the running shade. The other `delete`s
in `idle/src/rules/` remove nested keys, which the copy replaces whole.

**Try:** `npm run build && npm run preview` in `idle/`. Start an order, **Cancel** it, wait past its time and reload:
the anvil stays cold. With two orders, cancel either one: the other carries on.

Checked at 375x812 and 1280x800: cancel the only order, the first of two and the second of two, swap then cancel,
reload, a new shade hunting, and a Fight Sim bout to the end, with no console errors. 316 tests and typecheck pass.

**Left unchecked:**
- A real phone, Safari and Firefox. The live page was not played, only its bundle compared.
- The browser's confirm box was answered by a script in the preview, so **Cancel** in that box was not tried.
- A save that already got its scrap back and kept the order is not repaired: that order can still finish, or be
  cancelled once more for a second refund.
