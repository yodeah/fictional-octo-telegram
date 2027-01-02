# Fights in 3D, in the real game: progress

The log of [game-3d-plan.md](game-3d-plan.md). Read this first when you pick the work up, and add to it at every step.

**Now:** steps 1 to 3 are done. The user allowed 3D hunts on 2027-01-01, **without a switch**, and said that the monsters' names and looks don't matter and that missing assets may now be
developed, reusing what is there.

**Next:** round 1 of the [parallel plan](game-3d-parallel-plan.md), which has the rest in 16 packages for subagents. Packages 2 (plate) and 3 (Skull Gate) are merged. Slings (1) are being built, on the branch `solid/1`.

**Open for the user:** the [iPhone check](game-3d-plan.md#before-stage-1-one-look-on-the-iphone). No frame rate from a real phone yet.

## Stage 1

- [x] 1 · Rusty sword in the showcase ([281](../issues/281-rusty-sword-look.md))
- [x] 2 · Sword without a shield ([282](../issues/282-sword-without-shield.md))
- [x] 3 · Hunts in 3D, for everybody ([283](../issues/283-hunts-in-3d.md))
- [ ] 4 · Goblins and skeletons as new enemies ([284](../issues/284-goblins-in-the-temple.md)): not needed for 3D any more, as they stand in for the enemies there are
- [ ] 5 · Wake with the rusty sword ([285](../issues/285-wake-with-a-rusty-sword.md)): until then the first kill is a fist fight, in 3D too

## Good to know

- **Finishes** are in `idle/public/engine/live-finish.js`: paint, metal and glow of the pieces in `METALS`, set on a private copy of the mesh. Places are measured from the hand, so the spots are the same with any shield and in any pose.
  A metal of the game is one more entry in `finishes` plus its colors. `finishFor` in `showcase-lineup.js` says which weapon may have which.
- A new script of the showcase goes into `showcase.html` **and** the lists in `tests/showcase-harness.ts`, and so does the id of every new control.
- **No shield:** the swordsman without one is `lone`, with the weapon `lonesword`, in `lists`, `reaches`, `HOLDS` and `men` of `showcase-ward.js`. His blows are the same objects as Varro's, so the lab changes both.
  Everything that asks who a fighter is must ask `fighterOf`, not `line[i].fighter`, which is only the folder of his model.
- `npm run typecheck` in the main checkout reports errors from stray copies such as `uniques.test 2.ts`. They are untracked and not ours. The commit hook checks a clean copy.
- `git fetch` stumbles over a broken local ref (`claude/blender-gladiator-v3 2`).

- **Another weapon from what there is:** one entry in `recipes` of `idle/public/engine/live-forge.js`, its name in `FigureShape` and a line in `HELD`, both in `idle/src/rules/figures.ts`. `live-forge.test.ts` checks
  every recipe by itself. A piece of metal that is new there needs its brightness in `METALS` of `live-creator.js`, or the tier's color does not show.
- **A new fighter that only the creator's figure uses** is the archer: moves in `bow.cjs`, a line in `makers` and `solid` of `clips.cjs`, things in `bow.py`, `KITS` with `bare: True` (the rig is saved without a body),
  `OUTFITS`, `SETS`, then `lists`, `reaches`, `HOLDS` and `men` in the engine, and `HELD`. Not in `modelled`, or he joins the showcase's line-ups.
- **Changed blows need only the rig:** `python3 tools/gladiator/live.py fists`, 23 s. The three bodies on it (`creator.py`) only change with the guard or the things he wears.
- **Does a punch touch?** Measure from the fist to the face as it was drawn just *before* the hit: in the picture of the hit his head is already on its way back. `live-fists.test.ts` does.
- **Check the knees before Blender runs.** `live-limbs.test.ts` refuses a knee whose halves turn away from each other. A stance with the hips far round needs `open` and `rearKnee` to match, and maybe a kick of its own.
- **Another rig for the creator's bodies:** add it to `SETS` in `tools/gladiator/creator.py` and run only that one for all three, `… --python tools/gladiator/creator.py -- knight woman-knight between-knight`. Under half a minute each.
- **Another body:** an entry in `BUILDS` there, and its name for `body` in `idle/src/rules/figures.ts`. `live-bodies.test.ts` holds each against the man's.
- **Two previews on one port:** `localhost` may lead to another checkout's server, as one listens on `127.0.0.1` and the other on `[::1]`. Open the address of yours.
- **An arena for another zone:** bake it with `arena.py` into a folder of its own in `sprites/arena/`, its small version at most 1 MB. Then an entry in `ARENAS` of `showcase-arena.js` (`folder`, what it `shares`, `far`, `headroom`, and
  under `hunt` what is different from close by), its name in `HuntArena` and the zone in `arenas` of `figures.ts`, and the lists in `live-arena.test.ts`. Falls, shader and fires of Skull Gate still hang on a `skull` flag in `showcase-arena.js` and `showcase-ground.js`.
- **The next garment:** (1) `tools/gladiator/garment_NAME.py` after `garment_plate.py`: `TAKES` (what it replaces), `BUDGET`, `BRIGHT`, `UNDER` (bands of the body to sink and darken; `bare` only sinks), `UNDER_PAINT`, and `parts(s, fields)`, which
  answers with `(slot, Part, hang)`. `hang` is `trunk`, `skin`, a bone or `{bone: share}`; hard plates hang on one bone. (2) Bake under the Blender lock, half a minute a body: `Blender --background --factory-startup --python-exit-code 1 --python tools/gladiator/garment.py -- NAME`.
  (3) Its item type into `GARMENTS` in `figures.ts`. `live-garment.js` stays as it is, and a new rig needs nothing. (4) Look at raised arms, leaning back and both deaths first.
- **A helmet as a garment:** `TAKES = ('head',)`, slot and `hang` `head`. `garmentsOf` in `figures.ts` only reads the armor so far, so add `equip.head`. Nothing that swings, such as a robe, has been tried.
- **A test shade loses what it is too weak for:** armor above its Defence comes off when the save is loaded, and then no garment shows. Raise its stats first.
- **Looking at blows in a fast loop:** poses pass into each other by `performance.now()`. Move that along with the bout, or everybody seems to stand in his guard as he hits.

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

**2027-01-01 20:05 +0100 · Weapons from the pieces there are.** Every weapon but bows and the sling now has a figure in the hunts.

- **Two bodies from Blender:** the creator's figure on Corvin's rig (greatsword) and on Isidor's (staff and magic), about 1 MB each before compression. Neither wears threads the rag could hang on, so it goes with the hips
  and thighs alone.
- **Nine shapes without a download of their own:** rapier, khopesh, katar, war hammer, mace, falx, spear, trident, glaive. They fetch the packs they borrow from.
- **Metals:** the eight tiers have a color each (`metals` in `figures.ts`).
- Two-handed weapons show no shield, also if the shade has one with its spear. Spears strike with Corvin's moves, so they cut more than a spear should.
- Tested: all recipes as models, and real hunts with eight sets at kills of 3, 4 and 12 s. Looked at the contact of spear, trident, glaive and mace, frame by frame.
- **Not done:** these weapons are not in the showcase's editor.

**2027-01-01 21:02 +0100 · Bows.** The Repeating bow, the longbow and every named bow now have a figure in the hunts.

- **Moves of his own:** full draw, quick half draw, dagger, shove, the stave backhanded, kick, and the shared reactions. The arrow stays on the string while the dagger is out.
- **No drawing up close,** as the user asked: with somebody next to him, striking at him from near, or within 1.2 s of a hit from there, he uses only the close moves, and gives up a draw he had begun.
- **Arrows leave from the bow's height** and come down to the chest. Cassius's bolts fly as before.
- The rig is about 350 KB, as it holds no body nobody sees. The body on it is 1 MB, as for the others.
- Against the named fighters of the showcase he loses. Not balanced, and in a hunt it does not matter.
- **Not done:** he is not in the showcase's editor.

**2027-01-01 23:15 +0100 · Women and nonbinary shades.** Gender does not send anybody back to 2D any more.

- **Two more bodies on all nine rigs:** `woman-RIG` and `between-RIG`. The second is the exact middle of the two others, whose meshes are the same point for point, as the plan asked.
- They use the man's clips, weapons, hair and clothes. Linen is always bound round the chest, under whatever else they wear.
- Weapons from other pieces and borrowed shields come from the packs of the same body (`body` in `live-forge.js` and `live-shield.js`), so nobody fetches two bodies.
- 18 packs of about 1 MB before compression. A hunt fetches one, two or three of them, as before.
- Brows thinner than the face's mesh break into spots. `.018` is the thinnest that holds.
- **Not done:** the showcase's editor still has the man's body only.

**2027-01-02 08:54 +0100 · Reconnect during a live hunt.** A hunt that fell back while fetching its frame or models retries on reconnect. An unavailable WebGL device still uses the fallback for the visit.

- Played a sword hunt as a woman in Chrome at 1280 × 800 and 375 × 812. Reconnected with the hunt page missing on desktop and the fighter missing on mobile. Both switched back to 3D and reopened offline from cache.
- The arena has separate small and large textures. An offline visit still needs the versions requested by the frame at startup.

**2027-01-02 17:47 +0100 · Bare hands.** A shade without a weapon boxes, in all three bodies. That is the first kill of the game.

- **Moves of his own:** jab, cross, hook, body shot, uppercut, overhand, kick, and the shared reactions. Linen on both hands.
- **Punches find the face.** Blows are drawn for a man in his guard, and a fist has no blade to make up for one who rears back. It follows the head as last seen: 6 punches in 171 miss it by more than a hand, where it used to be 23 in 178.
- **Flash and blood at the jaw or the ribs,** not at the belt. Weapons are as they were; `lands` in `lists` would do the same for them.
- A shield worn with bare hands is not shown, as with two-handed weapons.
- Against the named fighters he beats the goblin and the skeleton only. Not balanced, and in a hunt it does not matter.
- **Not done:** he is not in the showcase's editor.

**2027-01-02 20:55 +0100 · Package 3, the Molten Forge at Skull Gate.** Each zone names its arena. Temple and garden keep the lava arena until they have their own.

- **From as close as a hunt is,** the gate needed four changes, in hunts only: the camera 12% farther off on wide screens, a little more above the ring, 42% of the light of the floor's inscription (at 60% it drowned the red ring and the blood), and a rail and
  fires in front that fade for whoever stands behind them.
- Only the arena that is needed is fetched, .95 MB in the small version. It has a canvas of its own and is given back once somebody hunts elsewhere, so a change while one is loading ends in the right place.
- The showcase's ground is the same as before, pixel for pixel, in both arenas. The same seed gives the same hunt bout in both.
- **Left:** a fire in the corner can cover part of a name. The red `lesser` is the hardest to see before the lava.
- **Not done:** no real phone, Safari or Firefox.

**2027-01-02 21:26 +0100 · Package 2, plate looks like plate.** The first garment in a file of its own, made once on the swordsman's rig and fitted to all the others bone by bone as it loads.

- **Three files,** one for each body, about 120 KB each (58 KB compressed) and 5,400 triangles in place of the leather's 6,500. Only a shade in plate fetches one. If it is missing, he wears the leather.
- **The skin below is sunk and painted dark,** so a gap at the waist or shoulder shows a dark coat. In 12,798 pictures of every pose no skin came through on trunk or forearm.
- The first draft was sent back: iron looked like a silver shirt and bronze like bare skin. Ridges, rolled edges and darker seams fixed both.
- Looked at in hunts at 375 × 812 and 1280 × 800: all eight metals, all three bodies, sword, axe, spear, mace, greatsword, longbow, staff and fists, with and without a helmet, in both arenas. 28 bouts of the named fighters are the same as before.
- **Left:** a tear in the creator's own arm skin at the armpit in a few poses, and the archer's forearm passes through his belly. Both were there before, in leather too.
- **Not done:** no real phone, and no frame rate measured.
