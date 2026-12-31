# A new gladiator for the 3D showcase

Open [the showcase](https://yodeah.github.io/fictional-octo-telegram/idle/showcase.html?view=3d), choose **Fighters**, then **Create fighter**. A new gladiator stands barefoot on the sand, bald and empty-handed. The only garment is a short, torn cloth wrapped around the hips. Turn the fighter to see the back, give them a name, dress them, choose a weapon and watch them fight.

The first playable version ends at step 3. Skin color comes in step 4, hairstyles and hair color in step 5. The initial choices below are proposed starting points.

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

Use the selected fighter's rig as the target. Adapt the rest-pose mapping from the outfit mixing prototype. For each shared bone, transform the new mesh from its own rest pose into the weapon rig's rest pose, blending by vertex weights. Match bones by name. Fit the rag to the target waist net, including the crossbow's split cloth. Keep the donor's weapon geometry, hand transforms, chain, bowstring, clips, joints, edges and contact marks together. Recompute the assembled mesh bounds.

Give the custom slot its own identity in [showcase-lineup.js](../idle/public/engine/showcase-lineup.js). Resolve the chosen set's combat profile at bout start, including attacks, reach, shield, wards, pace and health. Check every lookup that uses the fighter key, especially [showcase-moves.js](../idle/public/engine/showcase-moves.js) and [showcase-shield.js](../idle/public/engine/showcase-shield.js). Keep the selected appearance on the live model through the whole bout, including afterimages and the fallen pose.

Add **Try move** to play an existing strike in the preview. **Fight** takes the saved fighter into the selected teams. Test a duel against the original weapon owner so both can appear together with distinct bodies and names.

**Ready when** all six sets can finish a bout. At the same seed and moment as the original, compare windup, contact, recovery and defeat. Check hand grip, planted feet, blade and shield contact, flail swing, crossbow reload and the point where blood or sparks start. Compare event times, damage and winner with the donor profile.

## 3. Dress the same fighter

Offer **Torso**, **Arms**, **Feet** and **Headgear** with an empty choice in every row. Start with a leather vest, bracers, sandals and an open helmet. Fit pieces from the original gladiators to the new body in Blender. Keep the short rag under the outfit. Each piece must work alone and with the others.

Use the same assembly for preview, portrait and bout. Changing clothes keeps the weapon and the face. Changing weapons keeps the clothes. Check the wrists against grips, the shoulders during overhead blows, the hem against raised knees and the helmet against the ears. When a piece needs a different fit, correct its mesh or weights before offering the combination.

Keep the last complete preview visible while a new choice loads. Only display the latest selection. Reuse shared motion data and release unused meshes and graphics buffers when the cache fills.

**Ready when** a player can save a clothed fighter, switch from sword to hammer, reload, fight and then remove everything down to the original rag. Compare the same seeded bout in the rag and in full clothing.

## 4. Add skin color

Add a **Skin** row with named swatches from light to deep, including the starting tone. Preview each choice immediately on the same body. Use the skin paint marked in step 1 to preserve shading, lips, brows, eyes and scars. Keep team dye on its existing materials. Apply the tone to the portrait and both sides of the arena.

**Ready when** every tone reads on the face, hands and feet under the lava light, with consistent color across the neck and wrists. Check the saved choice after a reload and after changing clothes and weapon.

## 5. Add hairstyles and hair color

Add **Hair** with bald, cropped, tied back and braided options. Fit each style to the same scalp. Short hair follows the head. For longer styles, reuse the existing hair and braid motion where available and fit the strands to the head and upper spine on the other rigs. Check turns, overhead swings and falls with a cloak or collar in the way.

Offer named hair colors such as black, brown, auburn, blond and silver. Tint the strands while retaining highlights. Hide the color row when bald. For a helmet, use a fitted version of the style or tuck the hair inside. Removing the helmet restores the chosen style and color.

**Ready when** a player can save a braid, change its color, put on a helmet, fight and take the helmet off to see the same braid. Check that the hair clears the face and weapon and that the portrait matches.

## Checks for each release

- Use the [3D showcase](showcase-plan.md#direction-real-time-3d) at 375 × 812 and desktop size. Check touch, keyboard, labels, 44 px tap targets, scrolling, clipping and console errors. Judge motion at the normal fight camera, full speed and 0.5×.
- Exercise the new choices through the picker, preview and saved record. Test invalid data, rapid changes and reset. For assembled models, check finite positions, valid bone and triangle indices, weights totaling 255 and fewer than 65,536 vertices. Compare frame rate and memory with the original lineup in a four-fighter bout.
- Follow the [architecture and testing guidelines](architecture-guidelines.md). Run the repository checks and preview for each playable change. Update the architecture and showcase notes with the actual behavior. Keep the creator and its storage within the showcase.
