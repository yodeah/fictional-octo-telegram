---
title: Three deeds a day
status: open
depends_on: []
priority: 4.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a reason to open a different part of the game each day.

Related but separate: issue 37 (login gift) rewards showing up; this rewards playing.

## What happens now

The best hunt is one tap and then nothing is asked of the player. The Pit, Gloam, Catacombs and Workshop have nothing that
belongs to today.

## What to do

1. **Rules** in a new `idle/src/rules/deeds.ts`. Each UTC day draws three deeds, one from each group, from
   `hash(`${seed}:deeds:${day}`)`. Offer only what the shade has opened:
   - Hunt: N kills; N kills in a named location.
   - Arena: win a Gloam attack; clear a Catacombs dungeon or pass N rooms; watch or back a Pit bout.
   - Trade: gain N Mining, Fishing, Cooking or Smithing XP; finish a Slayer task.
   With a group empty, draw a second from Hunt.
2. **Progress without hooks.** The save already has lifetime counters: `kills`, `pk.won`, `pit.bouts`, `catacombs`,
   `miningXp` and the other trades' XP, `slayerXp`. When the day's deeds are drawn, store the counter's value as the start, and
   progress is the difference. Save `shade.deeds = { day, list: [{ id, goal, from, claimed }], bonus }`. Add a counter only where
   none exists (location kills, rooms passed).
3. **Size.** Each deed takes an attentive player 10 to 40 minutes of open or idle time. Scale hunting with `killsPerHour`.
4. **Pay.** A deed pays obols worth about 20 minutes of the current best hunt. All three pay soul essence, 2 plus one per 25
   levels, and every seventh full day a gem. Pay no XP.
5. **Screen.** A "Today's deeds" card on Hunt under What next: three lines with progress, a Claim button each, a link to the
   screen it happens on, and the time to the next draw. A finished, unclaimed deed counts for the "!" on Hunt (`seen.ts`).

## Watch out for

- Claim through `game.act`, once. A new day drops unfinished deeds without a penalty or a guilt-tripping message; a finished but
  unclaimed one is paid when the day changes.
- Time away: work the kills done before midnight out of the older day only if it is simple. Otherwise count them for the new
  day and write that in `docs/mechanics.md`.
- A clock moved back must not draw or pay twice.
- A new shade sees no deeds until the first Crossing step is claimed.

## Done when

- Three deeds appear, always doable at the shade's level, and the same after a reload.
- Finishing, claiming, the bonus and the change of day work.
- `node tools/pacing.js` for the attentive blade shows under 5% more obols on day 14, counting the deeds as done.
- Tests cover drawing for a new, a mid and a late shade, claiming twice, the change of day and the clock moved back.
- `docs/mechanics.md` and the Encyclopedia describe them.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Claim one deed on a phone and one on desktop. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
