# A new gladiator for the 3D showcase

Open [the showcase](https://yodeah.github.io/fictional-octo-telegram/idle/showcase.html?view=3d), choose **Fighters**, then **Create fighter**. A new gladiator stands barefoot on the sand, bald and empty-handed. The only garment is a short, torn cloth wrapped around the hips. Turn the fighter to see the back, give them a name, dress them, choose a weapon and watch them fight.

The first playable version ends at step 3. Skin color comes in step 4, hairstyles and hair color in step 5. The initial choices below are proposed starting points.

## Implementation and progress

**2026-12-31 · Started on `codex/showcase-creator` from `b7334f7`.** Steps 1–3 are one release. Work in the isolated checkout at `work/creator-3d`. Check off work as it passes, add dated notes for decisions and results, and update the issue queue at each handoff.

**13:14 · First playable build.** The neutral figure and all six weapon sets load in the editor. The saved sword fighter joined Varro in 3D at 375 × 812 and 1280 × 800. The first turntable review showed a loose hem on the axe lunge and a low vest neckline. The next export tightens the waist binding and raises the vest. The automated combinations and seeded fights are next.

**13:19 · Integration.** The rag now follows the thighs and waist with the hem free to swing. The clothing layers have independent shading. The mesh checks passed for all 112 combinations, and six seed-11 duels against Varro matched the original event sequence, damage and winner. Next are the final visual checks, full suite and merge.

**16:17 · Preview.** Checked the bare and armed figures, portrait, reload, picker and controls in Chrome at 375 × 812 and 1280 × 800. The 1024 × 740 team bout with the custom axe fighter and Kalypso against Brutus and Varro finished at 36.92 s. Checked the slow-motion control and the hammer preview. In a short 24-frame sample on Apple M1 with Metal, the original lineup ran at 62 fps and the custom lineup at 61 fps. The first software-rendered run timed out at 1 fps. Created a shade, started a hunt and finished a Fight Sim bout.

**16:19 · Release checks.** All 1,108 tests passed with local server access. The first run stalled in the capture tests when the local server was restricted. Lint, typecheck and build passed. The next steps are the commit hook, merge and live check.

**16:33 · Steps 1–3 complete.** The creator is on `codex/showcase-creator` at `1ed4e78`, based on Corvin's update `20e411b`. The hook covered all 279 changed JavaScript and TypeScript lines. The integrated build passed 1,115 tests, typecheck and build. In the 375 × 812 preview, Nero with sword and dagger beat Corvin in 36.83 s. The next planned work is the skin editor in [275](../issues/275-creator-skin.md), then hair in [276](../issues/276-creator-hair.md).

**16:50 · Steps 4–5 started on `codex/creator-appearance` from `5e66428`.** The previous release is live. This branch adds six skin tones, three hairstyles alongside bald, and five hair colors. First fit the new pieces and mark the face paint in Blender, then connect the editor and verify the same choices in the arena.

**First appearance preview.** The creator now reads the old v1 record and saves three optional choices. The first seven exports loaded in Chrome. At 375 × 812 and 1280 × 800 the swatches and helmet controls fitted the screen, and a silver braid returned after a reload and helmet removal. The next export refines the hairline and highlights. A short-phone layout keeps the figure visible while the controls scroll.

**17:02 · Appearance checks.** The revised hairline, strand highlights and braid are in all seven model packs. Checked all six skin tones and five hair colors in the creator, and reviewed the three styles from the front and back and through contact and recovery on every weapon rig. The 320 × 640 preview scrolls with the figure held at the top. The tests cover the original v1 record, invalid choices, saving a helmet over a braid, revealing it again, and the paint and triangle ranges. Next are the full checks and live deployment.

**17:06 · Release checks.** All 1,119 tests, lint, typecheck and build passed. A mobile preview with Umber skin and a silver braid on the blue team beat Brutus in 53.5 s. Checked the full-speed and slow-motion views, a new shade, a hunt and a finished Fight Sim bout. The preview reported no console errors.

**17:12 · Steps 4–5 complete.** Pushed `5634d35` on `codex/creator-appearance`. The repository hook passed all 1,119 tests and covered all 85 changed JavaScript lines. Issues 275 and 276 are closed. The final check is the Pages deployment after merging into `main`.

Rebuild the figure and all six sets from the root after a rig or gear change.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/gladiator/creator.py
```

### 1 · A fresh fighter

- [x] Build a neutral pose with relaxed arms, a bare scalp, distinct facial features and bare feet. Fit an uneven, tied wrap over the hips.
- [x] Export the neutral model and name the body, rag and clothing ranges. Identify skin and preserve the original paint for later tinting.
- [x] Give the picker a **Create fighter** entry and an editor with a live turntable, drag and keyboard rotation, name, reset, save and cancel.
- [x] Store one versioned record separately from the game. Validate on read and write, handle storage failure and restore a portrait after reload.
- [x] Check the empty-handed fighter from front, back and sides. Exercise cancellation, reset, failed loads and private browsing.

### 2 · Weapons and motion

- [x] Fit the same figure to Varro's rig and carry the sword and shield on their original bones. Use the existing motion directly.
- [x] Bind the rag to the waist, then check the first duel for grip, contact, feet, coverage and recovery.
- [x] Add hammer, axe, blades, flail and crossbow. Check the chain, shield, bowstring, dagger, quiver and bolts in motion.
- [x] Select an entire set or empty hands. Play a move on demand. Keep a complete preview while loading and discard stale selections.
- [x] Place a saved custom fighter on either team. Resolve the combat profile for the chosen set, display the name and portrait, and use 3D throughout.
- [x] Test all sets against the original data and seeded bouts. Check a mirror match, a team fight, switching equipment and returning to empty hands.

### 3 · Clothing

- [x] Fit a leather vest, paired bracers, sandals and an open helmet. Make each a removable layer on every rig.
- [x] Keep clothes and weapons independent through changes, reload, reset, portrait and bout. Retain the rag underneath.
- [x] Check all combinations for valid geometry, weights and bounds. Check raised knees, wrists, shoulders, head and feet in motion.
- [x] Bound the number of assembled models in memory and release their graphics buffers. Check fast swaps and a four-fighter bout.
- [x] Run the full tests, typecheck, build and preview. Check desktop and phone layouts, the game start, hunt and a completed Fight Sim bout. Record results here.
- [x] Merge the checked branch into main, push and verify the live 3D page. Mark 272–274 done and refresh the queue.

### 4 · Skin tone

- [x] Preserve the starting tone as the default. Add five more tones, with names and accessible swatches. Keep the saved v1 record readable when the new fields are absent.
- [x] Protect the brows, eyes and lips, keep the shading and scars, and apply the same tint to the face, hands and feet. Keep equipment and team colors independent.
- [x] Check the six tones with clothing, in portraits, on both teams and after a reload.

### 5 · Hair and hair color

- [x] Fit cropped, tied and braided styles to the scalp, with bald as the default. Bind the braid to the head and upper spine with a share of the existing hair motion where available.
- [x] Choose black, brown, auburn, blond or silver. Keep the strands' highlights. Hide hair under a helmet, preserve both choices and restore them on removal.
- [x] Check every rig with the new styles in idle, attack and recovery. Test saving, cancelling, reset, invalid data, rapid choices and older records.
- [x] Check touch, keyboard and layout at 375 × 812 and desktop size. Run the full repository checks and the game preview.
- [ ] Merge the branch and verify the live page.

| Step | What you can do | Issue |
| --- | --- | --- |
| 1 | Create, turn, name and save a fighter wearing only the rag | [272](../issues/272-bare-gladiator.md) |
| 2 | Pick a weapon set, preview its moves and fight | [273](../issues/273-creator-weapons.md) |
| 3 | Add and remove clothing independently of the weapon | [274](../issues/274-creator-clothes.md) |
| 4 | Choose a skin tone | [275](../issues/275-creator-skin.md) |
| 5 | Choose a hairstyle and hair color | [276](../issues/276-creator-hair.md) |

## 1. Start with the body

Give the team picker one **Custom fighter** slot alongside the existing roster. Open it for editing between bouts. Use the same live model and lighting for the preview and the arena. Show the whole figure, including the feet. Drag or use left and right buttons to turn. **Save** returns to the picker, **Cancel** restores the last saved look and **Start over** resets the draft to the rag. Show the saved name and a portrait on the card.

Build one new athletic figure in Blender using [person.py](../tools/gladiator/person.py) and the open stance in [live.py](../tools/gladiator/live.py). Give it its own face, a complete scalp, bare hands and feet, and a relaxed empty-handed stance. Check for painted gloves, boots and armor shadows. Use a short wrap with a frayed hem, a small knot and enough overlap to cover the hips from every side. Fit it to the existing waist cloth motion in [live_kit.py](../tools/gladiator/live_kit.py). Check coverage during a deep crouch, a leap and a fall.

Keep the body, rag, clothes, hair and held objects as separate pieces. Export the rest transforms, piece ranges, bone names and cloth bindings needed to fit them together. Mark skin and hair paint at the source for later use. The first screen needs only a name and a turnable preview. Use a neutral pose with empty hands until a weapon is chosen.

Save one versioned record in showcase local storage. Start with a name and empty equipment choices. Add optional appearance fields as those controls arrive. Validate each choice against the available pieces. A missing or retired item falls back to the bare slot. Older records open with the original skin and a bald head. If storage fails, keep the draft in memory and report the save failure.

**Ready when** a fresh fighter can be inspected from every angle, saved, reopened after a reload and reset to the short rag. The empty hands, feet and scalp are visible in the preview.

## 2. Let the weapon choose the moves

Start with Varro's sword and tall shield. Prove one full duel before adding the other five sets. Each set includes everything needed for its existing moves, including a shield, spare blade or ammunition where the fighter uses one.

| Weapon set | Original fighter | Motion source |
| --- | --- | --- |
| Sword and tall shield | Varro | `gladius` |
| War hammer | Brutus | `maul` |
| Axe and round shield | Astrid | `axe` |
| Sword and dagger | Kalypso | `blades` |
| Flail and round shield | Drusus | `flail` |
| Heavy crossbow | Cassius | `arbalest` |

**Empty hands** removes the entire set and returns to the neutral preview. Allow saving and dressing in this state. For a bout, show **Choose a weapon** until a complete set is equipped. This keeps the first release within the existing combat styles. A separate unarmed fighting style would need its own attacks and contact checks.

Use the selected fighter's rig as the target. Build the new figure directly on each rig's rest joints in Blender, using the same body and face for every set. Fit the rag to the waist and thigh bones and the target waist net, including the crossbow's split cloth. Keep the donor's weapon geometry, hand transforms, chain, bowstring, clips, joints, edges and contact marks together. Export each set with room for all its clothing. The browser shares the original motion and selects the visible triangles.

Give the custom slot its own identity in [showcase-lineup.js](../idle/public/engine/showcase-lineup.js). Resolve the chosen set's combat profile at bout start, including attacks, reach, shield, wards, pace and health. Check every lookup that uses the fighter key, especially [showcase-moves.js](../idle/public/engine/showcase-moves.js) and [showcase-shield.js](../idle/public/engine/showcase-shield.js). Keep the selected appearance on the live model through the whole bout, including afterimages and the fallen pose.

Add **Try move** to play an existing strike in the preview. **Fight** takes the saved fighter into the selected teams. Test a duel against the original weapon owner so both can appear together with distinct bodies and names.

**Ready when** all six sets can finish a bout. At the same seed and moment as the original, compare windup, contact, recovery and defeat. Check hand grip, planted feet, blade and shield contact, flail swing, crossbow reload and the point where blood or sparks start. Compare event times, damage and winner with the donor profile.

## 3. Dress the same fighter

Offer **Torso**, **Arms**, **Feet** and **Headgear** with an empty choice in every row. Start with a leather vest, bracers, sandals and an open helmet. Fit pieces from the original gladiators to the new body in Blender. Keep the short rag under the outfit. Each piece must work alone and with the others.

Use the same assembly for preview, portrait and bout. Changing clothes keeps the weapon and the face. Changing weapons keeps the clothes. Check the wrists against grips, the shoulders during overhead blows, the hem against raised knees and the helmet against the ears. When a piece needs a different fit, correct its mesh or weights before offering the combination.

Keep the last complete preview visible while a new choice loads. Only display the latest selection. Reuse shared motion data and release unused meshes and graphics buffers when the cache fills.

**Ready when** a player can save a clothed fighter, switch from sword to hammer, reload, fight and then remove everything down to the original rag. Compare the same seeded bout in the rag and in full clothing.

## 4. Add skin color

The **Skin** row offers Ivory, Sand, Bronze, Copper, Umber and Ebony. Bronze is the starting tone. Preview each choice immediately on the same body. Use the skin paint marked in step 1 to preserve shading, lips, brows, eyes and scars. Keep team dye on its existing materials. Apply the tone to the portrait and both sides of the arena.

**Ready when** every tone reads on the face, hands and feet under the lava light, with consistent color across the neck and wrists. Check the saved choice after a reload and after changing clothes and weapon.

## 5. Add hairstyles and hair color

Add **Hair** with bald, cropped, tied back and braided options. Fit each style to the same scalp. Short hair follows the head. For longer styles, reuse the existing hair and braid motion where available and fit the strands to the head and upper spine on the other rigs. Check turns, overhead swings and falls with a cloak or collar in the way.

The hair colors are Black, Brown, Auburn, Blond and Silver. Brown is the starting color. Tint the strands while retaining highlights. Hide the color row when bald. Tuck the hair inside a helmet. Removing the helmet restores the chosen style and color.

**Ready when** a player can save a braid, change its color, put on a helmet, fight and take the helmet off to see the same braid. Check that the hair clears the face and weapon and that the portrait matches.

## Checks for each release

- Use the [3D showcase](showcase-plan.md#direction-real-time-3d) at 375 × 812 and desktop size. Check touch, keyboard, labels, 44 px tap targets, scrolling, clipping and console errors. Judge motion at the normal fight camera, full speed and 0.5×.
- Exercise the new choices through the picker, preview and saved record. Test invalid data, rapid changes and reset. For assembled models, check finite positions, valid bone and triangle indices, weights totaling 255 and fewer than 65,536 vertices. Compare frame rate and memory with the original lineup in a four-fighter bout.
- Follow the [architecture and testing guidelines](architecture-guidelines.md). Run the repository checks and preview for each playable change. Update the architecture and showcase notes with the actual behavior. Keep the creator and its storage within the showcase.
