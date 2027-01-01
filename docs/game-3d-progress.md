# Fights in 3D, in the real game: progress

The log of [game-3d-plan.md](game-3d-plan.md). Read this first when you pick the work up, and add to it at every step.

**Now:** step 1 is done. Nothing is half finished.

**Next:** step 2, a sword without a shield ([282](../issues/282-sword-without-shield.md)). It touches only the showcase, so it can start right away. Steps 3 to 5 need the user's word first.

**Open for the user:** the [iPhone check](game-3d-plan.md#before-stage-1-one-look-on-the-iphone). No frame rate from a real phone yet.

## Stage 1

- [x] 1 · Rusty sword in the showcase ([281](../issues/281-rusty-sword-look.md))
- [ ] 2 · Sword without a shield ([282](../issues/282-sword-without-shield.md))
- [ ] 3 · Hunts in 3D, behind a switch ([283](../issues/283-hunts-in-3d.md)), on hold until the user allows 3D fighters in the game
- [ ] 4 · Goblins and skeletons ([284](../issues/284-goblins-in-the-temple.md)), on hold with 3
- [ ] 5 · Wake with the rusty sword ([285](../issues/285-wake-with-a-rusty-sword.md)), on hold with 3

## Good to know

- **Finishes** are in `idle/public/engine/live-finish.js`: paint, metal and glow of the pieces in `METALS`, set on a private copy of the mesh. Places are measured from the hand, so the spots are the same with any shield and in any pose.
  A metal of the game is one more entry in `finishes` plus its colors. `finishFor` in `showcase-lineup.js` says which weapon may have which.
- A new script of the showcase goes into `showcase.html` **and** the lists in `tests/showcase-harness.ts`, and so does the id of every new control.
- For step 2: `shieldFor` gives a weapon its own shield whenever the one asked for is unknown, `isShield` in `live-shield.js` names the shield's pieces, blows `with: 'scutum'` in `showcase-attacks.js` need one,
  and `men.gladius` in `showcase-ward.js` wards with the blade only while the shield is away (`spare`).
- `npm run typecheck` in the main checkout reports errors from stray copies such as `uniques.test 2.ts`. They are untracked and not ours. The commit hook checks a clean copy.
- `git fetch` stumbles over a broken local ref (`claude/blender-gladiator-v3 2`).

## Log

**2027-01-01 17:33 +0100 · Step 1, the rusty sword.** Chosen under **Blade** in the editor, saved as `finish` in the creator's record (older records read as clean).

- First tones were too dark against the sand, the second too close to bare skin. Cool grey iron under a deep orange reads at the normal camera at 1280 × 800 and 375 × 812, next to Varro's clean blade.
- Blade and Shield share a row in the editor, so Save still fits at 1280 × 800. On a phone the editor scrolls, as before.
- Four new tests: only blade, guard and pommel change; choosing, saving and restoring; damaged records; the same seed gives the same bout, clean or rusty.
- Played in the preview: the rusty sword against the goblin and Varro. The pane runs at 30 fps at most, at about 4 ms of work a picture, so it says nothing about real frame rates.
