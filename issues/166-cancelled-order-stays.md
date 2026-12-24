---
title: A cancelled order leaves the anvil
status: in-progress
depends_on: []
priority: 25.0
tokens: 2k
tags: [open-issue, in-progress]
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
