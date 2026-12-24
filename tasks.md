# Ash & Obol playtest and art improvements

## December 24, 2026: arena fights and fighter models

A review of the arena at `71dfecb`, with fighter models as the main concern. All 15 proposals were approved on December 24. Paths are under
`idle/`. Impact runs from 1 to 5, and score is impact per 10k tokens.

- **Simulated.** More than 10,000 seeded bouts at levels 3 to 95 with nine weapons, against shades and hunt enemies. In the main run of 1,944,
  none reached the 150-second limit. In 1,500 mirror bouts, neither side of the arena had a clear advantage.
- **Watched.** A seeded Fight Sim bout in Chromium, Firefox and WebKit at 375 × 812, and in Chromium at 1280 × 800. It ended at 28.683 s every
  time with no console errors. Live hunts, full screen and Watch a kill in WebKit: levels 6, 45 and 85 at 375 × 812, and level 85 at 1280 × 800.
- **Prototyped.** Quick versions of 150, 151, 153, 156 and 157 worked in a scratch copy. They are not in the repository.
- **Not covered.** Real phones, real frame rates, 2v2 and the Catacombs.

Issues [078](issues/078-victory-pose.md), [079](issues/079-fighters-lit-by-the-arena.md), [082](issues/082-fighters-show-damage.md),
[083](issues/083-distinct-looks-for-the-shared-body-enemies.md) and [008](issues/008-synthesized-combat-sound-with-a-mute-button.md) came up again
and are not repeated here. 083 now waits for 154, so the new enemy heads build on the redrawn helmet.

### Fighter models

#### [150 · Give the player a face](issues/150-player-face.md)

**Every bout, hunt and preview with an unhelmeted shade.** Without a helmet, the shade has no eyes, and from the side the brows and fringe stick out in front of the head as loose shards. This is the character the player made, on screen in every hunt.

Impact 5 of 5, about 6k tokens, score 8.3.

**Prompt.** In `championFigure` in `public/engine/sprites.js`, the appearance branch of the head places features up to .23 units out, and `vector()` multiplies that by `SIZE` (1.38), while the head disc is only .205. Place features on the skull’s surface instead: a helper that turns an angle around the head and a height into a point at radius .205 / SIZE. Skip each feature when its surface faces away from the camera. Draw hair as a cap with a hairline, then brows, eyes with a dark pupil, nose, mouth and ears. Give Cropped, Braided and Shaved clearly different outlines, and let gender change jaw and brow only slightly. Keep every hat in `hat()` fitting, and the fallen and staggered poses working.

**Check.** Compare all 16 facings, three hair styles, five skin tones and every hat at 46 and 105 pixels per unit. No feature may leave the head outline. Look at the creation preview, a hunt and a watched kill at 375 and 1280 px.

#### [151 · Give shields thickness from the side](issues/151-shield-thickness.md)

**Fighters seen from the side.** Side-on, a round shield or buckler collapses into three loose vertical sticks. Two fighters facing each other left and right is the most common view there is.

Impact 4 of 5, about 4k tokens, score 10.0.

**Prompt.** In `shield()` in `public/engine/sprites.js`, the rim, face and boss are flat rings at slightly different depths, so edge-on each becomes a line. Give the shield a body: fill the outline around a back ring and a front ring for the rim, and a second one for the domed face, then set the boss on top. Hide the plank lines when the face is nearly edge-on. Do the same for the kite shield in `offhand()`. The scutum and tower are already curved, so leave them. Keep cracks, the rear view with the hand on the grip, and the fallen pose.

**Check.** Compare buckler, round and kite shields in all 16 facings, at rest, running, bashing, blocking, cracked and fallen. No facing may show separate lines. Compare average bake time before and after.

#### [152 · Use the wide fighting stance everywhere](issues/152-wide-stance.md)

**Every melee fighter.** The current stance is upright with the knees together. A better one already exists: weight low, feet apart, shoulders turned into the blow. Only the Fight Sim’s New Varro uses it, never the RPG.

Impact 5 of 5, about 8k tokens, score 6.3.

**Prompt.** In `public/engine/sprites.js`, `newVarro(spec)` gates the wide stance (`varroStance`, the lower crouch, the guard and the arm-length cap). Separate the stance from the New Varro comparison rig and use it for every murmillo-bodied fighter: shades, hunt enemies and rivals. Its guard is tuned only for gladius, spear and greatsword, so tune sword, axe, mace, hammer, maul, falx, glaive, flail, rapier, katar, sica, khopesh, trident and tidelance too. Keep the crest choice separate from the stance. Drawing only: `sim.js` stays as it is. Then retire the comparison rig if nothing needs it.

**Check.** View every melee weapon at rest, windup, contact, recovery and run in front, side and rear views. Hands stay on grips, forearms do not stretch, feet do not slide. Sim identity tests stay unchanged. Watch three bouts and one hunt at phone size.

#### [153 · Dress the back of the fighters](issues/153-dressed-backs.md)

**Melee fighters from behind.** From behind, melee fighters are a bare, featureless torso with bare buttocks, because the loincloth is drawn only at the front. The nearer fighter is often seen from behind.

Impact 4 of 5, about 5k tokens, score 8.0.

**Prompt.** In the hips part of `championFigure` in `public/engine/sprites.js`, draw a rear cloth panel in the team color that hangs from the belt and swings with the stride. Add a crossed leather harness and clearer shoulder blades and spine in the varro rear branch of the torso. Fade between front and rear detail near side-on instead of switching at one angle. Armor with its own `hips` or `torso` drawing must still cover these.

**Check.** Check rear, rear three-quarter and side views for bare, leather, pelt, plate and mail, on a shade and the Forge Thrall, Garden Reaper and Pit Champion. No bare skin below the belt at the back in idle, run, lunge or fall.

#### [154 · Redraw the crested helmet from the side and back](issues/154-crested-helmet.md)

**The Pit Champion, Varro and eight hunt enemies.** From the front it is a great gladiator helmet. From the side and back, the dome is a plain circle over a wide brim, so it looks like a sun hat. Nine of the 19 hunt enemies wear it.

Impact 3 of 5, about 6k tokens, score 5.0.

**Prompt.** In `murmilloHead` in `public/engine/sprites.js`, the dome is a fixed circle with a highlight that never turns. Shape it as a skull-hugging bowl with a brow ridge that turns with the facing, narrow the brim at the sides, and drop a clear neck guard at the back. Show the face plate in profile, with its edge and grille, when side-on. Join the crest to the bowl along its length. Keep the front view and the crest colors as they are. Do this before issue 083, so the new enemy heads build on it.

**Check.** Compare 16 facings at 46 and 105 pixels per unit, standing, staggered and fallen. As a flat silhouette, the side view must show which way the fighter looks.

#### [155 · Show the weapon’s metal in the arena](issues/155-weapon-metals.md)

**Weapons in the arena.** A level 95 sword looks exactly like the first Bronze one. Players spend the whole game chasing better metal and never see it in a fight.

Impact 4 of 5, about 10k tokens, score 4.0.

**Prompt.** `weaponTier` (1–8) already reaches `Sprites.get`, but only the rapier, longbow and heavy crossbow use it, and only as field or gilded. In `public/engine/sprites.js`, define eight metal palettes (blade, edge, shadow, fitting) that match the item paintings, and pass one through `weapon()` and `championGear`. From Ember-forged up, add one detail visible at arena size, such as a glowing fuller or inlaid guard. Apply the same metal to shield rims. Put the tier in the cache key only for weapons that use it. Leave the unique weapons in `questGear` alone. Share the palette table with issues 081 and 084.

**Check.** Put all eight metals side by side for sword, spear, maul and bow at phone size: neighbors must differ. Check the spare weapon on the back too. Compare cached sprites and bake time in a hunt before and after.

#### [156 · Rest a staggered fighter’s weapon on the sand](issues/156-staggered-weapon.md)

**Staggered fighters.** When a fighter staggers, the weapon arm drops and the blade goes straight through the floor. That happens about four times a bout, at the moment you most want to look.

Impact 3 of 5, about 3k tokens, score 10.0.

**Prompt.** In `rig()` in `public/engine/sprites.js`, the stagger pose sets a steep downward pitch without checking the floor. When `p.droop` is set, use `weaponLength` to find the tip’s height. If it is below the sand, tilt `j.aim` up until the tip rests just above it, and keep its length. A flail’s head and chain should lie on the floor, and a bow should hang without its limb sinking.

**Check.** Stagger a fighter with every weapon in 16 facings. The computed tip height is never below zero. The fall that follows must not jump.

### The fight

#### [157 · Lift the shadow over phone fights](issues/157-phone-edge-shadow.md)

**Every arena on a phone held upright.** On a tall phone screen the soft edge shadow becomes a hard oval that blacks out the crowd, the lower floor and some damage numbers. All three browser engines draw it the same way.

Impact 4 of 5, about 2k tokens, score 20.0.

**Prompt.** `paintFrame` in `public/engine/render.js` builds the shadow from the height for its inner radius (h × .38) and the width for its outer radius (w × .64). In portrait they nearly meet, and above a height of 1.68 times the width they swap, which darkens the fight itself. Derive both from the canvas shape so the inner radius always stays well inside the outer one. Keep the desktop picture as it is.

**Check.** Compare 16:9, 1.1, 1.32, 1.4, 1.51, 1.57 and 2.0 height-to-width on all three maps. Fighters and damage numbers are never darkened, and the fade has no visible edge.

#### [158 · Match the life bars to the fighters](issues/158-life-bar-colors.md)

**Hunt.** On Hunt, the shade fights in red and the enemy in blue, but the life bars right below use the opposite colors. New players will follow the wrong fighter.

Impact 3 of 5, about 2k tokens, score 15.0.

**Prompt.** In `ui/style.css`, `.bar i` is blue by default and `.foe .bar i` is red, while the arena and `.fight-side` draw team 0 red and team 1 blue. Give the Hunt duel bars the arena’s colors. Check every other use of `.bar` first, so XP, skill and Catacombs bars do not change by accident.

**Check.** Compare Hunt, full screen, Watch a kill, the Gloam, the Pit and the Catacombs at 375 and 1280 px. The same fighter has the same color everywhere.

#### [159 · Make blows land in the live hunt](issues/159-live-hunt-impacts.md)

**The live hunt.** Watched bouts freeze for a split second on heavy and critical blows, which gives them weight. The live hunt, the fight players see most, skips that, so the same blows feel light.

Impact 4 of 5, about 5k tokens, score 8.0.

**Prompt.** The pauses live in `useBout` in `fight/FightView.tsx`. `fight/HuntFight.tsx` has none, because its clock follows the kill timer. Move the pause rules into one shared helper and use it in both. In the hunt, hold the picture for the pause, then catch up over the next moments with a small speed-up. The kill must still land exactly when the save says so. Skip pauses with reduced motion and when the bout is far behind.

**Check.** Watch ten kills at levels 6, 45 and 85. The death matches the kill counter within a frame or two, and pauses never pile up. Test a hidden tab, a target switch and full screen. Add a test for the catch-up timing.

#### [160 · Show the fighter hidden behind the other](issues/160-outline-hidden-fighter.md)

**Fighters lined up top to bottom.** In 29% of melee hits, the fighters are lined up top to bottom and the nearer one covers the other. You see an effect but not who did what.

Impact 3 of 5, about 4k tokens, score 7.5.

**Prompt.** The Catacombs already solve this: `covers()` and `outline()` in `public/engine/render.js` fade a creature in front of the champion and draw a bright outline. Extend it to ordinary bouts. When one fighter hides most of the other, draw the hidden one’s outline in their team color. Fade the front fighter only slightly, so they stay solid. Ease it in and out, so it never flickers while they circle. In 2v2, apply it per pair.

**Check.** Watch sword against rapier and greatsword against spear at half speed on all maps. You can always point to both weapons. Check the added draw time at phone size.

#### [161 · Cut the dead time after a dash](issues/161-dead-time-after-dash.md)

**Bouts from the first dash on.** The first dash, around level 17 for an ordinary build, slows the fight down. Without a dash there is almost no dead time. With one, two greatswords spend half the bout circling at a distance.

Impact 5 of 5, about 10k tokens, score 5.0.

**Prompt.** Start in `public/engine/sim.js` with `tryEvade`, the approach dash and the spacing that follows. Measure first: for each gap over 2.5 s, log what began it and what each fighter was doing. Then make a dash lead to action. Give the dodger a short window to counter, make a fighter whose heavy blow missed recover in reach more often, and shorten the walk back in. Do not simply remove dodges. A dash should feel like the start of the next exchange. Update `docs/mechanics.md` and the Encyclopedia.

**Check.** Repeat the measurement at levels 12, 20 and 50. Dead time falls below 15% for greatswords and 10% for the rest. Every weapon stays inside the 30–70% band in `arena-balance.test.ts`, and median bout length stays between 15 and 30 s.

#### [162 · Turn the fight side-on to the camera](issues/162-side-on-fights.md)

**Melee movement.** Swings, lunges and staggers read best from the side, yet only 31% of melee hits happen clearly side by side. This fixes the cause of the overlap. Proposal 160 only softens it.

Impact 4 of 5, about 12k tokens, score 3.3.

**Prompt.** In the movement choices in `public/engine/sim.js`, add a mild preference when melee fighters circle or re-engage: of two equally good directions, take the one that brings them side by side on screen and away from tall stone. It must never cost a fighter reach, safety or an opening. Do it after 161, since both change how fighters move and need a new baseline. If it shifts balance, stop and keep 160 alone.

**Check.** Over 450 seeded melee bouts, stacked hits fall from 29% to under 15%, with win rates within three points of the baseline. Movement still looks natural at half speed, with no sliding or orbiting.

#### [163 · Stop long weapons at the body](issues/163-long-weapons-stop.md)

**Spears, tridents, tide lances and rapiers up close.** Up close, a spear passes right through the opponent even before the thrust begins. 13% of melee hits land at that distance.

Impact 3 of 5, about 6k tokens, score 5.0.

**Prompt.** `animation()` in `public/engine/render.js` picks the shortened thrust from `thrustReach` only once the blow is released, so idle, run and windup still draw the full shaft. Choose the grip from the distance to the nearest enemy in front for those poses too: slide spear, trident and tide lance back through the hands, and raise a rapier’s point past the shoulder. Use two or three steps with a little delay between them, so the grip does not flicker and the sprite cache stays small.

**Check.** Pose two fighters at 0.4, 0.7 and 1.0 of reach with every long weapon. The shaft never comes out of the target’s back. Watch a spear mirror at half speed, and compare the number of baked sprites.

#### [164 · Fade the pillar’s flame with the pillar](issues/164-fade-pillar-flame.md)

**The Elysian Garden’s center pillar.** In the Elysian Garden, the center pillar turns see-through when a fighter stands behind it. Its flame does not, so it sits right on their face.

Impact 2 of 5, about 2k tokens, score 10.0.

**Prompt.** In `draw()` in `public/engine/render.js`, `ctx.globalAlpha` goes back to 1 before `piece.live?.()` draws the flame. Pass the fade on to `sacredFlame` and lower the flame’s strength while it hides someone. `flames()` may set its own alpha, so multiply instead of overwriting. Ease the pillar and the flame together. Hearth fires use the same hook and must keep their full strength when nobody is behind them.

**Check.** Walk a fighter behind the center pillar at 375 and 1280 px. The face is readable, the flame returns smoothly, and the forge hearths look unchanged.

## December 24, 2026: builds and browsers

A playtest of the production build at `71dfecb` with eight simulated shades, looking for what only some builds, levels or browsers run
into. Each finding has an issue with the full prompt: what happens, what to do, what to watch out for and when it is done.

### Findings by score

Impact runs from 1 to 5. Effort is S up to 2k tokens, M up to 6k. Score is impact per 10k tokens.

| Finding | Impact | Effort | Score | Prompt |
| --- | --- | --- | --- | --- |
| A lost Tollkeeper duel replays the same loss and keeps some builds out of the Forge | 5 | S, 2k | 25.0 | [143](issues/143-tollkeeper-retry.md) |
| Gear reads “+100% kills/hr” on a risky hunt when the real gain is a few percent | 3 | S, 2k | 15.0 | [147](issues/147-false-gain-labels.md) |
| Up to 300 raids a day at high level, where the design expects one | 4 | M, 4k | 10.0 | [145](issues/145-raids-a-day.md) |
| A long name pushes numbers off phone screens | 2 | S, 2k | 10.0 | [148](issues/148-long-names-on-phones.md) |
| The anvil forgets the chosen metal | 2 | S, 2k | 10.0 | [149](issues/149-forge-remembers-metal.md) |
| Two open tabs overwrite each other’s progress | 4 | M, 6k | 6.7 | [144](issues/144-two-tabs-one-save.md) |
| The game freezes on return at high level (after 145) | 3 | M, 6k | 5.0 | [146](issues/146-return-without-freezing.md) |

### What was covered

| Shade | Build |
| --- | --- |
| Level 6 | Sword and round shield |
| Level 22 | Repeating bow and buckler |
| Level 38 | Staff, codex and robes |
| Level 52 | Tank with mace and tower shield, 24-letter name |
| Level 60 | Hybrid with sword and secondary bow |
| Level 70 | War maul |
| Level 90 | Mage with a full Pack |
| Level 100 | Sword and scutum, all quests done |

- **Screens.** Every Lanternfall screen and Workshop station at 375 × 812 and 1280 × 800. Chromium ran seven of the shades in full; the hybrid’s
  results were lost when the disk filled up. Firefox ran the tank, WebKit the level 90 mage. WebKit also ran the tank at 320 × 568 and
  812 × 375. No console errors or broken images.
- **Played.** A paid Flooded Stair run to the Gate Hound, a Gloam attack left halfway and reloaded, three Tollkeeper duels and the start of a
  new shade, all in WebKit. A 1v1 Fight Sim bout ran to the end in Firefox and WebKit, and a 2v2 in Firefox.
- **Rules.** Eight builds from level 5 to 100 on every hunt. Defence is well balanced: with the same weapon, putting 0% to 45% of the points in it
  mostly changes the best XP an hour by under 15%. The hybrid earns about half of what the others do, which [issue 044](issues/044-hybrid-and-set-bonuses.md) covers, and
  the falx leads, which [issue 029](issues/029-balance-idle-hunt-weapons.md) covers.
- **Not covered.** Real phones, the service worker and offline play, the Fight Sim in Chromium, and a Pit wager played to its payout. The 2v2
  ran at 9 frames a second in headless Firefox while the Mac was overloaded, so it says nothing about real speed.

## December 24, 2026: screens and art

I played the local production preview in Chrome with separate saves at **375 × 812** (touch emulation) and **1280 × 900** (desktop). The player profiles below are simulated. I used a local copy of the game because macOS had offloaded files. All tracked game files matched the Git index apart from the working copy of the arena renderer, which I included along with the current changelog.

| Player | What I tried at both sizes |
| --- | --- |
| New shade | Created Aelia and Rufus, changed appearance, started a Restless Shade hunt, watched a kill, trained a stat, equipped the first sword, inspected an enemy and followed a locked Workshop station to Quests. |
| Returning archer | Loaded Cassia at level 28 after eight hours hunting Bone Archers. Checked the away report and raids, cooked fish, selected rations, restarted the hunt and watched a free Pit bout. |
| Veteran mage | Loaded a level 90 Garden save. Inspected enemy drops, completed A Glimpse of the Living Sky, inspected a unique and its signature, opened rival gear and ranks, took a Slayer task, entered a paid Catacomb run and searched the Encyclopedia. Used separate saves for the Forge and Garden boss challenges. |
| Arena player | Ran the Drowned Temple duel with seed 7 through victory at 2×. Original Varro won with 55 life at both sizes. Practiced the Flooded Stair with level 60 Livia, previewed a door, fought a room and walked out. |

The 287 tests passed. Type checking and the production build passed in the local copy. The final browser runs reported no console errors or failed image loads. The travel buttons overlapped inside the map even though the page itself fit the viewport. The art review found reused illustrations, missing variants and places where the game could show more of the existing artwork.

### How to use these prompts

Each numbered heading links to its issue. Run the corresponding scenario at both sizes. Check keyboard focus, touch targets, text wrapping and the browser console. For paintings, match the Chronicle’s weathered materials, deep shadows and strong silhouettes. Keep faces and focal objects inside the square crop. Reserve the brightest daylight for a brief glimpse of the living world. Use local assets and verify offline loading. When a prompt calls for a new open and completed image, use the existing quest state rather than a new save field.

The [bottom navigation](issues/113-bottom-bar-and-side-menu.md), [live hunt](issues/114-live-hunt-stays-open.md), [drop tracking](issues/115-track-a-drop.md), [victory pose](issues/078-victory-pose.md) and [shared enemy bodies](issues/083-distinct-looks-for-the-shared-body-enemies.md) already have issues. The new prompts below address separate findings.

## Playing and finding your way

### [120 · Make Show find the active story chapter](issues/120-story-show.md)

**Hunt and What next.** With the earlier errands complete, I tapped Show for the Slag Marshal at 1280 px and the Gatekeeper at 375 px. The page stayed at scroll position zero. The targets were 1,706 and 1,928 px below the top respectively.

**Prompt.** Fix `ui/NextSteps.tsx` and `ui/Story.tsx`. The active card uses `.story-chapter`, while `.ember-chapter` belongs to the completed panel. Give the active Crossing or story card a stable target keyed by the quest step, and move focus and scroll to its heading below the sticky bar. Preserve the separate Travel action for a different location. Respect reduced motion.

**Check.** Check Sound the landing, a delivery and both boss challenges with mouse, touch and keyboard. Show must reveal the matching objective and its action without claiming a reward or changing the hunt.

### [121 · Keep the three travel names inside their columns](issues/121-travel-labels.md)

**Hunt and the descent map.** At 375 px the Drowned Temple button ended at x=146 and Molten Forge started at x=138. The names ran together, and Elysian Garden grazed the right edge. The desktop layout fit.

**Prompt.** In `ui/Descent.tsx` and the descent styles, let `.stage-preview` wrap at spaces and let its parent shrink inside the grid. Align the names, gate descriptions and Travel buttons across columns. Keep the full location names, current-place marker and preview underline. Stack the controls if the text cannot fit at larger font sizes.

**Check.** Check 320, 375, 390, 600, 601 and 1280 px with locked and open destinations. Preview each place, return to the current one and travel once. Verify independent hit areas, visible focus, no clipping and no horizontal scrolling.

### [122 · Explain which meal feeds the current hunt](issues/122-ration-status.md)

**Workshop, Cooking and Hunt.** Cooking says the shade eats up to one meal per kill. The picker says once at the start. Cassia selected Ash minnow during an unfed Bone Archer hunt, then stopped and restarted. One of 20 meals was consumed at the new start.

**Prompt.** Use `rules/supplies.ts` and `rules/farm.ts` as the source for `ui/Hearth.tsx` and `ui/Hunt.tsx`. Show the active meal and its healing separately from the next selection. Explain that one meal covers the hunt, even across a target switch while fed. Use the same wording in the tour and Encyclopedia. Distinguish an exhausted stack from an active meal and show when a new selection will apply.

**Check.** Start unfed, choose a meal, stop and start again, then change food and switch target while fed. Confirm the original healing persists, the stock falls by one at the correct start and choosing eat nothing affects the next start. Check the last piece and an older save.

### [123 · Show the net change in obols after a return](issues/123-away-balance.md)

**While you were away.** The eight-hour report showed +6,245 obols. Cassia started with 55,000 and returned to 51,891. A net raid loss of 9,354 turned the hunt earnings into a loss of 3,109.

**Prompt.** In `ui/Grind.tsx` show signed net obols first, then the hunt, automatic sales and raids that explain it. Reconcile against the actual purse delta across `state/store.ts` catch-up and report merges. Account for a risky run losing earlier earnings. Keep individual replays and the closest raid highlight, counting each raid only once.

**Check.** Reproduce the example, then test a raid-only return, a draw, a full Pack, a fall and two absences before dismissal. The displayed change must match the purse difference and the breakdown must sum to it. Check the summary before scrolling on a phone.

### [124 · Open the named quest from its shortcut](issues/124-quest-destinations.md)

**Hunt, the away report and the Quest Journal.** The level 90 journal was 7,563 px tall on mobile and 6,903 px on desktop. Seven turn-ins were ready. The Drowned Smith’s Blade shortcut opened the top of the journal, with the first ready button below the fold. A fresh shade could also follow The Anvil’s Due from locked Smithing before the apprenticeship appeared.

**Prompt.** Carry the stable quest ID from `rules/next.ts` and `rules/away.ts` into `ui/Quests.tsx`. Focus the matching heading after navigation and show its requirements. For a locked station, route to the first unmet prerequisite, such as Sound the landing before Smithing. Keep the target usable after a reload and restore the previous screen on Back. Use existing quest eligibility helpers.

**Check.** Try the first and last ready errands, a completed entry and a missing prerequisite. Verify the correct heading and action are visible, ordinary Quests navigation still starts at the top and the shortcut never spends items. Coordinate with issue 052.

### [125 · Keep the first sword lesson on track](issues/125-tour-first-sword.md)

**Guided tour and Pack.** Both new shades reached Arm your gladiator before the first kill. The Pack was empty and the only hint was Take me there. A few seconds later the sword arrived, and the hint changed to Equip.

**Prompt.** In `ui/Tutorial.tsx` distinguish a pending first kill from a missing weapon later in the game. Explain that the first Restless Shade kill grants a Bronze sword, show the live progress and switch to the existing Equip prompt as soon as it lands. If the hunt is stopped, offer a direct return to Hunt. Reserve the mining and smithing instructions for the recovery path.

**Check.** Advance quickly, wait for the first kill, equip the sword, then repeat with auto-equipping enabled and with the sword already sold. Verify the guide never directs a new player to a locked station or obscures the highlighted button.

### [126 · Match the risk guide to the hunt buttons](issues/126-hunt-guide.md)

**Encyclopedia and enemy details.** The Choose a hunt lesson says a target that takes all your life stays locked. The fresh shade could select Dare it against the Shade Reaver at 182% life and the Bone Archer at 311%. The Garden offered Risk it against the Pit Champion Archer at 156%.

**Prompt.** Reconcile the lesson and the Risky hunts entry in `ui/Encyclopedia.tsx` with `rules/farm.ts`, `ui/Hunt.tsx` and the Slayer requirements. Explain the difference between life spent per kill and the chance to fall, why both buttons are available, what is at stake and how to bank it. Use the live thresholds and actual button labels.

**Check.** Search for risky on both screens. Compare the guide to a safe hunt, a deadly target, a locked quarry and a fed hunt. Verify that the teaching example agrees with the enemy sheet and the current fall chance.

### [127 · List all deliveries in the Encyclopedia](issues/127-quest-requirements.md)

**Encyclopedia and Quest Journal.** Searching for A Glimpse of the Living Sky showed level 85 and the reward but omitted all four deliveries. A player looking ahead cannot tell which items to save.

**Prompt.** In `ui/Encyclopedia.tsx` build each errand’s requirements from `rules/errands.ts` using the same item names and quantities as Quests. Include the day gate, skill ranks, obols and reward where applicable. Make the delivery names searchable. Keep the list concise enough to scan at phone width.

**Check.** Search by quest name, Sapphire and the tier-six falx. Check that the Sky entry asks for 30 Nightglass slivers, 25 soul essence, a Styx-tempered falx and a Sapphire. Compare The Second Anvil and a weapon reward with their journal cards.

### [128 · Explain the payout before a wager](issues/128-pit-odds.md)

**Cinder Pit and watched bouts.** The Pit offered “Stake 140 on Morrow · wins 182” at ×1.30. The record tracks net winnings, and the boon effects appeared in the matchup after choosing Watch without a stake. On a phone the pre-bet cards only named the boons.

**Prompt.** In `ui/Pit.tsx` show the total returned and the profit separately using the same rounding as the settlement. Let a player inspect both boon effects before staking with a touch or keyboard control outside the side-selection buttons. Keep the trial odds, house cut, draw refund and free watch clear.

**Check.** For a 140 stake at ×1.30 show 182 returned and +42 profit. Check a loss, a draw, an unavailable side and a new pair. Opening a boon description must leave the selected side, stake and purse alone.

## Matchups and arena art

### [129 · Make the matchup resemble the chosen shade](issues/129-matchup-appearance.md)

**Watch a kill, Gloam and story duels.** Aelia was created with braided hair, then appeared as a short-haired man on the unarmed matchup. The arena showed her braid. The portrait sheet in `ui/Versus.tsx` selects one of six archetypes by equipment.

**Prompt.** Build a square, inward-facing portrait from the actual lineup appearance. Use the fighter artwork or a layered painted bust that respects skin, hair, headgear, armor and bare hands. Match the dark background and warm rim of `art/guide/versus.jpg`. Use the appearance captured with the bout for replays. Retain the archetype sheet as a fallback for older entries and unnamed fighters.

**Check.** Compare the creation preview, matchup and arena for a braided woman, a shaved nonbinary shade and a helmeted mage. Check a 2v2 with long names, the two team colors, and an older replay. The portrait must be ready before the automatic start and the Begin bout button must still work.

### [130 · Give each story boss a recognizable matchup portrait](issues/130-story-boss-portraits.md)

**The Last Crossing, The Last Ember and The Open Gate.** The Slag Marshal and Gatekeeper had the same scorched plate portrait, despite distinct paintings on their chapter cards. The Tollkeeper also resolves through a generic weapon portrait.

**Prompt.** Use the existing `art/chronicle` paintings as references for three individual square crops or new painted busts. The Tollkeeper reaches from beneath a wet hood, the Slag Marshal wears a slag-crusted helm above his maul, and the Gatekeeper carries a lantern-topped helm and glaive against moonlit bronze. Keep the face clear of the VS badge. Pass a stable visual identity from the story challenge to `Versus` instead of inferring it from a name.

**Check.** Open all three challenges and compare the chapter image, matchup, weapon caption and first arena frame. The ordinary Shade Reaver, Forge Thrall and Grave Warden must retain their own looks. Verify early Begin bout, timeout and retry.

### [131 · Carry the Marshal and Gatekeeper into the arena](issues/131-boss-silhouettes.md)

**Story boss sprites.** The Marshal entered in a blue crest with a pale hammer. The Gatekeeper used the ordinary Grave Warden body. Both lost their painted identities as the bout began.

**Prompt.** Extend the visual `enemyLook` path in `rules/build.ts`, `ui/Story.tsx` and `public/engine/sprites.js`. Give the Marshal a dark, crusted shoulder line, glowing visor slit and heavy squared maul. Give the Gatekeeper a tall lantern crown, flowing pall and crescent glaive. Preserve grip, reach, team cues and ground anchors. Keep the variants separate from the base enemies in the sprite cache. Coordinate with issue 036.

**Check.** Compare both bosses against their base enemies on the same map. Inspect front and rear facings, windup, contact, recovery and falls at phone scale. Verify that the two challenge seeds and combat results still match the original lineups.

## Quest paintings

### [132 · Paint the crack in the vault of hell](issues/132-living-sky.md)

**A Glimpse of the Living Sky.** The quest and Encyclopedia show the Last Ember brazier. The completed entry still shows the same fire after the player sees a blue sky and receives its shard.

**Prompt.** Paint `sky-active.jpg` and `sky.jpg` for `art/chronicle`. Frame the active scene from below the Garden’s black stone vault. A thread of blue light cuts the stone above two silent guards. In the completed scene, show the empty sky over the arena through that narrow opening, with a sliver of blue caught in the shade’s hand. Keep the opening too narrow to escape. Use `crossing/living-arena.jpg` for the light and `items/relic.sky.jpg` for the shard.

**Check.** Wire the open, completed and Encyclopedia views through the existing quest art mapping. Inspect the 66 px and 88 px crops, then turn in the quest and reload. The completed image should appear only after the reward.

### [133 · Paint the clerk and the grave obol](issues/133-unpaid-toll.md)

**The Unpaid Toll.** The quest borrows the Tollkeeper’s portrait from The other ferryman, although the clerk handles this transaction.

**Prompt.** Paint a square scene of a clerk at a wet stone counter with bronze scrap on one side and a single cold grave obol pinched above an open palm. Use river-green reflected light and the design of `items/relic.obol.jpg`. Keep the coin and gesture centered. Give the clerk a distinctive sleeve and a ledger so the scene reads as a transaction.

**Check.** Inspect the level 8 card and the completed entry beside The other ferryman in the Encyclopedia. The two encounters should be distinguishable at thumbnail size.

### [134 · Paint the centurion’s empty ranks](issues/134-last-roll-call.md)

**The Last Roll Call.** The journal uses the Restless Warden painting for a drowned centurion calling the names of missing soldiers.

**Prompt.** Paint a cold dawn on the flooded steps. A centurion with a transverse crest holds a vine staff above a wax tablet. A line of empty spear sockets recedes into the water. Use `items/vitis.jpg` for the bronze-capped staff. For completion, bring the staff forward as the centurion strikes out the final name.

**Check.** Check the active and completed images against The Restless Warden and the Centurion’s vitis in the Pack. The crest and staff should read in both journal crops.

### [135 · Paint the sunken pay chest](issues/135-ferrymans-wages.md)

**The Ferryman’s Wages.** The River Contest painting accompanies a search for the ferry crews’ silver in a wrecked thrall barge.

**Prompt.** Paint a broken barge in the Molten Forge, with a chain leading down into black water and a silver chest caught under the ribs of the hull. Let the furnace reflect off the water behind the chest. For completion, show the crew dividing the recovered silver, with the oldest coin in the foreground. Match `items/relic.silver.jpg`.

**Check.** Compare the two quest cards at 45 and the reward after turn-in. The wreck and the silver must remain legible at 66 px.

### [136 · Paint the lightning strike on the terrace](issues/136-garden-storm.md)

**The Storm Above the Garden.** The Lantern Rite illustration stands in for a storm striking a stone in the Garden.

**Prompt.** Paint a single white-blue bolt hitting a split stone on the highest olive terrace. Use the Garden’s violet palette and a faint metal tip buried in the crack. In the completed image, show the Stormcaller’s rod drawn free, the lightning receding and the stone still smoking. Match `items/stormrod.jpg`.

**Check.** Compare the level 62 quest, the Lantern Rite and the finished rod. Verify the storm reads at thumbnail size and the active art keeps the discovery concealed.

### [137 · Paint Charon’s ledger and bow](issues/137-charons-ledger.md)

**Charon’s Due.** The quest uses the Infernal Gate painting. Its story turns on a debt recorded in a ledger and the loan of a bow.

**Prompt.** Paint a ferryman’s hand holding open a ledger of unpaid crossings under a hooded lamp. A bow hangs in shadow behind the book. Follow `items/charonsdue.jpg` for its silhouette. For completion, show the closed ledger and the bow being passed across the counter. Use worn leather and damp brass with no generated lettering.

**Check.** Check the level 75 card in Quests and the Encyclopedia, then inspect the completed entry and the weapon in the Pack. The open book and the bow should be distinct at a glance.

## Catacombs, Pit and equipment art

### [138 · Illustrate the three Catacomb entrances](issues/138-dungeon-entrances.md)

**Practice and Lanternfall Catacombs.** The dungeon choices use names and room counts on plain panels. Both modes share one general Catacombs illustration elsewhere.

**Prompt.** Create three wide painted scenes under `art/guide`. The Flooded Stair descends through teal water past three chained hound heads carved in stone. The Furnace Galleries show orange vents and a hammer above a deep slag pit. The Pale Descent winds under a cold lantern and moonlit olive branches. Match the three stage palettes. Leave quiet space for the names and use the same picture by dungeon ID in both selectors.

**Check.** Compare locked, open and cleared choices in `ui/catacombs/Practice.tsx` and `Lanternfall.tsx`. Keep room counts, costs, rewards and the selected state readable. Check that the player can choose a dungeon and descend without extra scrolling on a phone.

### [139 · Give every Catacomb boon its own emblem](issues/139-boon-art.md)

**Take a boon and held boons.** The desktop reward screen showed three small line icons and a large empty area. On mobile, Ember Stride, Heavy Hand and Storm Chain used the same general icon style as unrelated controls.

**Prompt.** Paint twelve small square emblems on dark stone. Use a weighted fist for Heavy Hand, cracked granite for Stone Skin, a long breath of green mist for Long Breath, a mended tomb seal for Grave Mending, a split giant’s crown for Giant’s Bane and a ferryman’s coin for Favor. Use a burning footprint, three linked bolts, a red droplet, an ash shield, a broken red helm and a wind-cut sandal for Ember Stride, Storm Chain, Blood Thirst, Ash Ward, Red Fury and Swift Shade respectively. Match `BOONS` colors and use `BoonId` keys.

**Check.** Use the emblems on `BoonPick` and preserve the readable compact indicators in `bits.tsx`. Check all ranks, a repeated boon upgrade and a paid run with Favor. Keep the name, effect, rank and whole-card tap target clear without color alone.

### [140 · Bring the painted Forge into the Cinder Pit](issues/140-pit-art.md)

**Cinder Pit.** The menu uses `art/guide/cinder-pit.jpg`. Inside, the header shows a flat flame and silhouettes. The two sides show names and gear in text only.

**Prompt.** Use the existing painting for a wide, darkened header crop. Frame two chained gladiators across the central fire and keep the heading legible. If the crop loses them, paint a wider version with the same composition. Add small fighter previews from the current card’s lineup using `FighterPortrait`. Keep the two sides visually distinct and the odds aligned.

**Check.** Change pairs, pick either side and open a free bout. Check that the gear and team colors match the lineup, that long names wrap, and that both odds and the stake remain usable on a 375 px phone.

### [141 · Paint the missing common metal variants](issues/141-item-metal-art.md)

**Pack, Sutler, Workshop and enemy drops.** A full item page exposes the same base painting with a color filter for many metals. The art inventory has exact Iron and Grave-steel variants for the sword, buckler and plate, while other common weapons rely on shared paintings.

**Prompt.** Start with Iron and Grave-steel spear, axe, mace, bow and staff. Use each original silhouette, matching the field of view of `sword@2.jpg` and `sword@3.jpg`. Give iron a brushed edge and dark rivets. Give grave-steel a cold blue edge and pale engraved bands. Keep wood, cord and leather in their natural colors. Follow `ui/ItemView.tsx` exact-key precedence and retain the existing fallback for other tiers.

**Check.** Inspect the 24 px Hunt drop, Pack tile and large item view side by side. Check normal, reinforced, enchanted and socketed keys. Verify the named reward paintings and gilded weapons keep their identifying details.

---

## December 3 art pass

The December 3 art pass addressed the audit below. Hunt and the Quest Journal have new artwork for five open objectives, with the feast, the discovered hammer and the lit brazier appearing after their story beats. The Second Anvil has its own painting. The Tollkeeper, four Slayer quarry and eight named rewards have distinct arena art.

The Pack now uses paintings for all eight scrap materials and three gems. Sword, buckler and plate gained separate Iron and Grave-steel paintings. Existing named reward paintings represent their original materials. Other gear and metal combinations use a material finish on the shared painting. Three new Workshop banners cover Mining, Fishing and Enchanting.

### Original audit

At `4d44e19`, all 15 illustrated quest entries had an image, and all 47 equipment types had a base painting. The audit identified mood mismatches and artwork shared across different characters or materials.

### Quest art and mood

| Priority | Where | Art task |
| --- | --- | --- |
| High | Quest Journal · The Gaoler’s Supper | Paint an active-quest image to replace the current feast on the open card. [The existing painting](idle/src/ui/art/chronicle/supper.jpg) shows the Gaoler raising a cup over a full spread, while the quest opens with a burned meal and a deadline. Show the cell cook, a scorched pan and the Gaoler’s shadow at the bars. The raised cup fits the completed entry. |
| High | Hunt and Quest Journal · Sound the landing | The [three waiting shades](idle/src/ui/art/chronicle/landing.jpg) establish the ferry landing, but the threat is easy to miss. Frame the underside of the steps, with ripples at the source of the knocks and the gangplank still raised. |
| High | Hunt · The Last Ember | The [brazier painting](idle/src/ui/art/chronicle/last-ember.jpg) has a visible glow before the player lights it. Paint a cold, ash-filled brazier for the open quest. Save the glow for the completed state. |
| Medium | Quest Journal · Beneath the Seventh Seam | The [hammer in the opened seam](idle/src/ui/art/chronicle/seam.jpg) reveals the discovery before the player breaks through. Paint an intact obsidian face with one narrow glowing crack and signs of something striking from within. Save the hammer reveal for completion. |
| Medium | Quest Journal · The Drowned Smith’s Blade | The [upright blade at the waterline](idle/src/ui/art/chronicle/blade.jpg) reads like a recovered relic. Show it below the black water, or show the ghost smith staring down at where it lies. Keep the scene mournful. |

Use the [Tollkeeper](idle/src/ui/art/chronicle/tollkeeper.jpg), [Restless Warden](idle/src/ui/art/chronicle/warden.jpg) and [Glutton](idle/src/ui/art/chronicle/glutton.jpg) as references for dread, exhaustion and menace. The [first Glimpse](idle/src/ui/art/crossing/living-arena.jpg) earns its warm daylight through the memory of the living arena. Keep that scene bittersweet and reserve the brightest light for moments like it. Match each new illustration to the story beat on the card, including whether the threat is still present or the task has been resolved.

### Missing or shared artwork

| Priority | Where | Art task |
| --- | --- | --- |
| High | Hunt · The Tollkeeper bout | Create a distinct arena silhouette that matches his quest portrait. The bout currently renames the Shade Reaver and uses its fighter kit. Carry over the sodden hood and stooped posture, with the equipped weapon and shield readable at arena scale. |
| High | Hunt and Slayer · Slayer quarry | Give the Mire Lurker, Cinder Husk, Pale Banshee and Chained Gaoler distinct looks. They currently use the Huntress, Breaker, Frost Mage and Executioner kits respectively. Use river weeds and a trident, cracked slag armor, a pale ragged outline, and a chain-heavy silhouette with a flail and tower shield. Use the same identifying details in the Hunt portraits and bouts. |
| Medium | Pack, Sutler, Workshop and loot previews · equipment metals | Paint missing material variants, starting with common Iron and Grave-steel weapons, bucklers and plate, then the named quest and Slayer rewards at the tiers where they first appear. The only exact above-Bronze paintings are Obsidian rapier, longbow and heavy crossbow. The rest reuse a base image, with higher tiers of those three also able to reuse Obsidian. Use the [ore paintings](idle/src/ui/art/chronicle) as material references. Keep each weapon’s silhouette and framing steady across tiers. |
| Medium | Pack and Workshop · scrap | Use the existing Bronze scrap painting and paint matching pieces for the other seven materials. Pack entries currently show the same ore chunks as Mining, even for salvaged gear. Keep the colors aligned with their matching ore and gear. [Bronze scrap reference](idle/src/ui/art/items/scrap.1.jpg) |
| Medium | Arena · quest and Slayer weapons | Create visible silhouettes for the Boilerman’s cleaver, Widow’s edge, Ferryman’s gaff, Warden’s pike, Seam-breaker, Glutton’s fang, Barbed lash and Mourning bow. Their inventory paintings exist, while the arena draws their base weapon shapes. Use the item paintings as the design references. |
| Low | Pack and Workshop · socket gems | Paint Ruby, Sapphire and Onyx in the same still-life style as the [battle gear](idle/src/ui/art/items/sword@1.jpg). They currently use the same flat diamond shape with different colors. Give each a distinct cut or highlight so Onyx reads at thumbnail size. |
| Low | Workshop · Mining, Fishing and Enchanting headers | Paint wide station views to match the [Smithing](idle/src/ui/art/guide/workshop-smithing.jpg) and [Cooking](idle/src/ui/art/guide/workshop-cooking.jpg) headers. The three stations currently enlarge square Chronicle art. Carry the pick, hook and lantern motifs into scenes that read at both banner and tile crops. |

### Visual consistency

- Use the [Chronicle paintings](idle/src/ui/art/chronicle) for story cards and the [Drowned Temple](idle/src/ui/art/stages/temple.jpg), [Molten Forge](idle/src/ui/art/stages/forge.jpg) and [Elysian Garden](idle/src/ui/art/stages/garden.jpg) for each location’s palette. Carry flooded teal stone, orange slag and cold violet moonlight into related scenes so the same place is recognizable across the game.
- Keep quest art painterly, with weathered materials, deep shadows and a clear point of focus. Put the key face, object or threat far enough inside the frame to survive the square Journal thumbnail and the wider Hunt crop. Use restrained warmth for relief and practical scenes such as cooking. Use uneasy lighting, posture and framing for danger or grief.
- Keep inventory art to one well-lit object against a dark background. Use the same object silhouette and material cues in the arena, where broader outlines and simpler details help it read at fighting distance.
- Check new art in its actual phone and desktop crops. Verify that quest captions remain readable over the image, that item materials are distinguishable at thumbnail size, and that enemies can be recognized by silhouette in the arena.
