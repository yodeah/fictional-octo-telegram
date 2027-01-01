# Fights in 3D, in the real game: progress

The log of [game-3d-plan.md](game-3d-plan.md). Read this first when you pick the work up, and add to it at every step.

**Now:** steps 1 and 2 are done. Nothing is half finished.

**Next:** step 3, hunts in 3D ([283](../issues/283-hunts-in-3d.md)). Don't start it yet: steps 3 to 5 put the 3D fighters into the game, and AGENTS.md says to wait until the user says so. They have not said so yet.

**Open for the user:** the [iPhone check](game-3d-plan.md#before-stage-1-one-look-on-the-iphone). No frame rate from a real phone yet.

## Stage 1

- [x] 1 · Rusty sword in the showcase ([281](../issues/281-rusty-sword-look.md))
- [x] 2 · Sword without a shield ([282](../issues/282-sword-without-shield.md))
- [ ] 3 · Hunts in 3D, behind a switch ([283](../issues/283-hunts-in-3d.md)), on hold until the user allows 3D fighters in the game
- [ ] 4 · Goblins and skeletons ([284](../issues/284-goblins-in-the-temple.md)), on hold with 3
- [ ] 5 · Wake with the rusty sword ([285](../issues/285-wake-with-a-rusty-sword.md)), on hold with 3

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
