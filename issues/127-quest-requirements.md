---
title: List all deliveries in the Encyclopedia
status: done
depends_on: []
priority: 10.0
tokens: 3k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#127--list-all-deliveries-in-the-encyclopedia) for Encyclopedia and Quest Journal. Every errand lists searchable delivery requirements.

## Result

Commit `0b454f1`, pushed and live on `/idle/` (Pages run 51623517970; the live script is the local build).

Each of the 14 errands in the Encyclopedia now shows its ranks and day gate, every delivery with its quantity, the obols and
the reward, built from `rules/errands.ts`. Item names are searchable. The Quest Journal is unchanged.

**Try:** `npm run build && npm run preview` in `idle/`, open **Encyclopedia** and search for **Sapphire**, **falx** or
**The Second Anvil**.

**Checked:** typecheck, 295 tests, build. In the preview at 375×812: search by all 14 titles and every delivery name, all 14
entries against their journal cards (on a test save with the trades unlocked), a new shade, a hunt and a Fight Sim bout to
the end. At 1280×800: a search for **falx** and the layout of the full list. No horizontal overflow or console errors.

**Unchecked:** a real phone, offline loading, and the new entries have no unit test.
