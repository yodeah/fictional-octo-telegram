# Ash & Obol update log

### 2026-12-27 22:38 +0100 · The showcase moves to a lava arena

The four gladiators of the showcase now fight in a round pit over flowing lava, with brass inlays, glowing grates, gates, broken pillars and fire bowls. The lava moves, and if a device can't keep up the page leaves out parts of the arena by itself, never the fighters.

**Check:** open [the showcase](https://yodeah.github.io/fictional-octo-telegram/idle/showcase.html) on a phone and a computer, watch a bout and look at the numbers beside the score: frames a second, work per frame and the step (0 is everything).

### 2026-12-27 21:33 +0100 · What comes next in the showcase

The plan for the gladiator showcase is set: a fighting pit over flowing lava, two new fighters with axe and shield and with sword and dagger, and more kinds of attacks for the four who are there. Nothing has changed on the page yet.

**Check:** read [the plan](docs/showcase-plan.md).

### 2026-12-27 21:22 +0100 · A lighter showcase

The four gladiators stuttered on phones, because the page kept unpacking far more pictures than it showed. It now unpacks each pose just before you see it, more than ten times less work. The line under the arena shows the frame rate and how long each frame takes.

**Check:** open `/idle/showcase.html` on your phone, let a bout play to the end and read the numbers at the bottom.

### 2026-12-27 20:51 +0100 · Four gladiators, two against two

A page of its own now shows our sculpted gladiators in a real bout: heavy crossbow and flail against war hammer and sword. Every step, blow, stagger and fall is new, and the weight of a weapon decides how far a man is thrown. The fighters and the rules in the game itself are the same as before.

**Check:** open `/idle/showcase.html` on a phone or a computer. Bouts restart by themselves; try **Slow motion** and watch the chain and the crossbow man's reload.

### 2026-12-27 20:05 +0100 · The crossbow man

A second new gladiator is painted, still apart from the game: spiked helmet, mail and scales, and a crossbow as heavy as a tower shield. He braces to shoot, is thrown back by the shot, then puts his foot in the stirrup and draws the string with his whole back. When someone gets too close he swings the butt at them.

**Check:** nothing to play yet. In the repository, look at the pictures in `idle/public/sprites/showcase/arbalest/`.

### 2026-12-27 19:35 +0100 · The flail man

A new gladiator is in the making, apart from the game for now: horned helmet, fur, a small round shield and a spiked ball on a chain. The ball swings by its own weight, so it trails behind his arm, whips past his target and drags him after it. He will soon fight in a showcase you can open and share.

**Check:** nothing to play yet. In the repository, look at the pictures in `idle/public/sprites/showcase/flail/`.

### 2026-12-27 17:53 +0100 · A smaller download

The game saves itself on your device so you can play offline. It now leaves out the pictures and pages of our art experiments, which would have added tens of megabytes. Everything you can play still works without a connection.

**Check:** open the game once, switch your connection off and reload. The hunt and the Fight Sim still start.

### 2026-12-27 17:42 +0100 · What comes next for the fights

Next, struck fighters will react to the kind of weapon that hit them. After that, the short pause on a hit will come alive: the struck fighter trembles, the weapon sinks in and heavy blows hold longer. Fighters will also stand side by side more often, so you can see who hit whom.

**Check:** Nothing in the fights has changed yet. To see the starting point, open Sun & Tide in Fight Sim, slow it to 0.5× and compare the pause after a light hit with the pause after a heavy one.

### 2026-12-27 17:36 +0100 · Blows with weight behind them

A new experiment beside the game shows a slash, a shield slam and a two-handed hammer animated from the legs up, next to today's versions, and a two against two bout where one side fights each way. Everything he carries and wears now weighs something: his body shifts to balance it, the armor gives on its straps, and the hammer has to be heaved up by the whole man. The weight and speed of the blow also decide how far the other man is thrown and how long he reels.

**Check:** Open `team-fight.html` and switch between New vs today, All new and All today. For a closer look, open `blow-compare.html`, press Hammer and lower Speed.

### 2026-12-27 16:28 +0100 · Varro, sculpted

An experiment stands beside the game: Varro sculpted anew, with a crested helmet, eyes that burn behind the grille, a gilded tower shield and a gladius. He makes the same moves as the Varro you know, so you can put the two side by side, turn them round and slow them down. Or let them fight.

**Check:** Open `varro-compare.html`, try Slash and Run with Turn on, then press Watch them fight.

### 2026-12-27 15:38 +0100 · Axe heads no longer turn over mid-swing

When a fighter swung toward you or away from you, the axe head could mirror to the other side of its handle as the swing started. It now stays on one side from the raise to the follow-through, and so do the heads of swords, curved blades and war hammers.

**Check:** In Fight Sim, choose 1 v 1 and give both fighters an axe in both weapon slots. Slow playback to 0.5× and watch a swing where the fighters stand one above the other.

### 2026-12-27 14:17 +0100 · Axes strike with the edge

Axes, swords, curved blades and war hammers now come down with their cutting edge or striking face first, whichever way the fighter faces. At the moment of a hit you can see the head land on your opponent, even when they stand in front of it.

**Check:** In Fight Sim, open Sun & Tide, set both of the first fighter’s weapon slots to war maul and both of the second’s to spear. Watch the 71-damage critical at 0.5× for the maul head on the spearman.

### 2026-12-27 13:36 +0100 · Blades and hammer heads meet their target

Cuts and slams now follow the opponent who takes the hit. The weapon, its trail and the blood meet at the same spot, even when the opponent steps into the swing late.

**Check:** In Fight Sim, equip an axe against a spear in Sun & Tide. Slow the bout to 0.5× and watch the axe head sweep across the opponent’s shoulder.

### 2026-12-27 13:23 +0100 · Spear thrust comparison

You can see the new grip in the opening exchange of a seeded duel. As the maul rises, the spearman draws his point back and then drives it into the opponent’s torso.

**Check:** Open Sun & Tide in Fight Sim and equip war maul and spear in both slots on their respective sides. Slow playback to 0.5× and watch the first hit for 18 damage.

### 2026-12-27 13:13 +0100 · Long weapons at close range

Spearmen draw the shaft back through their hands as an opponent closes in. Tridents and tide lances follow the same motion, and a duelist lifts the rapier point to make room for a short jab. You can see the point come forward at contact and draw back as the fighter recovers.

**Check:** In Fight Sim, open Sun & Tide and set both weapon slots to war maul for the first fighter and spear for the second. At 0.5×, watch where the spear point sits before the first thrust and where it lands.

### 2026-12-27 13:03 +0100 · Fight animation review

The next animation pass starts with where each weapon meets its target. The plan then covers how fighters react, plant their feet and return to guard, with side-by-side pictures for each change.

**Check:** In Fight Sim, open Sun & Tide and give the first fighter a war maul and the second a spear in both weapon slots. Watch the first thrust at 0.5× for the starting comparison.

### 2026-12-26 13:55 +0100 · Dust and rings stay on the floor

When a maul lands, the bright ring, dust and flying chips spread beneath the fighters so you can see the struck gladiator’s legs. The rings from a Dash-strike, a blink, a boon or a boss’s howl also stay on the floor. Sparks from a block still flash at chest height.

**Check:** In Fight Sim, choose War maul as a fighter’s main weapon and slow the bout to 0.5×. Watch the white ring spread out from under the struck fighter.

### 2026-12-26 12:05 +0100 · Weapons come down

You can now see a blow fall. A maul, glaive or greatsword is held high, tips over and sweeps down faster and faster into the hit, and lighter blades snap through a shorter way. Until now every weapon stopped half lowered for a moment and then jumped to the end of its swing in a single frame. Thrusts, kicks and shield bashes drive forward the same way, and who wins is the same as before.

**Check:** in the Fight Sim, give one fighter the glaive or maul and slow the bout to 0.5×: the weapon travels all the way from the shoulder to the body.

### 2026-12-26 11:31 +0100 · Every arena has its own ground

You can now tell the arenas apart by the floor alone. The Drowned temple has curved flags round its seal with shallow water standing over them, the Molten forge has rows of long stones with iron grates and drifts of cinders, and the Elysian garden is mostly turf and clover closing over the old paving. The dark grid that lay under every fight is gone, so the fighters stand out more; the new ground slows and hurts nobody.

**Check:** in the Fight Sim, switch Map between Drowned temple, Molten forge and Elysian garden and compare the floors, best on a phone.

### 2026-12-26 11:12 +0100 · The last blow knocks them down

The blow that kills now throws its victim at once: chest open, head back, arms and weapon flung, and then over in one smooth fall. Until now the dying fighter snapped upright into a guard, stood there through the pause and only then began to tip, in visible steps. Creatures are thrown along the blow too, and who wins is the same as before.

**Check:** in the Fight Sim, watch the last blow of a bout with any weapon; slow it to 0.5× to see the body go over from the first instant.

### 2026-12-26 10:33 +0100 · Swings no longer hide the fighters

The pale arc of a swing now passes behind the bodies instead of over them, so at the moment of a heavy cut you see who was hit, their armor and the blade. A thin bright line still shows where the blade went. It helps most in 2v2 bouts and against a boss, whose bite used to blot out your champion, and the copies left by a dash now stay behind the one who dashed.

**Check:** in the Fight Sim, give one fighter the falx or greatsword and watch the other at each heavy hit; slow it to 0.5× to see the head and armor stay visible.

### 2026-12-26 10:11 +0100 · Blows throw the body

A fighter who is hit is now thrown over along the blow and comes back up, even in the middle of a swing or while staggered. Until now most hits landed on a body that did not move at all. A maul or a kick throws furthest and an arrow or a glance only a little, big creatures give less, and who wins is the same as before.

**Check:** in the Fight Sim, pick the maul for one fighter and watch the other at each hit; slow it to 0.5× to see the body go over and come back.

### 2026-12-26 09:45 +0100 · A camera for arena fights

Nothing changes in the game. A new tool for the people building it plays a Fight Sim bout and saves pictures of a chosen moment, such as the first heavy hit, at desktop and phone size. The coming improvements to the look and feel of the arena will be compared with it, before and after.

**Check:** in `idle/`, run `node tools/fight-capture.ts --event "first heavy hit" --seed 7 --out captures` and open the pictures.

### 2026-12-26 09:11 +0100 · First arena round finished

Nothing changes in the game. The finished instructions for the first round of arena fight work were cleared from the project notes.

**Check:** `docs/next-stages.md` no longer lists the first arena round.

### 2026-12-26 09:02 +0100 · A dodge starts the next exchange

Duels between champions no longer stall after a dash: a blade slips round a swing and straight back in, and an archer or caster who rolls away answers with a much quicker shot. Several arena weapons and two named weapons, Keening and The climb, were retuned to keep fights even.

**Check:** watch a bout between two builds with a Dash and look for the quick return blow; in the Encyclopedia, search for dashes.

### 2026-12-26 07:54 +0100 · The winner stays standing

A fallen caster's bolt or a fallen archer's arrow can no longer kill the winner after the bout is over. It now flies past and ends at the wall, and the result of a bout is the same as before.

**Check:** in the Fight Sim, run Stormcaller against Stormcaller a few times and see that only one of them falls.

### 2026-12-26 07:44 +0100 · Armor closes at the waist

Lunging, staggering and falling fighters no longer show a bare midriff: every armor now reaches down to a belt in its own plates, bands, scales, cloth or fur. Fighters without armor look as before.

**Check:** wear plate, scale or a pelt, watch a hunt and look at the waist in a lunge.

### 2026-12-26 07:35 +0100 · Quieter automated checks

Nothing changes in the game. The automated checks now run at low priority and use at most three quarters of the processor, so the computer building the game stays usable.

**Check:** start `npm test` in `idle/` and keep browsing or play a video while it runs.

### 2026-12-26 07:26 +0100 · Fighters are dressed from behind

Seen from behind, a fighter now wears a cloth under the belt, two crossed straps over a bare back, and armor with its own back plates and buckles. A shaved head has ears and a hairline.

**Check:** watch a bout and look at the fighter nearest you; try leather, plate and vestments in the Fight Sim.

### 2026-12-26 00:57 +0100 · Code rebuild finished

The work of reorganising the game's code is complete, with your save and the fights unchanged.

**Check:** open the game and carry on with your gladiator.

### 2026-12-26 00:49 +0100 · The code passes the strictest type checks

An under-the-hood cleanup: the game's code now passes the strictest type checks. Nothing should look or play differently.

**Check:** load your gladiator, hunt, open each tab and watch a Pit bout.

### 2026-12-26 00:24 +0100 · Save failures are never silent

Training, the Pit, your Sworn and boss duels now tell you when a change could not be saved, and do not claim success.

**Check:** hunt, finish a quest, forge, buy and train, then reload and see that everything stayed.

### 2026-12-26 00:08 +0100 · Hunt and Pack wait for the save

Hunt and Pack choices now report success only once they are saved, and Undo takes a sale back only once.

**Check:** hunt, equip something, sell an item, press Undo and reload.

### 2026-12-25 23:53 +0100 · Stray copies removed from the project

Duplicate copies of some notes, made by file syncing, had been added to the project by mistake and are gone again. The game is unchanged.

**Check:** open the game and see that your gladiator is there.

### 2026-12-25 23:47 +0100 · Arena art code reorganised

The code that paints fighters and creatures is now split into smaller files. They look as before.

**Check:** run a Fight Sim duel and a hunt, on phone and desktop.

### 2026-12-25 22:40 +0100 · Arena renderer split into smaller parts

The code that paints the arena is now several smaller files. Fights look and play as before.

**Check:** run a Fight Sim duel on the temple map and one hunt.

### 2026-12-25 22:16 +0100 · Catacombs rooms count only once saved

If a room's result cannot be saved, the Catacombs now says so instead of reporting it cleared, and the room waits to be settled.

**Check:** start a Catacombs run, reload during a fight, and see the room's outcome once before you resume.

### 2026-12-25 22:11 +0100 · Fight engine split into smaller parts

The arena simulation is now several smaller files. Fights play exactly as before.

**Check:** start a hunt, then run a Fight Sim duel, also offline after a reload.

### 2026-12-25 22:04 +0100 · Cinder Pit payments stick

A win or loss in the Cinder Pit is now announced only once it has been saved. If saving fails you are told, and the stake stays open.

**Check:** place a stake in the Pit, reload during the bout, and see one result and one payment.

### 2026-12-25 21:51 +0100 · Gloam attacks settle in one step

The Gloam result you watch now comes from exactly what was saved. If the save fails, nothing is spent and no bout is shown.

**Check:** open the Gloam, attack a rival, watch the bout and confirm that one energy is gone.

### 2026-12-25 21:43 +0100 · Watched bouts report the deciding blow

A watched fight's time and damage totals now stop at the deciding blow, the same as when you skip it.

**Check:** watch a Pit or Gloam bout to the end, then look at the time and damage under the verdict.

### 2026-12-25 21:36 +0100 · The Cinder Pit's guide moves in with the Pit

The Cinder Pit's guide and styles now live with the Pit screen's code. Nothing looks or reads differently.

**Check:** open the Cinder Pit, tap ?, read "Read the odds" and press Back.

### 2026-12-25 21:30 +0100 · One bout engine behind the Pit, Gloam and Catacombs

The Pit, the Gloam and the Catacombs now run their bouts through the same shared code. Fights and odds play out as before.

**Check:** place a Cinder Pit wager and watch it, attack in the Gloam, and clear a Catacombs room.

### 2026-12-25 21:19 +0100 · Sturdier Sutler purchases

Buying from a Sutler's stock list works as before, and a purchase that cannot be saved takes no obols or stock.

**Check:** open the Sutler, buy an item and reload; it is in your Pack once.

### 2026-12-25 21:15 +0100 · Sturdier arena loading

If the arena files arrive incomplete, the game now tries again on the next load instead of keeping a broken arena. Fights look and play as before.

**Check:** start a hunt and watch a Cinder Pit bout.

### 2026-12-25 21:09 +0100 · Catch-up and saving reorganised

The code that catches your shade up after time away and saves your actions now runs apart from the screens. Play is unchanged.

**Check:** close the game for two minutes and reopen it to see the away report, then buy from the Sutler and reload.

### 2026-12-25 21:00 +0100 · Saving moves out of the screens

Saving works as before; the code behind it is now separate from the screens, with more tests around failed writes, deletion and imported codes.

**Check:** create a shade, reload, and it is still there. Import a save code from Shade and the imported gladiator stays after a reload.

### 2026-12-25 20:57 +0100 · Ash & Obol is built from the main branch

The game is now developed and published from the repository's main branch. Its address and your save stay as they were.

**Check:** open the game at the same address and see that your gladiator is there.

### 2026-12-25 20:52 +0100 · Workshop guide moves in with the Workshop

The Workshop's Encyclopedia articles and styling now live with the Workshop screen's code. Nothing looks or reads differently.

**Check:** open the Workshop, then search "smithing" in the Encyclopedia; both should look and read as before.

### 2026-12-25 20:44 +0100 · Recorded bouts guard your fights

Wagers, pairs, boss rooms and trapped rooms are now recorded and checked to replay the same way while the arena code is reorganised. Nothing changes in play.

**Check:** run `node --test tests/arena-bouts.test.ts` in `idle/` and look for eight passing cases.

### 2026-12-25 20:29 +0100 · Back and arena loading checks

The tests now check that Back closes an open overlay and skips a stale entry. They also check that the arena can retry after a script fails to load.

**Check:** run `node --test tests/browser-coverage.test.ts tests/hit-stop-views.test.ts` in `idle/` and look for eleven passing cases.

### 2026-12-25 20:21 +0100 · Purchase and fight checks

The tests now follow a Sutler purchase through a failed save and a successful retry. They also check a seeded Pit bout, a Catacombs room and the moment Shield Bash appears in its demonstration.

**Check:** run `node --test tests/session-contract.test.ts tests/arena-contract.test.ts` in `idle/` and look for five passing cases.

### 2026-12-25 20:08 +0100 · Check the contents of a save

Ash & Obol now checks your Pack, equipment, training and active fights before restoring a save. If a pasted code comes from a newer version, the game asks you to update before trying again.

**Check:** open Shade and import a code from an older gladiator. Check your gear and Pack after the page reloads.

### 2026-12-25 19:58 +0100 · Save restoration checks

The save tests now cover a gladiator from the first release, a legacy Pit wager and a current hunt with a Catacombs fight in progress. Each case checks that a code, a backup and a local save give the same result after two reloads.

**Check:** run `node --test tests/save-fixtures.test.ts` in `idle/` and look for three passing cases.

### 2026-12-25 19:49 +0100 · Safer save imports

Shade and the recovery screen now check a pasted save code before replacing your gladiator. A code missing equipment leaves your save and backup intact. Older codes still restore training and return an open Cinder Pit stake once.

**Check:** open Shade, paste a save code with its last few characters removed and choose Import and replace. Look for an error and check that your gladiator is still there.

### 2026-12-25 19:36 +0100 · A quicker answer to a dodge, held back

A change that lets a dodge lead straight into the next exchange is written, but it unbalances some weapons, so it is not in the game yet. Fights play as before.

**Check:** nothing to see in the game yet; `issues/161-dead-time-after-dash.md` has the numbers.

### 2026-12-25 19:04 +0100 · Small arena faults written down

Sixteen small faults seen while the arena was being improved are now queued, from hats that lose their face to name panels that cover the stands. Nothing in the game changes yet.

**Check:** open `fighting-ideas.md` and look for the rows marked “parallel run”.

### 2026-12-25 19:00 +0100 · Read a fighter by their outline

Fighters now show what they are doing by their shape. They lean and pump their arms on the run, stretch into one long line in a dash, stand open with head back and knees caving when staggered, and fold around a blow with the weapon arm knocked out of guard.

**Check:** open the Fight Sim, start a bout, and watch the opening run, the dashes and the first STAGGERED fighter.

### 2026-12-25 18:53 +0100 · Heavy blows land in the hunt

Heavy and critical blows now hold the picture for a split second in the live hunt, as they do in a watched bout, and the fight then quickly catches up. The enemy still falls exactly when the hunt makes the kill. With reduced motion, the hunt plays without the holds.

**Check:** open Hunt, watch for a CRITICAL or heavy blow and see the picture freeze for an instant; the enemy should fall as its life bar empties.

### 2026-12-25 18:49 +0100 · Enemy heads from every side

Enemy heads now hold up from every side: eyes sit on the face, horns, ears and feathers show as two, and helms, hoods and hair wrap round to the back. You see it on the hunt's enemy portraits, and in bouts against the Mire Lurker, Cinder Husk, Banshee, Chained Gaoler and Tollkeeper.

**Check:** open Hunt and look at the enemy portraits, from the Restless Shade's horns to the Banshee's hood.

### 2026-12-25 16:04 +0100 · Consistent trade ranks

Quests and the Workshop now use one place to look up the XP needed for each trade rank. The thresholds are unchanged, and your current save still works as before.

**Check:** open a Workshop station and compare the rank shown there with the same skill in a quest requirement.

### 2026-12-25 15:34 +0100 · Checks for arena fights

New automated checks follow a seeded fight from the first step to the final fall. They check the fighter details used by the game and run before each commit. Your gladiator’s abilities and fight results stay the same.

**Check:** open Fight Sim, begin a duel and watch the health bars through the final blow.

### 2026-12-25 15:22 +0100 · A plan for safer saves and consistent fights

The new development plan starts with checking that a pasted save code will load before it replaces your gladiator. It also covers how to check that watching or skipping a fight gives the same result. This update leaves your save and the rules of combat unchanged.

**Check:** start a hunt in Lanternfall, reload the page and look for the same gladiator still hunting.

### 2026-12-25 14:46 +0100 · The ring lit like a stage

The middle of the floor is now the brightest ground, while the stands, far shore and edges sink into a haze of each arena's own color. Scenery has softer, finer outlines, a dimmer gold rim and calmer fires, and half as much litter, different in each arena.

**Check:** open the Fight Sim in the Drowned Temple, Molten Forge and Elysian Garden and squint: the fighters should stand out before anything else.

### 2026-12-25 14:42 +0100 · Shots that kick

Every shot now has weight: crossbows jump up and back, stand empty, then take a new bolt or are worked by their lever, and an archer's string hand flies wide and reaches back for the next arrow. Casters step into the spell and keep the head of the staff high.

**Check:** in the Fight Sim, choose Crossbow or Repeating bow as a main weapon, or open Armory exhibition, and watch the moment after each shot.

### 2026-12-25 14:39 +0100 · Robes all the way round

Mages now wear a real robe from the front, side and back, instead of an apron over trousers or a flat box. The hem follows the legs: it trails on the run, opens at a slit on a long step, and lies flat when its wearer falls.

**Check:** open Catacombs, pick Livia and descend. Or in the Fight Sim set Armor to Ember vestments or Rime-woven robe, then watch the fighters turn and run.

### 2026-12-25 14:36 +0100 · Shadows on the floor

Fighters and creatures now throw their own shadow across the floor, with a small soft shadow left under their feet. Each arena's light lays it at its own angle and length: longest and faintest in the garden, darkest in the forge. Falling and leaping bodies take their shadow with them, and creatures climbing out of the floor have none until they stand.

**Check:** run a Fight Sim bout in each of the three arenas and watch the floor down and to the right of the fighters during a run, a lunge and a fall.

### 2026-12-25 14:23 +0100 · A crowd in the stands

The temple, forge and garden arenas now have curved stone stands full of the dead behind the ring, in place of the ghosts floating on the water. They sway, lean in when a fighter is near death and jump up with raised arms at a kill. The far-side waterfalls and lava falls are gone, and the stands hide much of the old backdrop.

**Check:** open the Fight Sim, try each map and watch behind the ring, especially at the first kill.

### 2026-12-25 14:17 +0100 · Blows you can read

Every melee blow now has three clear pictures: the weapon drawn back as the shoulders turn and the front foot lifts, the hit, and a follow-through held before the guard returns. Thrusts no longer look the same from start to finish, and on the champions heavy weapons hang longer at both ends. Fights play out exactly as before.

**Check:** open the Fight Sim, choose **Sun & Tide** and watch the tide lance pull back past the chest, drive out and end in a deep lunge.

### 2026-12-25 14:11 +0100 · A helmet that looks where its wearer looks

The crested helmet of Varro, the Pit Champion and eight hunt enemies now reads from every side. From the side you see the barred face plate in profile, from behind a flared neck guard, and a fallen fighter lies with the face plate up.

**Check:** open the Fight Sim, set the mode to 1 v 1, and watch the helmets as the fighters turn and when one falls.

### 2026-12-25 14:07 +0100 · Enemies wear their armor

Hunt enemies now wear the armor they have and drop: fur pelts on the Shade Reaver, Garden Reaper and Mire Lurker, steel hoops on the Drowned Centurion, a bronze cuirass on the Slag Marksman, scales on the Cinder Husk and a cinder mantle over the Pale Banshee's gown. Over armor, an enemy's cape hangs lower, so the back of the armor shows.

**Check:** open **Hunt** and compare the portraits of the Restless Shade, Shade Reaver and Drowned Centurion.

### 2026-12-25 13:59 +0100 · No more line behind the ring

The far hills in the Elysian garden and Molten forge now fade into the water instead of ending in a straight line across the picture. The fainter hard edges on the Drowned temple's far ridge, sunset and drifting mist are gone too.

**Check:** open the Fight Sim, pick each arena in turn and look just above the water, left and right of the ring.

### 2026-12-25 13:41 +0100 · Bars show under the name panels

On a smaller desktop window, a fighter standing just under a name panel had no health bar at the start of a 2v2. The bar now slides down below the panel, over its own fighter's chest, so all four show.

**Check:** open the Fight Sim in a window about 1024 wide and look at the two fighters furthest back before you begin the bout.

### 2026-12-25 13:34 +0100 · Health bars stay with their fighters

In duels and 2v2 bouts each health bar now hangs just above its own fighter's head, with a small pointer down to it, instead of jumping up over whoever stands behind. When a crowd forces a bar higher, a thin line leads back to its owner, and bars no longer slide in behind the name panels.

**Check:** open the Fight Sim, begin a 2v2 bout and watch the bars through the opening and a clash.

### 2026-12-25 13:24 +0100 · Fight improvements, several at a time

Nothing looks or plays differently yet. The 56 planned improvements to the arena fight are now sorted into five rounds, so several can be made at once without getting in each other's way. First come clearer blows, enemies who wear their own armor and a crowd in the stands.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-25 13:23 +0100 · Artwork review

The artwork review found eight places where a picture could help players recognize a foe, a piece of gear or a quest delivery. The task list now includes portraits for Gloam rivals and the six Catacomb creatures, along with new scenes for two deliveries on Hunt.

**Check:** open the artwork review in `tasks.md` and compare the Catacomb creatures entry in the Encyclopedia with the portraits you see at the doors in practice.

### 2026-12-25 13:18 +0100 · Heads up, backs straight

Fighters in guard now stand like strong people: the head sits above the shoulders on a proper neck, the back is nearly upright, and capes and spare weapons hang close behind. Archers' hoods are rounded and frame the face from every side instead of turning into a blade when seen from the side. Feet stay wide, weapons stay up, and fights play out exactly as they did.

**Check:** open the Fight Sim and look at the fighters before pressing Begin duel, then watch them walk and strike.

### 2026-12-25 13:04 +0100 · Weapons up

Fighters waiting with a melee weapon now look ready to use it: blades are held up in front with the flat toward you, axes, maces and hammers ride ready to fall, and the free hand reaches out open instead of hiding by the head. Each kind of weapon also has its own small waiting habit, such as a circling point or a shoulder roll. Fights play out exactly as they did.

**Check:** watch the start of a Fight Sim bout or a live hunt and look at the fighters while they stand and walk.

### 2026-12-25 12:31 +0100 · Cuts come down

Swords, axes, maces, glaives and the other slashing weapons now rise over the shoulder, cut down across the opponent with the body's weight behind them, and finish low before returning to guard. Light blades flick from the shoulder, axes and maces drop in hard, and two-handed weapons swing right round from behind the back, with a trail that follows the blade. Fights play out exactly as they did.

**Check:** watch a Fight Sim bout or a hunt with a sword, axe or greatsword and follow one swing from windup to guard.

### 2026-12-25 12:17 +0100 · A real fighting stance

Every gladiator with a blade, haft or point now fights low, feet apart and shoulders turned, with the weapon held up on guard and the free hand leading. Lunges bend the knees deeper, and hands stay on their grips. Bows, slings, javelins and staves stand as before, and fights play out exactly as they did.

**Check:** start a hunt or a Fight Sim bout with swords, spears or axes and watch the guard, the lunge and the recovery.

### 2026-12-25 11:58 +0100 · A whole body without armor

A gladiator without armor now has shoulders, a chest and stomach, and a loincloth that goes all the way round, so the arms no longer float beside a thin torso. The black holes that showed in the arms of every gladiator, armored or not, are gone.

**Check:** open **Enter Lanternfall** with a new gladiator, turn the figure on the **Pack** screen and watch a hunt.

### 2026-12-25 11:46 +0100 · Fighters get better poses first

Every weapon, armor and hunt enemy was checked pose by pose, and the repairs now come before everything else. Nothing has changed in the game yet. First in line are a whole body for gladiators without armor, cuts that come down across the opponent, and enemies who wear the armor they carry.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-25 11:41 +0100 · Every fighter on one review page

Nothing looks or plays differently yet. Work on better-looking fights now has a behind-the-scenes page that shows every weapon pose, armor and enemy side by side, as they are and as black shapes, and points out the ones that look too alike.

**Check:** open **Changelog** on the start screen and read this entry; fights look as they did.

### 2026-12-25 11:32 +0100 · Better-looking fights come next

The look of the fight is now first in line, and nothing has changed in the game yet. Planned first are rounder, better shaded fighters who stand low and ready, a crowd of the dead in curved stone stands, and floors that set the **Drowned temple**, **Molten forge** and **Elysian garden** apart. Rare weapon finishers and a properly staged killing blow follow.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-25 11:17 +0100 · You can see who Judgement hits

The **Pale Warden’s** pillars of light no longer turn the picture white. Soft light now falls from above behind whoever stands in it, a ring marks each struck circle, and a short glow stays on the flagstones, so you can see your champion, the Warden and who was hit.

**Check:** open **Catacombs**, descend the Pale Descent to the Pale Warden and watch Judgement go off after the circles fill.

### 2026-12-25 08:30 +0100 · A steady camera in the Catacombs

On a phone, a new wave or the end of a boss introduction no longer makes the picture jump: the camera pulls back quickly but smoothly, comes closer again slowly, and keeps your champion in view. It is calmer on a wide screen too.

**Check:** on a phone held upright, open Catacombs, descend the Flooded Stair and watch the waves climb out, then the Gate Hound’s introduction.

### 2026-12-25 08:05 +0100 · The Bellows Keeper gets his chimney back

The chimney on the **Bellows Keeper’s** back is whole from every side, with its flame and sparks showing instead of ending in a flat cut. The glows around the Catacomb creatures, such as his ladle of molten iron, the **Pale Warden’s** lantern and the **Gate Hound’s** fire, no longer stop at a straight edge either.

**Check:** add `sprite-preview.html` to the game’s address, set **Show** to **Bellows Keeper** and **Facing** to **Front**, and look above his shoulder. In the **Catacombs** he waits at the end of the Furnace Galleries.

### 2026-12-25 07:54 +0100 · Thirteen Catacombs improvements queued

A close look at the **Catacombs** led to thirteen planned improvements, and none of them is changed in the game yet. The most important: on a phone, the picture will no longer jump when new creatures climb out of the floor. Better-looking **Ash Hounds**, **Tomb Brutes** and **Grave Wisps**, a proper robe for the **Pale Warden** and robes that go all the way round your mage are planned too.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-25 07:53 +0100 · Your shade has a face

Your gladiator now has eyes, brows, a nose, a mouth and ears that turn with the head, and the loose slivers that stuck out in profile are gone. **Cropped** hair stands thick with a ragged fringe, **Braided** hair lies flat with a long plait down the back, and a **Shaved** head keeps a faint shadow.

**Check:** start a hunt with no helmet on and tap **Watch a kill**; the eyes close when your shade falls. On the new-gladiator screen, change **Hair style** and compare the three.

### 2026-12-24 20:53 +0100 · The sacred flame stays out of your face

In the **Elysian Garden**, the flame on the center column now turns faint together with the column when a fighter stands behind it, so you can see who is there. Tall stone and the flame fade out and back smoothly instead of switching at once.

**Check:** open **Fight Sim**, pick **Elysian garden**, begin a duel and watch a fighter pass behind the middle column.

### 2026-12-24 20:19 +0100 · Staggered blades stay on the sand

A **staggered** fighter's weapon no longer sinks through the floor: the point rests on the sand, a flail or lash drags its chain out along it, and bows lie level. Weapons carried on the back stay above the sand too, as do the **Bellows Keeper**'s hammer and hook.

**Check:** open **Fight Sim**, give a fighter a **Spear** or **Flail**, and watch the weapon when **STAGGERED** shows over them.

### 2026-12-24 20:06 +0100 · Shields have some weight to them

**Bucklers**, **round shields** and **kite shields** are now solid from every side, with a thick rim, a swelling face and the boss on top. Seen side-on they no longer fall apart into thin loose lines. A kite shield carried on the far side now shows its wooden back and grip.

**Check:** open **Fight Sim**, give one fighter a **Round shield** and the other a **Kite shield**, and watch them square up left and right.

### 2026-12-24 19:55 +0100 · Cancel clears the anvil

Cancelling an order in **Smithing** now takes it off the anvil for good. Before, the scrap came back but the order stayed and still forged the gear.

**Check:** start an order, tap **Cancel**, then wait out the time it had left and reload. The anvil stays cold and no gear reaches your Pack.

### 2026-12-24 19:44 +0100 · The anvil remembers your metal

**Smithing** now opens on the metal and pattern of your last order, even after a reload. With no order yet, it picks the best metal you have scrap for and the pattern of the weapon in your hand. While **A patch for the hull** still needs its buckler, a note under the menus asks for a **Bronze** one.

**Check:** forge something in a higher metal, look at **Mining**, then return to **Smithing**.

### 2026-12-24 19:28 +0100 · Long names fit on phones

A shade with a long name no longer pushes numbers off a phone screen: on **Highscores** the name wraps and every column, **Total XP** included, stays on the card. On **Hunt** both life bars stay the same width and show their numbers, and the name also fits at the top of the screen, in watched bouts, shade profiles and the **Gloam** ladder.

**Check:** on a phone, make a shade with a 24-letter name, then open **Hunt** and each **Highscores** tab.

### 2026-12-24 19:18 +0100 · A raid is worth watching again

Rival shades now raid you about **once a day**, or two or three times while you are **Bloodmarked**, and never more than 3 times a day (6 while marked), where a strong shade used to be raided hundreds of times. Only rivals close to your level come for you, so the away report is short enough to read and each replay is worth a look. Fewer raids also means less **Infamy** from driving raiders off and fewer obols lost.

**Check:** after a day away, open the report and tap **Watch it** on the closest raid, then find it again under **Raided** on the **Gloam** screen.

### 2026-12-24 18:39 +0100 · Life bars match the fighters

On **Hunt**, your shade’s life bar is now **red** and the enemy’s **blue**, the same colors they fight in. Before, the two were the other way round, so it was easy to watch the wrong fighter.

**Check:** hunt any enemy and compare the ring under each fighter with the two bars below the arena.

### 2026-12-24 18:29 +0100 · Honest gain labels on gear

Gear that makes a risky hunt safe now says so first and then shows the real change in **kills an hour**, instead of a flat +100%. The **Sutler**, **Try on** in the Pack, the suggestions and item pages give the same figure, and name the enemy when no hunt is running. A note reminds you that a safe hunt no longer pays the extra 25% XP and obols.

**Check:** hunt an enemy marked risky, open the **Sutler**, and compare a row that says it makes the hunt safe with that item’s page.

### 2026-12-24 18:13 +0100 · See the whole arena on a phone

The hard dark oval is gone from fights on a phone held upright, so the crowd and the whole floor show, with a soft shade toward the corners. The edge shadow now falls only on the arena itself, never on a fighter, a life bar or a damage number, on any screen.

**Check:** on a phone held upright, open **Hunt** and tap **Full screen** or **Watch a kill**, or start a bout in the **Fight Sim**.

### 2026-12-24 17:58 +0100 · The Tollkeeper can be beaten on a later try

Each challenge of the **Tollkeeper** is now a new fight, so losing to him no longer means losing the same way every time. If you lost to him before this update, your next try replays that bout once more, and the ones after it are new.

**Check:** on **Hunt**, tap **Challenge the Tollkeeper**, lose or close the duel, then challenge him again and compare the damage line under the verdict.

### 2026-12-24 17:48 +0100 · Fifteen arena improvements queued

A close look at the arena’s fighters led to fifteen planned improvements, and none of them is changed in the game yet. The first in line: a **phone** picture without the dark oval, shields that look solid from the side, a real **face** for your shade and a stronger fighting stance. Shorter pauses after a **dash** and heavier blows in the live hunt are planned too.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-24 17:39 +0100 · Seven fixes queued from a playtest

A playtest with eight builds in three browsers found seven things to fix, and none of them is changed in the game yet. The first in line: a lost duel with the **Tollkeeper** replays the same fight on every retry, so some staff users can’t win their way to the Molten Forge. Until that is fixed, changing your gear or stats before you challenge him again gives you a different fight.

**Check:** open **Changelog** on the start screen and read this entry.

### 2026-12-24 17:36 +0100 · Know the payout before you bet

The **Cinder Pit** now shows what a winning bet returns and how much of that is profit before you stake, for the side and amount you have picked. Tap **What the boons do** to read both fighters’ boons first; opening it changes nothing about your bet.

**Check:** open the **Cinder Pit**, open **What the boons do**, then change sides and the stake and watch **Returned** and **Your profit** follow.

### 2026-12-24 17:17 +0100 · See what every errand asks for

The **Encyclopedia** now lists everything each side quest wants you to hand over, with the same names and amounts as the Quest Journal, next to the ranks it needs and the full reward. Searching an item such as **Sapphire** or **falx** finds the quest that will ask for it, so you can save it in time.

**Check:** open **Encyclopedia**, search for **Sapphire** and read **A Glimpse of the Living Sky** under Quests.

### 2026-12-24 17:12 +0100 · Your first sword, step by step

The **Arm your gladiator** tour lesson now says your first kill drops a Bronze sword and shows that fight filling a bar. If your hunt is stopped or too dangerous it sends you back to the Restless Shade, and it keeps the mining steps for a sword you have since sold.

**Check:** start a new shade, skip to lesson 3 of the tour before hunting, then follow it until the sword is in your hand.

### 2026-12-24 17:01 +0100 · See what your time away really paid

**While you were away** now opens with your net obols, the purse before and after, and what made the difference: the hunt, sales from a full Pack, raids, and a run lost in a fall. The total matches your purse, even when you leave a second time before closing the report.

**Check:** start a hunt, close the game for a while, then open it again and add up the lines under **Net obols**.

### 2026-12-24 16:51 +0100 · Know which meal you are on

**Hunt** and the Workshop’s **Cooking** station now show your current meal and its healing apart from the next one you pick, and say when that choice will be eaten. An empty stack reads **none left** while the meal already eaten keeps healing, and the tour and Encyclopedia explain it in the same words.

**Check:** start a hunt with a food chosen, pick another under **Next meal** and switch targets; the current meal stays the same.

### 2026-12-24 16:43 +0100 · Room for every place name

The Drowned Temple, Molten Forge and Elysian Garden names under the ferry map now wrap inside their own columns on phones, with the gate notes and **Travel** buttons lined up. With large text the three places stack instead of running into each other.

**Check:** open **Hunt** on a phone and look under the ferry map, then tap each name to preview it.

### 2026-12-24 16:33 +0100 · A truer guide to risky hunts

The Encyclopedia and the first tour lesson no longer say that deadly enemies stay locked. They explain how the life a kill costs differs from the chance to fall, when a button reads **Risk it** or **Dare it**, and how to keep what a risky run has won.

**Check:** open **Encyclopedia**, search for **risky** and unfold **Risky hunts**, then compare it with an enemy’s card on **Hunt**.

### 2026-12-24 16:25 +0100 · Show finds your story step

**Show** on the Hunt screen’s **What next** card now takes you to the current story step in the Drowned Temple, Molten Forge and Elysian Garden. The card stops just below the top bar with its title selected, and nothing is claimed or challenged until you choose it.

**Check:** open **Hunt** and tap **Show** beside the story step under **What next**.

### 2026-12-24 16:18 +0100 · Blood that shows where the blow went

Blood now streaks the way it flew, and heavy blows and deaths throw a ragged splat across the sand, pointing away from whoever struck. A roll, dash or wall slam that starts in blood drags it along, and old stains dry darker as the bout goes on.

**Check:** watch a bout in the **Fight Sim** to the end and follow the splats on the floor.

### 2026-12-24 13:25 +0100 · Desktop and phone playtest

The playtest covers a new shade’s first hunt, an archer’s return after eight hours and a veteran’s trip through the Garden. The improvement list includes travel labels that overlap on phones and quest paintings that show the wrong scene.

**Check:** open **Hunt** on a narrow screen and look at the three location names under the ferry map.

### 2026-12-24 12:30 +0100 · Fight Sim exhibitions

The Red Duelist exhibition and its sprite sheets have been removed from Fight Sim. You can still choose Sun & Tide or the Armory exhibition from the links below the arena.

**Check:** open **Fight Sim** and start a duel or select **Armory exhibition**.

### 2026-12-24 12:16 +0100 · Face your opponent

Painted portraits introduce both sides before a watched bout. The card shows the fighters’ names and weapons, including both partners in a two-on-two fight.

**Check:** choose **Watch a kill** on Hunt or **Watch without a stake** in the Pit. Tap **Begin bout** or wait for the fight to start.

### 2026-12-24 12:10 +0100 · Shields of the Gloam

Each of the ten ranks on the Gloam ladder now has a painted shield. Highscores and rival profiles show which ranks a shade holds in 1v1 and 2v2.

**Check:** open **Gloam** and unfold **The Ladder**. In **Highscores**, select a shade with a shield to see it on their profile.

### 2026-12-24 12:05 +0100 · Materials from the Catacombs

Clear the Flooded Stair for 12 Iron scrap, the Furnace Galleries for 24 Obsidian shards or the Pale Descent for 36 Styx silt. If your Pack is full, the materials wait at the stair until you collect them.

**Check:** open **Catacombs** in Lanternfall and check the rewards on each dungeon. Defeat the boss to see your materials on the result screen.

### 2026-12-24 11:59 +0100 · A map of the descent

The path from the Drowned Temple through the Molten Forge to the Elysian Garden now runs across Hunt. Choose a location’s name to see its painting, even before you unlock it.

**Check:** on **Hunt**, tap **Elysian Garden** under the map, then return to your current location.

### 2026-12-24 11:51 +0100 · The street and the hillside

The Slag Marshal and the Gatekeeper now have their own paintings on Hunt and in the Encyclopedia. The last two glimpses show the children behind the arena and the obol on your grave.

**Check:** open **Encyclopedia** and search for the two bosses. If you finished either chapter, open **Your glimpses** to see its painting.

### 2026-12-24 10:37 +0100 · See your fall chance drop

On a risky hunt, the lines under your stats on **Shade** now start with the chance to fall each kill, before and after one more point, so you can see what Defence is for before you spend it. A point that leaves the chance as it was reads as before, and so do safe hunts.

**Check:** start a risky hunt, then open **Shade** with a point to spend and read the line under Defence.

### 2026-12-24 10:31 +0100 · Defence keeps you on your feet

On a risky hunt, the Defence you train now lowers the chance to fall, by up to 60% once it reaches half your level, so a sturdy build can dare more than a glass cannon. An enemy's card says how much yours takes off.

**Check:** put points into Defence on **Shade**, then on **Hunt** tap the name of a risky enemy and read the line under its odds.

### 2026-12-24 10:19 +0100 · Levels and rare finds get their moment

A new level now slides in as a banner on any Lanternfall screen and says where the point went and what it opened; tap it to open Shade. A rare, epic or legendary find from your hunt opens a card with its painting and lore, where you can equip it, and your first sword gets a small banner of its own. They wait while you watch a bout, run the Catacombs or take the tour.

**Check:** start a new shade, leave the tour and hunt the Restless Shade for about 35 seconds. Or add `?moments` to the address to see a sample of each.

### 2026-12-23 19:41 +0100 · Reinforce to hit harder, not to sell

Reinforcing or enchanting a looted weapon no longer multiplies what the Sutler pays for it. A reworked weapon now sells for the plain weapon's price plus a little for the scrap reinforcing took, and nothing for an enchantment. Plain loot, forged gear and the obols you already have are unchanged.

**Check:** reinforce a looted weapon in **Workshop**, then open it in **Pack** and compare its Sell value with a plain one of the same metal.

### 2026-12-23 19:37 +0100 · Loot is worth more than the anvil

The Sutler now pays far less for raw scrap, and gear you forged yourself sells for little more than its scrap, so forge to wear it. Looted and bought gear sells at the same price as before, and the obols you already have stay yours. A forged piece stays forged when you wear, reinforce or enchant it.

**Check:** forge a piece in **Workshop**, open it in **Pack** and compare its Sell price with a looted one; the anvil says it too.

### 2026-12-23 15:55 +0100 · Compare hunts at a glance

Hunt rows are short now, with a larger portrait on its zone's painting, one line of rates, and the rarest unique you still lack from that enemy with its odds. The list sits above the location card, and tapping **Hunt** brings the running hunt into view. Fight and rest time and every drop are on the enemy's card.

**Check:** open **Hunt**, compare the enemies, tap a name to see all of its drops, then start a hunt from low in the list.

### 2026-12-23 15:42 +0100 · Undo a sale and lock what you love

Every sale from the Pack can now be undone for a few seconds, and selling a rare, epic or legendary piece asks first. Lock an item on its page so it can't be sold or salvaged, and clear out copies with **Sell spares** or **Sell all spares**. A big stack of cheap scrap is now priced on its total, so it is worth something.

**Check:** open **Pack**, sell something and tap **Undo**; open another item's page, tap **Lock** and go back to see the small lock and no Sell button.

### 2026-12-23 15:23 +0100 · Catacombs doors fit a phone screen

On a phone held upright, everything about a chosen Catacombs door is now on screen, with the portraits beside the words. The doors stay where they are when you tap them, because the arena and the panel under it keep their size whatever you choose.

**Check:** on a phone, open **Catacombs**, press **Descend** and tap each door and the stair; you should not need to scroll.

### 2026-12-23 15:10 +0100 · The fallen lie flat on the sand

A beaten gladiator now lies with their shadow and blood under the body instead of at their feet. Their weapon drops flat beside them, whether it is a spear, greatsword, bow or staff, and a shield lies down with the arm.

**Check:** open the **Fight Sim**, press **Begin duel** and look at the loser once the bout ends.

### 2026-12-23 14:56 +0100 · Blows leave the mark of their weapon

Where a blow lands you now see what struck: a thin slash for a cut, a bright point with a short streak for a thrust or a shot, and a flat flash with dust at the feet for a crushing blow. The old ring and star stay on magic only, so the wound shows.

**Check:** open the **Fight Sim**, give one fighter a **Spear**, then a **Falx**, then a **War maul**, and watch the hits.

### 2026-12-23 14:42 +0100 · See the anvil from Hunt

While an order is on the anvil, **Hunt** shows one line under **What next** with the piece in hand and the time the order has left; tap it to open Smithing. If your Pack is full it reads **Anvil paused** and opens the Pack. With two orders queued, **Swap orders** trades their places: the piece in hand starts over.

**Check:** with Smithing unlocked, start forging and open **Hunt**; with two orders, press **Swap orders** in the Workshop.

### 2026-12-23 14:36 +0100 · The camera leans in on the killing blow

When the blow that ends a bout lands, the camera now closes in on the falling gladiator for about a second, then eases back to show the arena. It happens in watched bouts, the live hunt, the Catacombs and the Fight Sim; kills that leave the bout running don't move the camera, and reduced motion turns it off.

**Check:** open the **Fight Sim**, press **Begin duel** and watch the last blow.

### 2026-12-23 13:25 +0100 · The Gloam shows fair fights first

The **Gloam** now opens on the three targets with the best expected take, worked out from the trial bouts, in short rows: tap **Gear** to see what a rival carries, or **Show all** for the rest. **Your Sworn**, **The Ladder** and **Raided** fold away, and if every rival is likely to beat you, the list says so and points to the Pack.

**Check:** with combat level 10 or more, open the **Gloam**, wait for "Sizing them up…" to finish and try **Show all**.

### 2026-12-23 10:02 +0100 · See what a stat point does

On **Shade**, each stat now says what one more point changes on your hunt, as XP an hour and life lost a kill, and how many points are missing for the next thing it opens: a weapon or armor metal, **Dash**, a spellbook, enchanting or a technique. With no points to spend, only the next unlock shows.

**Check:** open **Shade** with a point to spend, press **+1** beside your weapon's stat and watch its lines change.

### 2026-12-23 09:49 +0100 · Attack any Gloam target with your Sworn

A switch above the **Gloam** targets lets you attack **Alone** or **With your Sworn**, 2v2 against the target and their own Sworn, with trial odds to match. A 2v2 win, on the list or the Ladder, pays you 60% of the obols and the same XP and Infamy.

**Check:** with combat level 10 or more, recruit a Sworn in the **Gloam**, press **With your Sworn** and attack a target.

### 2026-12-23 09:46 +0100 · The away report leads with your best find

**While you were away** now opens with your rare, epic and legendary finds, painted in their frames, then your kills, XP and obols. Other loot and repeat raids by one rival fold into single lines, and the report ends with links to what is waiting while **Back to it** stays in view.

**Check:** play until your shade is hunting, close the game for a few hours and open it again.

### 2026-12-23 09:30 +0100 · The Gloam offers rivals near your level

The **Gloam** target list now shows the shades closest to your combat level, lowest first, with at most three **Bloodmarked** ones among them; before, they could fill the whole list. Beating a marked rival now takes half again as many obols.

**Check:** with a gladiator of combat level 10 or more, open the **Gloam** and compare the levels and the "win" obols under **Targets**.

### 2026-12-23 08:42 +0100 · Every plan checked against the game

Nothing in the game changes yet. Every planned improvement that can be built now has full instructions, checked against the game or measured first. Six were already done or no longer a problem, and one turned out to be a real fault: for mid-level shades the **Gloam** lists only Bloodmarked rivals, so that fix moves to the top.

**Check:** open `ideas.md` and look at the first rows and the **Issue** column.

### 2026-12-23 08:29 +0100 · What next looks in your Pack

When a better weapon is already in your **Pack**, the **What next** card on **Hunt** now names it and offers **Equip** right there, instead of sending you to forge or buy one. While you hunt it also shows how many more kills an hour it gives.

**Check:** keep a stronger weapon in the Pack than the one you hold, open **Hunt** and tap **Equip** on the card.

### 2026-12-23 08:17 +0100 · Your save is harder to lose

The game now keeps a **backup copy** of your gladiator and asks the browser not to clear the save. If the save cannot be read, you can restore the copy or a save code instead of starting from nothing. From level 10, **Hunt** now and then reminds you to copy a save code, and deleting a shade now stays deleted.

**Check:** with a level 10 gladiator, open **Hunt** and tap **Copy a save code** in the note. The **Encyclopedia** page "Keeping your save safe" explains the backup.

### 2026-12-23 08:10 +0100 · Back steps through the screens

Your phone's **Back** button now returns to the screen you were on before, and no longer drops you at the title menu. With the menu, a watched bout, an enemy card, a shade's profile, a glimpse or the full-screen hunt open, Back closes only that.

**Check:** go from **Hunt** to **Shade** to **Pack**, then press Back twice. Open the menu and press Back again.

### 2026-12-23 08:04 +0100 · Clearer plans for what comes next

Nothing in the game changes yet. Fifteen planned improvements now have full instructions, and the list of ideas shows how big each one is and whether it can start or waits for another. Crafting pay is among them: digging and selling scrap earns several times what hunting does.

**Check:** open `ideas.md` and look at the **Issue** column.

### 2026-12-23 07:55 +0100 · Plainer words in the Gloam

A lost attack now says your rival **drove you off**, and a raid you win says you **drove off** the attacker. The Infamy board note no longer promises raiding as a future update.

**Check:** open **Highscores**, choose **Infamy** and read the note under the table. Attack a shade in the **Gloam** (combat level 10) to see the new result lines.

### 2026-12-23 07:53 +0100 · Sixteen ideas from a playtest

Nothing in the game changes yet. A playthrough on phone and desktop turned up sixteen improvements, now queued: Back that steps through the screens, a real moment for level-ups and rare finds, safer selling, a bottom bar on phones and fairer obols from the forge are among them.

**Check:** the list is in `ideas.md`, on the rows marked "playtest 2026-12-23".

### 2026-12-23 07:49 +0100 · Solid fire on the garden column

The bowl on the Elysian garden's middle column now burns with a solid orange flame like the braziers around it, not a washed-out white blob.

**Check:** open the **Fight Sim**, choose the **Elysian garden** map and look at the top of the middle column.

### 2026-12-23 07:45 +0100 · Changelog on the start screen

The start screen now has a **Changelog** at the bottom, folded shut until you open it. Each update from here on is listed with its time, a short summary and how to check it.

**Check:** open the start screen, scroll to the bottom and tap **Changelog**.

### 2026-12-23 07:42 +0100 · Catacombs tuned for low levels

Low-level melee champions find the Catacombs a little harder: below level 30, creatures hit them nearer to full strength. The **Grave Mending** boon heals 8, 12 and 17% after each room instead of 5, 8 and 12%.

**Check:** in the **Catacombs** practice mode, pick a champion at level 10, take Grave Mending when it is offered and watch the health you get back after a room.

## 2026-12-22

- The Catacombs are open in **Lanternfall**. A new **Catacombs** tab sends your own shade down for XP and obols: a run costs 2 Energy (the same Energy the Gloam spends), the Flooded Stair opens at level 5 and each clear opens the next dungeon. You fight with the gear you walked in with while your hunt carries on. Cleared rooms bank their pay, walking out keeps it, a fall halves the obols, and a run left mid-fight is fought to its end. A clear pays 2, 3 or 4% of a level by dungeon. The tab shows Energy, locks, your best depth and Resume, and gets a "!" when Energy is full.
- The Catacombs' second and third dungeons have their own bosses. The **Bellows Keeper** waits below the Furnace Galleries with a forge hammer: he lobs iron that leaves burning pools, stokes a lane of fire and drags your champion in with a hot chain, then wakes the flame vents and throws three pools at once. The **Pale Warden** waits at the foot of the Pale Descent with a lantern staff: soul lights that follow, pillars of light on marked circles and a cold gaze that roots, then he calls wisps and vanishes when rushed. Each has its own look, introduction, door sign and Sprite Preview entry.
- The Catacombs have traps, from the second room on. **Spike plates** sink, glow and fire when stepped on, **masonry** drops on the Flooded Stair, **flame vents** and the **forge pit** burn in the Furnace Galleries, and **bolt launchers** shoot down a marked line in the Pale Descent. They hurt creatures harder than your champion, who usually sees the amber mark and gets out. The boss room has none.
- You choose your way through the Catacombs on the floor itself. When a room is cleared (and a boon taken) the grates in the far wall grind up, each with a sign: blades for a fight, a crown for an elite, a basin for a font, coins for a hoard and three heads for the Gate Hound. Tap a door to see what is behind it, tap again and your champion walks over and through. The stair on the near side walks out, also on the second tap. A run starts on a bare landing at the foot of the stair, and a font is now a room you walk into. The card screen is gone.
- Catacomb rooms no longer all look alike. Each dungeon shuffles seven floors (the arena itself, open floor, a central wall, a colonnade, a narrow hall, a ring around a pit or pool, and a split floor), sometimes mirrored, and never the same one twice running. Bones, broken blades, coffins, candles and chains lie about, elite rooms have a ring of skulls, hoards are heaped with coin, and the Gate Hound waits before a barred gate with daylight behind it. The doors still show as cards.
- The Gate Hound casts spells now. **Dread Howl** rings the floor and sends your champion running if it catches them, **Three-Head Fire** throws three fireballs down marked lanes, and **Gate Leap** drops the hound on a marked circle. Every spell is drawn on the floor first, and your champion usually gets clear. The boss fight is longer for it. The dog’s bite is lighter, and the champion of `fight.html?preset=pack` has more life.
- Catacomb fights are a show now. Creatures burst out of the floor, the champion walks in and out through black, and the Gate Hound gets an introduction, a wide life bar, a howl you can see, chains that snap when it breaks loose and a long death. Creatures carry a thin bar only once hurt, and your champion is outlined when one covers them. Each kill lands with a short pause and a jump of the counter, and every boon that acts in a fight has its own effect. Watch at 1×, 1.5× or 2×, or Skip.
- The Catacombs are playable. Tap **Catacombs** on the start screen, pick Varro, Cassian, Livia or your own shade, a level and one of three dungeons, and Descend. Your champion fights each room alone while you choose the doors (fights, elites, fonts and hoards), take one of three boons, or walk out. The Gate Hound waits in the last room, and the result says how close you came. It is practice only: nothing is spent, paid or saved. There are no entrance effects, speed control or Skip yet.
- The Catacombs’ run rules are written and balanced: three dungeons, rooms behind a choice of doors, twelve boons and a boss. There is nothing new to play yet; the practice mode comes next.
- Fight Sim has a first catacomb bout at `fight.html?preset=pack`: one champion (Cassian, or Varro with `&a=murmillo`) with extra life and two blessings faces Ash Hounds, Grave Wisps, an elite Tomb Brute and the Gate Hound. Creatures climb out of the floor as the pack thins, and the boss calls two whelps at 60% life and speeds up at 30%. It has no menu link and no entrance effects yet.
- Sprite Preview shows the first catacomb creatures beside the murmillo: the Ash Hound, the Grave Wisp, the Tomb Brute and the three-headed Gate Hound. Pick one under Show, turn it, step through ten poses or press Play, and tick Elite for the larger, gold-rimmed form with a burning crown. They are not in any fight yet.
- Braziers in the Elysian Garden and Drowned Temple burn with a colored outer flame and a hot core. The garden’s casts a warm pool of light on its pale stone, and the temple’s stays cool blue-green.
- On a phone held upright, a 2v2 bout no longer shows flat dark bands: the cave roof, night sky and water carry on past the arena.
- On a phone held upright, the arena floor, blood, obstacles and braziers are as sharp as the fighters instead of blurring when the camera closes in.
- On desktop, Fight Sim puts a dark plate behind each fighter’s name, gauges and gear, so they read over every map, the pale Elysian Garden included.

## 2026-12-12

- Pausing Fight Sim on impact holds the camera steady. Playback and loadout controls have larger touch targets on phones and tablets.
- Damage numbers and status messages stack above health bars, with smaller text for long calls. Overlapping fighters keep separate health bars.
- Dashes now build into a stride and settle on landing. Rolls dip lower with a short dust trail, and lighter afterimages keep the fighters visible as they cross.
- Arena fighters plant alternating feet as they advance, backpedal and circle, with steps paced to the distance travelled.
- Fighters now lean with the blow, bend their knees and take a recovery step after a hit. Heavy hits and kicks push them further off balance.
- Arena kicks, thrusts, bashes and swings reach their contact pose as the hit flashes, then follow through.
- Play Sun & Tide in Fight Sim to see the Sun khopesh hook a rival in and the Tide lance sweep them back out. Buy or forge both blades, the light Sunscale harness and the spell-resistant Tideguard coat. All four have matching Pack art and arena models.

## 2026-12-11

- Seven uniques have new three-quarter inventory paintings in the Pack, Hunt drops and item pages. The Maul of the Broken Stair shows its marble steps, the Augur’s coral mitre has raised coral branches, and the Smoke-hunter’s hood and Thunder veil have distinct silhouettes. The Discharge tablet, Kiln brick shard and Champion’s wrist-wrap show the depth of their bronze, fired clay and linen.
- New uniques read better in the arena. Weapon heads that turned edge-on now face the camera, and eighteen arena drawings are clearer at fighting distance. The Flotsam cudgel is a fat, rope-bound spar. The Barnacle hammer is crusted with shells, and the Scourge of the Drowned has a spiked green ball. The Chain-hook ends in a real hook, the Turnkey’s flail swings a ring of keys and the Kiln axe shows a bright edge with an ember in its eye. The Anvil-tongue glows along its edge and the Smoke-wisp rapier trails smoke. The Soot-fletched and Squall longbows are recoloured with ember tips and wind ribbons. The Optio’s helm wears a red-and-white crest, the Coral mitre sprouts coral, and the Barnacled galea has shells instead of spots. The Warden’s hood is visible mail, the Executioner’s hood is a peaked black hood and the Ring helm is banded with iron rings. The Thunder veil hangs over the face as storm cloud, and the Smoke-hunter’s hood trails thin smoke.
- A hundred new named uniques drop across the Drowned Temple, the Molten Forge and the Elysian Garden: 40 relics, 30 helms and 30 weapons, five or six for every enemy from the first Restless Shade to the Pit Champions. Each has its own painting, lore and Rare, Epic or Legendary frame. The helms show on your shade in the arena, and every new weapon swings like its base weapon with its own arena look and signature, from the Flotsam cudgel’s shipwreck chain to the Dawnstring’s string of morning light. Each enemy’s Hunt row lists its drops and odds.
- Defence pays on hunts: every point of Defence heals your shade 2% faster between kills, and the Hunt rows show the shorter rests. Resting without Defence is a little slower than before, so a Blade or Tank shade now earns as much XP on safe hunts as a build with no Defence.
- Story goals count shards, slivers and flakes in the plural: The Open Gate now asks for “10 Obsidian shards” on Hunt and in the Encyclopedia.

## 2026-12-05

- The Pack is a paper doll: your shade stands between what it wears (head, armor, charm) and what it holds (weapon, secondary, offhand). Tap Try on under any item to see your shade wearing it, with the slot it replaces highlighted and the change to your hunt’s kills per hour, then Wear it or go Back. Dragging an item shows it on your shade before you drop it.
- The story goes on past The Last Crossing. In the Molten Forge, The Last Ember now has three steps: stoke the brazier with ten kills, bring the Iron Widow ten Grave-steel scrap, and beat the Slag Marshal in a watched duel. Lighting the brazier opens the Elysian Garden and shows a second glimpse of the living world.
- A new chapter in the Elysian Garden, The Open Gate: clear the terraces, bring ten Obsidian shards for the gate’s hinges, and beat the Gatekeeper. It ends with a third glimpse, closer than any before. Each step pays obols, the current step always shows on Hunt, and a lost boss duel can be fought again. Reread every glimpse in the Encyclopedia.

## 2026-12-04

- Boons: before every Gloam attack, raid and Cinder Pit bout, each side draws a blessing for that fight: Ember Stride, Storm Chain, Blood Thirst, Ash Ward, Red Fury or Swift Shade. The boon is named over each fighter as the bout opens and under the arena while you watch. Pit cards show both fighters’ boons before you bet, and the odds count them. The Encyclopedia has a Boons page.
- Blades without a shield can parry. A rapier, sword, gladius, sica, katar or greatsword sometimes turns a light blow aside in a burst of steel sparks, throws the attacker off and answers with a quick, hard Riposte. Heavy blows, kicks, bashes and shots can't be parried.
- Blocks read better: the shield’s rim flashes toward the blow and the blocker braces into it, with a brighter flash on a perfect block.
- Archers and casters no longer stand still when a blade pins them against the arena wall with no dash left. They slide along the wall away from the blade, fire a quick Wall shot or Wall cast, or plant a Shove kick that drives the attacker back further than a normal kick.

## 2026-12-03

- Every unique weapon now has a signature of its own, in hunts and in the arena. The Reaver’s bonesaw makes foes bleed, the Slagborn maul and the Lanternbearer’s greatsword set them burning, the Tidecaller harpoon drags them off balance, the Pyre-priest’s censer blinds them with smoke, the Rimeheart staff chills them, the Stormcaller’s rod throws chain lightning, the Reaper’s Last Harvest heals you, the Headsman’s crescent finishes a foe left under 20% life, and Charon’s Due moors foes in place and pays more obols on hunts. Open a unique weapon’s item page to read its signature and watch it in a looping arena clip.
- Thirty named uniques to hunt, craft and earn, each with its own painting, lore and look in the arena. Items now show their rarity as a colored frame: blue for Rare, purple for Epic, gold for Legendary.
- Eighteen drop from particular enemies, and their odds show on the Hunt rows: the Reaver’s bonesaw, the Ribcage bow, the Tidecaller harpoon, the Eagle of the Drowned Legion, the Pyre-priest’s censer, the Slagborn maul, the Hollow needle, the Slag-sight crossbow, the Rimeheart staff, the Headsman’s crescent and the legendary Reaper’s Last Harvest; the Drowned centurion’s crest, the Banshee’s veil, the Gaoler’s cage helm and the legendary Victor’s laurel from the Pit Champions; and three relics. A unique that drops into a full Pack is kept.
- Relics are new charms that raise several stats at once, from the Grave obol (+1 to everything) to the Shard of the living sky (+3 to everything).
- Make masterworks at the Workshop smithy: the Eelskin cord, the Foundry mask, the Bellows crossbow and, at Smithing 8, the Lanternbearer’s greatsword.
- Six hunters’ quests in the Quest Journal ask for a level and spoils of the hunt: The Unpaid Toll, The Last Roll Call, The Ferryman’s Wages, The Storm Above the Garden, Charon’s Due and A Glimpse of the Living Sky, where your shade sees the sky over the arena where they died.
- The Gaoler also sells the Hawk-eye visor at Slayer 10 and the Broken chain link at Slayer 14. The Encyclopedia lists every unique and where it comes from.

- Tap any technique under Shade → Techniques to watch it: your shade, in your own looks, uses it on an opponent in a looping arena clip, slowed at the moment it fires.
- Open an enemy's name or portrait on Hunt to see a larger image and some of its drops, with the odds for each item.
- Earn one stat point per level. Browse illustrated unlocks under Shade → Techniques, starting with Dash at 10 Attack, Ranged or Magic and Shield Bash at 10 Strength and 10 Defence. Specialize for late techniques like Earthshaker, Echo and Last Stand.
- Existing shades keep their gear and quest progress and can rebuild their training for free once. Higher gear requirements and enemy stats were adjusted for the new point budget.
- Turn your shade left or right in the Pack to inspect equipped gear from all sides, or choose Walk to see it in motion.
- The start screen illustrates every shortcut, including Pack, Sutler, Ranks and the optional tutorial.
- The ten new armors and all nineteen hats and helms have paintings based on what your shade wears. Browse the headwear in the Encyclopedia. The Tower shield and Scutum show their painted wings and lightning bolts, and the Robes and Wolf pelt show the garment on its own.

- Sixteen more hats at every sutler, each with its own look in the arena. Gladiator helms: the Murmillo fish helm, the Thraex griffin helm and the smooth Secutor helm. Northern helms: the Horned spangenhelm, the Raider’s spectacle helm, the Jarl’s fur-trimmed helm with great curling horns and the Valkyrie winged helm. Knights’ helms: the Crusader great helm, the snouted Hounskull bascinet and the Kettle hat. For shooters, the Outlaw’s feathered hat and the Ferry-hand’s straw hat; for casters, the Starry wizard hat, the Ember witch’s hat, the Seer’s crescent hat and the Ossuary skull mask. Heavy helms guard more and dodge less, and light hats give the most to their style.
- Robes hang loose: wide sleeves that flare past the elbow, soft shoulders with no leather plates, and a fuller skirt that falls past the knee.
- Hats are no longer part of the armor. Your gladiator has a Head slot in the Pack, beside Armor, and every sutler sells three to put in it: the Crested galea for blades, the Feathered leather cap for shooters and the Ashen cowl for casters. Each adds a little armor and evasion and a small bonus to its style, and your gladiator wears it in the arena over their own face and hair, with any armor. Filter the Pack or the Sutler by Head to find them; the Encyclopedia has a Hats and helms page.
- Ten new armors and robes at every sutler, each with its own look in the arena. For blades: the Grave-mail hauberk (turns arrows too), the light Linen linothorax and the heavy Ossuary lamellar (+9% melee power). For shooters: the tough Boar-hide jerkin, the Ashen cloak (+11% ranged power and the best dodge, almost no armor) and the Quilted gambeson that swallows arrows. For casters: the Burial shroud, Ember vestments (+16% spell power, the softest target), the Rime-woven robe (takes 15% less from magic) and the Ferryman’s habit, a caster’s robe built to be hit. The Encyclopedia’s Armor and robes page lists every piece, and the Fight Sim can dress champions in them.
- A spear, trident, rapier or sword Lunge stab now matches the distance: a full stab at the end of its reach, a shorter one at middle range, and up close a spearman chokes up on the shaft while a fencer jabs short and angled, so a close stab no longer runs the whole weapon through the body. The stab’s streak stops at the target.
- Rapiers, spears, tridents and the sword’s Lunge step forward as they stab, so a thrust reaches well past a sword cut and lands with the tip far more often. Fencers stand off by that step before they strike.
- In the Fight Sim, archers and crossbowmen now win about half their duels against blades instead of about a third: the champions sidestep seven shots in ten rather than every one. Two archers facing each other finish in about 30 seconds instead of dragging on.
- Bows, crossbows, slings and the pilum are worth carrying into the arena. Fighters used to sidestep nearly every arrow; now they read about two shots in five, and shots hit harder (a longbow arrow 30, a crossbow bolt 30, a pilum 34). Archer fights are about half as long, and at equal level every weapon and spellbook wins between about a third and two thirds of its bouts. Pack and hunt numbers are unchanged.
- Arena weapons are rebalanced. Mauls, greatswords, glaives, falxes and axes hit much harder in watched fights, so giving up a shield for a two-hander now pays; the katar and rapier hit softer and no longer win almost every duel. At equal stats every blade now wins between about a third and two thirds of its fights. A heavy swing can no longer be knocked aside by a quick jab or riposte, only by a kick, a shield bash or another heavy blow. Pack and hunt numbers are unchanged.
- Every gladiator starts with one dash, roll or blink. Twenty points in Ranged earn a second charge and twenty in Magic another, so a hybrid can dash three times but hits softer with a blade. Archers and casters in the Pit have two from level 30.
- Weapons have a best distance. Spears, tridents, rapiers, glaives and other long weapons hit up to 20% harder with the tip and weaker with the shaft up close (a trident’s slow fails there), and back away to keep the tip on you. The gladius, sica and katar are stronger inside your reach. The combat log notes shaft hits, and the rapier reaches further.
- Open quests show the danger or problem you arrive to face. The Gaoler’s Supper begins with a scorched pan, the Seventh Seam keeps its hammer hidden, and the Last Ember’s brazier glows after you light it.
- The Tollkeeper and the four Slayer quarry have distinct arena looks, and quest and Slayer weapons resemble their Pack illustrations when drawn.
- Gear shows its metal in item previews. Scrap and gems have their own paintings, and Mining, Fishing and Enchanting have wide Workshop scenes.

## 2026-12-02

- Forging now takes time. Pick a metal, a pattern and how many (up to 10), then Start forging: the scrap is paid at once and each piece lands in your Pack when its time is up (18 seconds for a bronze sword), even while you hunt or are away. A progress bar, the time to the next piece and the time for the whole order show at the anvil, and Cancel gives back the scrap for what is not yet made. A full Pack pauses the anvil and marks the Workshop with a !.
- After your second day the smith offers The Second Anvil in Quests. Finish it and the anvil holds two orders, the second starting as soon as the first is done, so you can queue ten swords, then ten bucklers, and go hunt.
- Copy a save code on the Shade tab and paste it into Import on another device to move your gladiator between a phone and a laptop.
- Raw scrap now sells for 5% of its price instead of 40%, so mining for obols pays about what hunting does. Forged gear still sells at 40%.
- The Sutler lists the gear that suits your build first: weapons of your main style and gear within reach of your stats. Tick Show all to see everything. Each row shows its damage or armor and, when it would speed up your hunt, the +N% kills/hr.
- Cinder Pit pairs are drawn to be closer matches: about a quarter of cards are now lopsided, down from about six in ten, so the odds are worth reading.
- Watched bouts fill a phone held sideways, with only the title and tools above the arena; held upright they suggest turning the phone.
- A ? button beside your name on every screen opens the Encyclopedia entry that explains it.
- Buy the Ferryman's Lantern on the Sutler tab (25,000 obols, from level 15) and your hunts keep going for 48 hours while you are away instead of 24.
- The Gloam's Ladder says where you stand by combat level and how far the lowest rung is above you, and flags rungs that are far above your level.
- Your first visit to the Gloam each day adds 2 Energy, even above the cap of 6 until you spend it.
- Highscores has a Pit tab ranking net Cinder Pit winnings, with each shade's biggest single win beneath.
- The Lanternfall news now says "Drowned Legionaries" instead of "Drowned Legionarys".
- Rare weapons drop from hunts with a gem socket, and very rarely three. Buy Ruby, Sapphire and Onyx gems at the new Grand Exchange on the Sutler tab (from level 10) and set them at the Workshop's Smithing station. A socketed weapon can never be sold. See which hunts drop them in the row's drops.
- The Gloam shows a small render of your gladiator with the gear rivals can read: primary weapon, shield and armor.
- Gloam targets show their primary weapon, shield and armor with stats, so you can weigh a fight before you pay Energy.
- Choose one food and your gladiator eats a single piece when a hunt starts; it eases every kill of that hunt instead of draining your stack.
- No hunt is locked for being too dangerous any more. Hard ones are marked Risky, or Deadly when a fall is likely, and you decide.
- Each hunt row shows some of what its enemy drops, with the odds.
- The Gloam runs on Energy: each attack costs 1, a point returns every 3 hours and it stops at 6, so log in to spend it. You can only attack shades at your level or higher, and a win pays about 30% of a level, up to 45% against stronger shades. Bots raid you by the same rule.
- Open the Workshop from the title screen or game menu to find illustrated stations for Smithing, Mining, Fishing, Cooking and Enchanting. See what unlocks each trade, whether mining or fishing is paused, and how much of your catch cooked or burned.

## 2026-12-01

- Turn on Put on upgrades for my hunt in the Pack and your gladiator wears better loot as it drops, even while you’re away. The away report lists what it put on.
- The away report leads with the closest raid, with how much life the winner had left and a button to watch it.
- A second short absence before you close the away report now adds to it instead of replacing it.
- Every item has a painted illustration in the Pack, at the sutler and on its detail page. See the brazier in The Last Ember and the living arena in the glimpse after The Last Crossing.
- Live hunts draw reliably when the arena opens mid-fight.
- Identical items now share one Pack slot. An optional salvage setting turns spare gear into scrap, and a button clears the spares you already hold.
- Gloam targets show how many practice bouts you won against them before you spend a grudge.
- Turn on Move to a better safe hunt on Hunt and your gladiator steps up as it levels, even while you’re away. A new gladiator’s first Spend all as choice now carries on to later points.
- The start screen shows what is waiting: quests and chapters to claim, Pack news and unspent stat points.
- Hunt has a What next card: a better-paying safe hunt or the next enemy to work toward, the next weapon metal, and the quest to turn in or work on.
- Hunt rows now show the fight and the rest after it separately, so they add up to the kill time in the live panel.
- Fight Sim no longer shows the art-comparison links to players. Open `fight.html?dev` to get them back.
- A new gladiator’s first 10 Restless Shade kills take about 8 seconds each, so the first level-up comes within a minute. The very first kill drops a bronze sword to equip from the Pack.
- Claim the Ferry Bell to see your first glimpse of the living world. It stays in the Encyclopedia to read again.
- Travel between the Drowned Temple, Molten Forge and Elysian Garden from Hunt. Finish The Last Crossing to open the Forge, then light the brazier in The Last Ember to reach the Garden. Travel changes your local hunts and sutler.
- Trade with three sutlers, each with a portrait, a specialty and a separate restock time. The arrival paintings and colors change as you descend.
- Start mining or fishing once and your shade will put materials and skill XP straight into your Pack while you play or while you’re away. Gathering pauses when the Pack is full and resumes when there’s room.
