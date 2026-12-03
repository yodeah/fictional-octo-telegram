# Ash & Obol art tasks

The December 3 art pass addressed the audit below. Hunt and the Quest Journal have new artwork for five open objectives, with the feast, the discovered hammer and the lit brazier appearing after their story beats. The Second Anvil has its own painting. The Tollkeeper, four Slayer quarry and eight named rewards have distinct arena art.

The Pack now uses paintings for all eight scrap materials and three gems. Sword, buckler and plate gained separate Iron and Grave-steel paintings. Existing named reward paintings represent their original materials. Other gear and metal combinations use a material finish on the shared painting. Three new Workshop banners cover Mining, Fishing and Enchanting.

## Original audit

At `4d44e19`, all 15 illustrated quest entries had an image, and all 47 equipment types had a base painting. The audit identified mood mismatches and artwork shared across different characters or materials.

## Quest art and mood

| Priority | Where | Art task |
| --- | --- | --- |
| High | Quest Journal · The Gaoler’s Supper | Paint an active-quest image to replace the current feast on the open card. [The existing painting](idle/src/ui/art/chronicle/supper.jpg) shows the Gaoler raising a cup over a full spread, while the quest opens with a burned meal and a deadline. Show the cell cook, a scorched pan and the Gaoler’s shadow at the bars. The raised cup fits the completed entry. |
| High | Hunt and Quest Journal · Sound the landing | The [three waiting shades](idle/src/ui/art/chronicle/landing.jpg) establish the ferry landing, but the threat is easy to miss. Frame the underside of the steps, with ripples at the source of the knocks and the gangplank still raised. |
| High | Hunt · The Last Ember | The [brazier painting](idle/src/ui/art/chronicle/last-ember.jpg) has a visible glow before the player lights it. Paint a cold, ash-filled brazier for the open quest. Save the glow for the completed state. |
| Medium | Quest Journal · Beneath the Seventh Seam | The [hammer in the opened seam](idle/src/ui/art/chronicle/seam.jpg) reveals the discovery before the player breaks through. Paint an intact obsidian face with one narrow glowing crack and signs of something striking from within. Save the hammer reveal for completion. |
| Medium | Quest Journal · The Drowned Smith’s Blade | The [upright blade at the waterline](idle/src/ui/art/chronicle/blade.jpg) reads like a recovered relic. Show it below the black water, or show the ghost smith staring down at where it lies. Keep the scene mournful. |

Use the [Tollkeeper](idle/src/ui/art/chronicle/tollkeeper.jpg), [Restless Warden](idle/src/ui/art/chronicle/warden.jpg) and [Glutton](idle/src/ui/art/chronicle/glutton.jpg) as references for dread, exhaustion and menace. The [first Glimpse](idle/src/ui/art/crossing/living-arena.jpg) earns its warm daylight through the memory of the living arena. Keep that scene bittersweet and reserve the brightest light for moments like it. Match each new illustration to the story beat on the card, including whether the threat is still present or the task has been resolved.

## Missing or shared artwork

| Priority | Where | Art task |
| --- | --- | --- |
| High | Hunt · The Tollkeeper bout | Create a distinct arena silhouette that matches his quest portrait. The bout currently renames the Shade Reaver and uses its fighter kit. Carry over the sodden hood and stooped posture, with the equipped weapon and shield readable at arena scale. |
| High | Hunt and Slayer · Slayer quarry | Give the Mire Lurker, Cinder Husk, Pale Banshee and Chained Gaoler distinct looks. They currently use the Huntress, Breaker, Frost Mage and Executioner kits respectively. Use river weeds and a trident, cracked slag armor, a pale ragged outline, and a chain-heavy silhouette with a flail and tower shield. Use the same identifying details in the Hunt portraits and bouts. |
| Medium | Pack, Sutler, Workshop and loot previews · equipment metals | Paint missing material variants, starting with common Iron and Grave-steel weapons, bucklers and plate, then the named quest and Slayer rewards at the tiers where they first appear. The only exact above-Bronze paintings are Obsidian rapier, longbow and heavy crossbow. The rest reuse a base image, with higher tiers of those three also able to reuse Obsidian. Use the [ore paintings](idle/src/ui/art/chronicle) as material references. Keep each weapon’s silhouette and framing steady across tiers. |
| Medium | Pack and Workshop · scrap | Use the existing Bronze scrap painting and paint matching pieces for the other seven materials. Pack entries currently show the same ore chunks as Mining, even for salvaged gear. Keep the colors aligned with their matching ore and gear. [Bronze scrap reference](idle/src/ui/art/items/scrap.1.jpg) |
| Medium | Arena · quest and Slayer weapons | Create visible silhouettes for the Boilerman’s cleaver, Widow’s edge, Ferryman’s gaff, Warden’s pike, Seam-breaker, Glutton’s fang, Barbed lash and Mourning bow. Their inventory paintings exist, while the arena draws their base weapon shapes. Use the item paintings as the design references. |
| Low | Pack and Workshop · socket gems | Paint Ruby, Sapphire and Onyx in the same still-life style as the [battle gear](idle/src/ui/art/items/sword@1.jpg). They currently use the same flat diamond shape with different colors. Give each a distinct cut or highlight so Onyx reads at thumbnail size. |
| Low | Workshop · Mining, Fishing and Enchanting headers | Paint wide station views to match the [Smithing](idle/src/ui/art/guide/workshop-smithing.jpg) and [Cooking](idle/src/ui/art/guide/workshop-cooking.jpg) headers. The three stations currently enlarge square Chronicle art. Carry the pick, hook and lantern motifs into scenes that read at both banner and tile crops. |

## Visual consistency

- Use the [Chronicle paintings](idle/src/ui/art/chronicle) for story cards and the [Drowned Temple](idle/src/ui/art/stages/temple.jpg), [Molten Forge](idle/src/ui/art/stages/forge.jpg) and [Elysian Garden](idle/src/ui/art/stages/garden.jpg) for each location’s palette. Carry flooded teal stone, orange slag and cold violet moonlight into related scenes so the same place is recognizable across the game.
- Keep quest art painterly, with weathered materials, deep shadows and a clear point of focus. Put the key face, object or threat far enough inside the frame to survive the square Journal thumbnail and the wider Hunt crop. Use restrained warmth for relief and practical scenes such as cooking. Use uneasy lighting, posture and framing for danger or grief.
- Keep inventory art to one well-lit object against a dark background. Use the same object silhouette and material cues in the arena, where broader outlines and simpler details help it read at fighting distance.
- Check new art in its actual phone and desktop crops. Verify that quest captions remain readable over the image, that item materials are distinguishable at thumbnail size, and that enemies can be recognized by silhouette in the arena.
