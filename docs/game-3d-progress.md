# Fights in 3D, in the real game: progress

The log of [game-3d-plan.md](game-3d-plan.md). Read this first when you pick the work up, and add to it at every step.

**Now:** steps 1 to 3 are done. The user allowed 3D hunts on 2027-01-01, **without a switch**, and said that the monsters' names and looks don't matter and that missing assets may now be
developed, reusing what is there.

**Next:** missing assets for the shade, so that more hunts leave 2D: weapons built from the pieces we have (mace and hammer heads, greatsword, falx, spear, staff, bow), then a woman's body.

**Open for the user:** the [iPhone check](game-3d-plan.md#before-stage-1-one-look-on-the-iphone). No frame rate from a real phone yet.

## Stage 1

- [x] 1 · Rusty sword in the showcase ([281](../issues/281-rusty-sword-look.md))
- [x] 2 · Sword without a shield ([282](../issues/282-sword-without-shield.md))
- [x] 3 · Hunts in 3D, for everybody ([283](../issues/283-hunts-in-3d.md))
- [ ] 4 · Goblins and skeletons as new enemies ([284](../issues/284-goblins-in-the-temple.md)): not needed for 3D any more, as they stand in for the enemies there are
- [ ] 5 · Wake with the rusty sword ([285](../issues/285-wake-with-a-rusty-sword.md)): until then the first kill, with bare hands, is in 2D

## Good to know

- **Finishes** are in `idle/public/engine/live-finish.js`: paint, metal and glow of the pieces in `METALS`, set on a private copy of the mesh. Places are measured from the hand, so the spots are the same with any shield and in any pose.
  A metal of the game is one more entry in `finishes` plus its colors. `finishFor` in `showcase-lineup.js` says which weapon may have which.
- A new script of the showcase goes into `showcase.html` **and** the lists in `tests/showcase-harness.ts`, and so does the id of every new control.
- **No shield:** the swordsman without one is `lone`, with the weapon `lonesword`, in `lists`, `reaches`, `HOLDS` and `men` of `showcase-ward.js`. His blows are the same objects as Varro's, so the lab changes both.
  Everything that asks who a fighter is must ask `fighterOf`, not `line[i].fighter`, which is only the folder of his model.
- `npm run typecheck` in the main checkout reports errors from stray copies such as `uniques.test 2.ts`. They are untracked and not ours. The commit hook checks a clean copy.
- `git fetch` stumbles over a broken local ref (`claude/blender-gladiator-v3 2`).

## Log

**2027-01-01 17:33 +0100 · Step 1, the rusty sword.** Chosen under **Blade** in the editor, saved as `finish` in the creator's record (older records read as clean).

- First tones were too dark against the sand, the second too close to bare skin. Cool grey iron under a deep orange reads at the normal camera at 1280 × 800 and 375 × 812, next to Varro's clean blade.
- Blade and Shield share a row in the editor, so Save still fits at 1280 × 800. On a phone the editor scrolls, as before.
- Four new tests: only blade, guard and pommel change; choosing, saving and restoring; damaged records; the same seed gives the same bout, clean or rusty.
- Played in the preview: the rusty sword against the goblin and Varro. The pane runs at 30 fps at most, at about 4 ms of work a picture, so it says nothing about real frame rates.

**2027-01-01 18:05 +0100 · Step 2, a sword without a shield.** "No shield" in the editor, for the sword only.

- No new clips: with the shield gone, Varro's own stance reads as a fist held out for balance. In both deaths the left hand lies on the sand. He wards with `brace:blade`, whichever way a blow comes.
- Twelve duels each, wins without a shield and with Varro's: goblin 12 and 12, Varro 2 and 7, Brutus 0 and 7, Kalypso 3 and 8, Astrid 3 and 11, Drusus 4 and 4, Cassius 7 and 6, Corvin 0 and 2. Not balanced, on purpose.
- Against the goblin he needs 10.6 s on average, so the timing for the hunts holds.
- 22 bouts of the named fighters and two of the custom one with a shield are the same as before, event by event.
- Watched frame by frame at 375 × 812: the blades cross where the sparks fly, and the goblin's sword is thrown off. Played to the end against the goblin, no errors.

**2027-01-01 19:49 +0100 · Step 3, hunts in 3D.** On for everybody; what is not in the plan:

- **A page of its own in a frame** instead of a renderer that changes its stage. The showcase's scripts rewrite the weapons table when they load, which would have changed Pit bouts and odds.
- **Every enemy has a stand-in** (`foes` in `idle/src/rules/figures.ts`), so only the shade decides: sword, rapier, khopesh, axe, flail, war maul and both crossbows are in 3D, on a man's body.
- An axe or a flail without a shield is still shown with its own round one. Only the sword can do without.
- Tested with real bouts: all 12 fighters at kills of 9 and 16 s, six weapon sets at 3, 4 and 12 s. He falls within .1 s of the kill.
- Looked at 375 × 812 and 1280 × 800, small and full screen, and with a watched 2D bout on top.
- **Not done:** loading only the motion of a rig whose body nobody sees. A first hunt against a goblin is about 5 MB. And still **no frame rate from a real phone**, so nothing new in performance.md.
