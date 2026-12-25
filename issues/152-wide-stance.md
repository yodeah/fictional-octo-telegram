---
title: Use the wide fighting stance everywhere
status: done
depends_on: []
priority: 111
tokens: 8k
tags: [done]
source: tasks.md
---

**Pose review, 2026-12-25:** the whole pose group builds on this stance, so it comes right after [198](198-whole-arms-and-bare-body.md).

First of the fighter tasks in the [arena look plan](../docs/arena-look-plan.md), which has a picture of it on eight loadouts. The prototype simply turned `wide` on for
every melee weapon. Hands and forearms still need the tuning the prompt describes.

Follow the [arena review prompt](../tasks.md#152--use-the-wide-fighting-stance-everywhere) for every melee fighter.

**Done when:** Shades, rivals and hunt enemies fight from the wide stance with every melee weapon, with unchanged bout results.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `3e87fca`, pushed and live on `/idle/`.

- Every fighter holding a melee weapon fights from the wide stance: shades, rivals, hunt enemies and both Varros.
- Every melee weapon has its own guard (`guards` in `sprites.js`). The guard is held on idle, run, block and hurt,
  and blends out into a blow and back in on recovery, so it no longer snaps off when a fighter is hit or braces.
- Both hands stay within arm's reach and on two-handed grips, feet within leg's reach, the rear foot turns out,
  knees ride over the toes, lunges sink lower and smashed-down heads stop on the sand.
- A free hand leads in front, and bare hands come up into a brawler's guard.
- New Varro stays: it now differs from Original Varro only in the swept crest, so it is that crest choice.

**Try:** `npm run build && npm run preview` in `idle/`, then watch a Fight Sim bout, a hunt, and turn the figure on
the **Pack** screen.

**Checked:** `npm test` (318, including the sim identity hash; `sim.js` is untouched), `npm run typecheck`,
`npm run build`. Rendered sheets of the melee weapons at rest, run, windup, contact, recovery, block, hurt, dash,
stagger, fall, kick and bash from several facings, for the shade, champion and hunt-enemy bodies. In the preview: a
1v1 and a 2v2 bout to their ends, a new gladiator, a hunt and the Pack figure, at phone and desktop sizes. No console
errors from the game; the browser pane fails to register the service worker.

**Left unchecked:** a real phone, motion watched at full frame rate (judged from stills and timed steps), and the
Catacombs. Cut arcs, the guard's weapon height and strike poses follow in 199, 200 and 182. Seen from some angles the
far free hand reads high beside the head.
