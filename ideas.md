# Game ideas backlog

Improvement ideas for Ash & Obol, including its arena engine and Fight Sim. Score is impact
(1–5) per 10k estimated tokens, best first. Fights stay fully idle: ideas must not add in-fight input.
Ideas about the arena fight itself (moves, animation, armor and enemy looks, fight AI) live in
[fighting-ideas.md](fighting-ideas.md).

The Issue column links the prompt to work from and says whether it is `ready`, `blocked by` another issue or
`on-hold`. `node issues/update.mjs` writes that state.

Split into two lists by which coding agent is the better fit: **Codex** for art, sprite/animation and
audio generation, and server/infra-flavored systems; **Claude** for gameplay systems, balance, UI and
content built on the existing idle RPG rules. The Model column is a starting suggestion, not a hard
rule — pick a stronger model for anything that turns out trickier than it looks, especially the ones
marked Opus below (bigger new systems or balance-sensitive changes).

Codex picks give the model ID and reasoning effort. Checked 2026-11-29 against
[OpenAI's model guide](https://learn.chatgpt.com/docs/models) and the local Codex model list: Sol is
the everyday coding model, Astra is for the most demanding work. OpenAI names no model for sprite or
audio work, so which ideas get which is a judgment call. Re-check when new models ship.

Rows marked **(playtest 2026-11-30)** come from a fresh-shade playthrough: tutorial, an 8-hour away
report, the Tollkeeper, a Gloam raid, the Pit and a Fight Sim bout, at phone and desktop sizes. Their
explanations say what was seen, so the impact can be judged without replaying. Rows marked
**(playtest 2026-12-23)** come from a fresh shade and a level 33 save after 8 hours away, at 375 px and
1280 px, plus runs of the pacing tool. Rows marked **(browser playtest 2026-12-24)** come from eight builds at
levels 6 to 100 in Chromium, Firefox and WebKit; [tasks.md](tasks.md) says what was covered.

## For Codex

| Idea | Impact | Est. tokens | Score | Model | Issue |
| --- | --- | --- | --- | --- | --- |
| Paint the crack in the vault of hell. **(playtest 2026-12-24)** Replace the brazier with the opening in the vault and the sky beyond | 4 | 4k | 10.0 | `gpt-6.2-sol` medium | [132](issues/132-living-sky.md) on-hold |
| Give each story boss a recognizable matchup portrait. **(playtest 2026-12-24)** Use the three chapter paintings as references for the matchup | 4 | 5k | 8.0 | `gpt-6.2-sol` medium | [130](issues/130-story-boss-portraits.md) ready |
| Show the two story deliveries at the forge and gate. **(art review 2026-12-25)** Paint the grave-steel scrap and obsidian wedges for the two Hunt delivery steps. | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [207](issues/207-story-deliveries.md) ready |
| Put the six Catacomb creatures in the Encyclopedia. **(art review 2026-12-25)** Pair each creature and boss with its arena portrait in the existing guide. | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [213](issues/213-creature-guide.md) ready |
| Paint the centurion’s empty ranks. **(playtest 2026-12-24)** Show the drowned centurion calling the roll | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [134](issues/134-last-roll-call.md) ready |
| Paint the sunken pay chest. **(playtest 2026-12-24)** Show the sunken barge and the pay chest | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [135](issues/135-ferrymans-wages.md) ready |
| Paint the lightning strike on the terrace. **(playtest 2026-12-24)** Show the strike that reveals the buried rod | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [136](issues/136-garden-storm.md) ready |
| Paint Charon’s ledger and bow. **(playtest 2026-12-24)** Show the debt ledger and the loaned bow | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [137](issues/137-charons-ledger.md) ready |
| Bring the painted Forge into the Cinder Pit. **(playtest 2026-12-24)** Use the menu painting and show both contenders | 3 | 4k | 7.5 | `gpt-6.2-sol` medium | [140](issues/140-pit-art.md) ready |
| Show rivals and Sworn before a Gloam fight. **(art review 2026-12-25)** Use the actual fighters in target details, recruitment and 2v2 previews. | 4 | 6k | 6.7 | `gpt-6.2-sol` medium | [208](issues/208-gloam-portraits.md) ready |
| Show the four Slayer enemies on the Gaoler’s list. **(art review 2026-12-25)** Reuse Hunt portraits beside the Slayer rank requirements. | 2 | 3k | 6.7 | `gpt-6.2-sol` medium | [210](issues/210-slayer-quarry.md) ready |
| Paint the clerk and the grave obol. **(playtest 2026-12-24)** Show the clerk handing over a cold coin | 2 | 3k | 6.7 | `gpt-6.2-sol` medium | [133](issues/133-unpaid-toll.md) ready |
| Shrink the offline download by re-encoding large paintings. **(performance study 2026-12-28)** | 4 | 6k | 6.7 | `gpt-6.2-sol` medium | [268](issues/268-offline-art.md) ready |
| Show the six boon emblems in the Pit and Gloam. **(art review 2026-12-25)** Reuse the Catacomb emblems on wager cards and watched bouts. | 3 | 5k | 6.0 | `gpt-6.2-sol` medium | [209](issues/209-duel-boons.md) blocked by 139 |
| Show the weapon and gems before committing a Workshop upgrade. **(art review 2026-12-25)** Reuse Pack artwork in Set gems and Enchanting, including the selected weapon. | 3 | 5k | 6.0 | `gpt-6.2-sol` medium | [212](issues/212-workshop-previews.md) ready |
| Make the matchup resemble the chosen shade. **(playtest 2026-12-24)** Match the face, hair and equipment to the stored lineup | 4 | 7k | 5.7 | `gpt-6.2-sol` medium | [129](issues/129-matchup-appearance.md) ready |
| Keep the Gloam responsive while it sizes up rivals. **(performance study 2026-12-28)** | 5 | 9k | 5.6 | `gpt-6.2-sol` medium | [267](issues/267-gloam-odds-worker.md) ready |
| Illustrate the three Catacomb entrances. **(playtest 2026-12-24)** Give the three entrances distinct scenes in both selectors | 3 | 6k | 5.0 | `gpt-6.2-sol` medium | [138](issues/138-dungeon-entrances.md) ready |
| Give every Catacomb boon its own emblem. **(playtest 2026-12-24)** Illustrate all twelve choices with recognizable emblems | 3 | 6k | 5.0 | `gpt-6.2-sol` medium | [139](issues/139-boon-art.md) ready |
| Show run, dash, stagger and hurt on the contact sheet. **(parallel run 2026-12-25)** `tools/contact-sheet.html` has no rows for running, dashing, being staggered or being hit, so those poses are checked by hand. | 2 | 4k | 5.0 | `claude-sonnet-5-6` high | [231](issues/231-contact-sheet-move-poses.md) ready |
| Reuse bot standings on Hunt and Highscores. **(performance study 2026-12-28)** | 2 | 4k | 5.0 | `gpt-6.2-sol` medium | [271](issues/271-world-ranks.md) ready |
| Synthesized sound for swings, hits, blocks, dashes and deaths, with a mute button. **(playtest 2026-11-30)** The game is silent; for a gory arena that is the single biggest gap in feel, and it is what makes a 15–20 year old watch a second kill. Add a crowd roar on a stagger or kill and a short death sting | 5 | 12k | 4.2 | `gpt-6.2-sol` medium | [008](issues/008-synthesized-combat-sound-with-a-mute-button.md) ready |
| Make stronger charms recognizable in the Pack. **(art review 2026-12-25)** Give the five stat paintings visible rank marks for the 14 shop and drop combinations. | 2 | 5k | 4.0 | `gpt-6.2-sol` medium | [211](issues/211-charm-ranks.md) ready |
| Cap the sprite cache by size and warm the fighters before a 2v2. **(measured 2026-12-23)** One baked fighter frame takes about 0.42 MB on a phone and the cache keeps 1,400 of them, up to about 590 MB. Also scale ambient effects to the frame time | 4 | 10k | 4.0 | `gpt-6.2-sol` medium | [009](issues/009-profile-and-speed-up-2v2-bouts-on-phones.md) ready |
| Reuse daily raid times between ticks. **(performance study 2026-12-28)** | 2 | 5k | 4.0 | `gpt-6.2-sol` medium | [270](issues/270-raid-schedule.md) ready |
| Map hazards: a fighter knocked against the forge pit's edge is burned for a few points, with a flash | 3 | 8k | 3.8 | `gpt-6.2-sol` medium | [010](issues/010-forge-pit-edge-burns-fighters.md) ready |
| Floor spike traps that knockback can push fighters into | 4 | 15k | 2.7 | `gpt-6.2-sol` high | [012](issues/012-floor-spike-traps.md) blocked by 10 |
| Earned scars and trophies on the shade's sprite from bosses and kill milestones | 2 | 8k | 2.5 | `gpt-6.2-sol` medium | [014](issues/014-earned-scars-and-trophies-on-the-shade.md) ready |
| Crowd favor: big moments (staggers, wall slams, guard breaks) fill a meter over the HUD; a full meter lets that fighter's next killing blow be a rare weapon-specific execution | 5 | 22k | 2.3 | `gpt-6.2-astra` high | [015](issues/015-crowd-favor-meter-and-executions.md) blocked by 17 |
| Paint the missing common metal variants. **(playtest 2026-12-24)** Paint Iron and Grave-steel variants for five more weapons | 2 | 10k | 2.0 | `gpt-6.2-sol` medium | [141](issues/141-item-metal-art.md) ready |
| Push notifications (attacked, offline cap reached, order filled); needs the server | 3 | 20k | 1.5 | `gpt-6.2-sol` high | [020](issues/020-push-notifications.md) on-hold |
| Finish Iron and Grave-steel art for the common forge patterns. **(art review 2026-12-25)** Paint the seven remaining patterns in both metals after the first batch. | 2 | 14k | 1.4 | `gpt-6.2-sol` medium | [214](issues/214-forge-metal-art.md) blocked by 141 |
| Redraw the seven older weapons (sword, spear, mace, greatsword, crossbow, bow, staff) at the champions' detail | 3 | 32k | 0.9 | `gpt-6.2-astra` high | [023](issues/023-redraw-the-seven-older-weapons.md) ready |
| Replace the code-painted fighters with artist-drawn sprite sheets. Decided against on 2026-12-25, see [the arena look plan](docs/arena-look-plan.md) | 5 | 60k+ | 0.8 | `gpt-6.2-astra` high | [024](issues/024-artist-drawn-sprite-sheets.md) on-hold |
| Brotherhoods (clans) with a shared Vault, clan PK wars and a clan board; needs the server | 4 | 60k | 0.7 | `gpt-6.2-astra` high | [025](issues/025-brotherhoods.md) on-hold |

## For Claude

| Idea | Impact | Est. tokens | Score | Model | Issue |
| --- | --- | --- | --- | --- | --- |
| Pit odds follow the fighters after a level up. The Pit's odds are cached by card seed only, so after a level up they may show the earlier pair's odds. Found by reading the code on 2026-12-25; reproduce it first. | 3 | 2k | 15.0 | `claude-sonnet-5-6` medium | [254](issues/254-pit-odds-after-level-up.md) ready |
| Never overwrite a save that can't be read. If reading storage fails, the game reports no save and offers creation, so a new shade could overwrite the old one. Found while separating the storage adapters (236). | 4 | 3k | 13.3 | `claude-sonnet-5-6` medium | [255](issues/255-unreadable-save-is-not-no-save.md) ready |
| Only report fonts and deletions once saved. Entering a font shows its heal message even if the save fails. `wipe()` throws if storage refuses, after already marking the shade deleted, so autosave skips it. | 2 | 2k | 10.0 | `claude-sonnet-5-6` medium | [256](issues/256-report-failed-saves.md) ready |
| Open the named quest from its shortcut. **(playtest 2026-12-24)** The first ready quest was below the fold even after following its shortcut | 4 | 5k | 8.0 | `claude-sonnet-5-6` medium | [124](issues/124-quest-destinations.md) ready |
| A tap after a long gap keeps the away report. If an action is the first thing processed after a gap over 90 s, the away report and moments are lost. An action also neither restocks nor notes why a hunt stopped, so a purchase right after day rollover sees old stock, and a failed away-report write waits for the 5 s autosave. | 3 | 4k | 7.5 | `claude-sonnet-5-6` medium | [257](issues/257-catch-up-before-an-action.md) ready |
| Two open tabs never overwrite each other. **(browser playtest 2026-12-24)** A purchase in one tab was gone within 6.5 s because the other tab saved its older copy | 4 | 6k | 6.7 | `claude-opus-5-6` high | [144](issues/144-two-tabs-one-save.md) ready |
| Show the whole face on the new-gladiator screen. The bare-handed guard covers the mouth on the screen where the face is chosen | 2 | 3k | 6.7 | `claude-sonnet-5-6` medium | [167](issues/167-face-in-creation-preview.md) ready |
| Slayer superiors: a rare stronger version of a task enemy with bonus XP and essence, like RuneScape's | 3 | 5k | 6.0 | `claude-sonnet-5-5` | [042](issues/042-slayer-superiors.md) blocked by 39 |
| A bottom bar on phones and a side menu on desktop. **(playtest 2026-12-23)** Every change of screen takes two taps, starting in the top corner, the hardest spot to reach one-handed; badges hide behind one number on the menu button. Put Hunt, Shade, Pack, Workshop and More along the bottom with their badges. On desktop there are empty margins on both sides, so keep the menu open at the side | 4 | 7k | 5.7 | `claude-sonnet-5-6` | [113](issues/113-bottom-bar-and-side-menu.md) ready |
| Levelling still ends too early for some. **(pacing tool, 90 days, 2026-12-23)** One visit a day reaches level 100 on day 83 and a strength-and-defence build on day 72, while three visits a day stands at level 98 on day 90. Steepen only the levels past 50, so everyone is still climbing on day 90 | 4 | 8k | 5.0 | `claude-sonnet-5-5` | [028](issues/028-slow-the-late-levelling-curve.md) ready |
| Idle hunt weapon balance. **(measured 2026-12-23)** Against its own style's average the falx kills 22% faster and the recurve 17%, while the war hammer and sling are 16–17% slower; the rest sit within 8%. Add an idle-hunt check like `idle/tools/arena-balance.ts` that keeps every common weapon within 12%, and tune those four | 3 | 6k | 5.0 | `claude-sonnet-5-5` | [029](issues/029-balance-idle-hunt-weapons.md) ready |
| Make watched hunts match the hunt odds. **(measured 2026-12-23)** Watched kills take 0.9–1.6× the shown time, but blades and bows win only 4 of 10 bouts against the Ember Cultist on a hunt the odds call nearly safe. Add a check tool and fix the pairs that disagree | 3 | 6k | 5.0 | `claude-sonnet-5-5` | [030](issues/030-measure-engage-in-the-sim.md) ready |
| Gate Hound fire leaves burning floor. After Unchained, Three-Head Fire leaves burning floor. The design asked for it and it was never built; `addPool()` in `sim.js` is what it would use. Rerun `node tools/catacombs.ts` and keep dungeon I in its band. | 2 | 4k | 5.0 | `claude-sonnet-5-5` | [092](issues/092-gate-hound-burning-floor.md) ready |
| Daily Energy bonus from the Catacombs tab. The +2 daily Energy is only claimed by visiting the Gloam. Claim it on the Lanternfall Catacombs tab too, once a day in all. | 1 | 2k | 5.0 | `claude-sonnet-5-5` | [093](issues/093-daily-energy-from-the-catacombs.md) ready |
| The live hunt stays open and pays out on screen. **(playtest 2026-12-23)** The arena is the best-looking thing in the game, yet Hunt folds it away after five kills and forgets when it is opened again. Remember the choice, float the XP, obols and drops over the fallen enemy, and on desktop keep the arena beside the enemy list. Watched bouts should remember 2× too, as the Catacombs already do | 4 | 8k | 5.0 | `claude-sonnet-5-6` | [114](issues/114-live-hunt-stays-open.md) ready |
| Track a drop. **(playtest 2026-12-23)** With 130 uniques at 1 in 700 to 1 in 20,000, a hunter has odds but no goal. Let the player mark one drop as the hunted one: Hunt shows its picture, kills so far and the chance of having seen it by now, and the find gets the full moment when it lands. Needs kills counted per enemy, which the save does not do yet (the Bestiary needs the same count) | 3 | 6k | 5.0 | `claude-sonnet-5-6` | [115](issues/115-track-a-drop.md) ready |
| The tour flashes the menu for every step elsewhere. The ☰ button stays dark when a lesson step is on another screen than the lesson itself | 1 | 2k | 5.0 | `claude-sonnet-5-6` low | [142](issues/142-tour-menu-flash.md) ready |
| Coming back never freezes the game. **(browser playtest 2026-12-24)** Raids are simulated before the first screen: 5.5 s after a day away at level 100, over 15 s after two | 3 | 6k | 5.0 | `claude-opus-5-6` medium | [146](issues/146-return-without-freezing.md) ready |
| Cook while away: a hearth that cooks the creel on a timer, so long hunts need less tapping | 3 | 7k | 4.3 | `claude-sonnet-5-5` | [033](issues/033-cook-while-away.md) ready |
| Highscores for Mining, Smithing, Fishing, Cooking and Slayer against the bot world | 3 | 7k | 4.3 | `claude-sonnet-5-5` | [041](issues/041-gathering-skill-highscores.md) ready |
| Dress some hunt enemies and Gloam bots in the ten new armors (bone lamellar on the Drowned Centurion, vestments on the Ember Cultist, rime robe on the Frost Revenant), so they drop as loot and show up on rivals. Re-check hunt odds after | 2 | 5k | 4.0 | `claude-sonnet-5-5` | [034](issues/034-new-armors-on-enemies-and-bots.md) ready |
| Techniques on hunts. **(build review 2026-12-03)** Techniques only work in arena bouts, so building Strength and Defence for Shield Bash, or Magic for Echo, does nothing for hunting. Give each technique a small idle-hunt effect (Sure Cut raises the glance share, Heavy Hand adds damage against armor, Ward trims damage taken) and show it on the Techniques page | 4 | 10k | 4.0 | `claude-sonnet-5-5` | [035](issues/035-techniques-work-on-hunts.md) ready |
| Three deeds a day. **(playtest 2026-12-23)** The best hunt is one tap and then the game asks for nothing; the Pit, Catacombs, Gloam and Workshop have no reason to be visited on a given day. Offer three small goals at 00:00 UTC, one each for hunting, the arena and a trade (fell 200 Bone Archers, clear a stair, cook 20 fish), picked from what the shade has open. Finishing all three pays essence or a gem. The login gift (issue 37) rewards showing up; this rewards playing | 4 | 10k | 4.0 | `claude-sonnet-5-6` | [116](issues/116-three-deeds-a-day.md) ready |
| Show each item's stats (damage, speed, defense, mobility) as a tooltip or line in the Fight Sim's loadout row | 2 | 5k | 4.0 | `claude-sonnet-5-5` | [053](issues/053-item-stats-in-the-fight-sim.md) ready |
| Seasonal Infamy board that resets monthly | 2 | 5k | 4.0 | `claude-sonnet-5-5` | [058](issues/058-seasonal-infamy-board.md) ready |
| Blood magic as a fourth spellbook. The engine already casts Drain, Surge and Pact, but nothing in the game offers them, and they win 7 of 40 bouts where the Ember Rite wins 16, so they need tuning too | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [031](issues/031-blood-magic-spellbook.md) ready |
| Boss presentation. **(playtest 2026-11-30)** The Tollkeeper is a regular fighter who fell in about 15 s, with no name card or intro. Give story bosses a versus card with a line of dialogue, a tint or scale that sets them apart, enough life for a ~40 s bout, and a weapon-specific finisher when they fall | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [036](issues/036-boss-presentation.md) ready |
| Daily login gift with a 7-day streak (obols, then a charm on day 7) | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [037](issues/037-daily-login-gift.md) ready |
| Shareable bout codes: a seed plus both builds, so anyone can watch a fight | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [038](issues/038-shareable-bout-codes.md) ready |
| Elite spawns: about 1 kill in 25 is a Hardened, Burning or Swift variant with more XP and sure scrap | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [039](issues/039-elite-spawns.md) ready |
| Catacomb first-clear trophies. The first clear of each dungeon in Lanternfall gives a named unique as a trophy. | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [094](issues/094-catacomb-first-clear-trophies.md) ready |
| Catacomb cursed door. A door that carries a penalty for the rest of the run in exchange for a better boon. | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [095](issues/095-catacomb-cursed-door.md) ready |
| Closer Catacombs camera on portrait phones. On a portrait phone the camera pulls far out while the champion and the creatures are on opposite sides of a room, so they are tiny. Keep the champion and the nearest creatures readable without losing floor warnings. | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [097](issues/097-catacombs-portrait-camera.md) ready |
| Bout recap: damage by weapon, glances, blocks and stance breaks after each fight | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [046](issues/046-bout-recap.md) ready |
| A bestiary. **(playtest 2026-11-30)** Nothing rewards a 30–40 year old completionist after the story ends. Give each enemy an Encyclopedia page with your kill count, first kill date and a line of lore, and small permanent bonuses at 100 and 1,000 kills (+1% XP against it, a title). The save only counts kills in total, so count them per enemy first (Track a drop needs the same) | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [049](issues/049-bestiary.md) blocked by 115 |
| Pin one unfinished quest. Hunt already shows one quest step, but the game picks it. Let the player pin one and show its live progress on Hunt and the right trade screen | 3 | 8k | 3.8 | `claude-sonnet-5-5` | [052](issues/052-pin-one-unfinished-quest.md) ready |
| More hats: helms as hunt loot, a few on hunt enemies and Gloam bots, more head pieces (a wolf-head hood, a laurel, a full-face murmillo helm) and a head slot in the Fight Sim's champion builder. Hats are Sutler-only today | 3 | 9k | 3.3 | `claude-sonnet-5-5` | [043](issues/043-more-hats.md) ready |
| Reinforce shields and armor too (+1 to +9 defense, same break rule as weapons) | 3 | 10k | 3.0 | `claude-sonnet-5-5` | [040](issues/040-reinforce-shields-and-armor.md) ready |
| Hybrid and set bonuses. **(build review 2026-12-03)** A second damage stat only raises combat level, so a blade-and-bow shade is strictly worse. Add a reward for carrying weapons of two styles (e.g. the secondary hits harder after a swap) and two or three relic pairs that grant a bonus when worn with a matching unique | 3 | 10k | 3.0 | `claude-sonnet-5-5` | [044](issues/044-hybrid-and-set-bonuses.md) ready |
| Loadout presets: switch between a farming build and a PK build in one tap | 3 | 10k | 3.0 | `claude-sonnet-5-5` | [045](issues/045-loadout-presets.md) ready |
| Memory fragments: rare zone drops that are Encyclopedia pages of the shade's life; a full set gives a charm | 3 | 10k | 3.0 | `claude-sonnet-5-5` | [048](issues/048-memory-fragments.md) ready |
| Catacomb pair boons. Holding two particular boons (such as Ember Stride and Storm Chain) unlocks a stronger third. | 3 | 10k | 3.0 | `claude-sonnet-5-5` | [096](issues/096-catacomb-pair-boons.md) ready |
| Combos between second attacks: a shield hook, leg wrap or hamstring sets up a follow-up the AI chains (a free chop, a lunge), with a combo callout | 4 | 14k | 2.9 | `claude-sonnet-5-5` | [050](issues/050-combos-between-second-attacks.md) ready |
| Unique collection page. **(items-100, 2026-12-11)** With 130 named uniques, the Encyclopedia can no longer list them all in one paragraph. Add a Collection page: every unique as a card grouped by zone and enemy, owned ones painted, unseen ones silhouetted with their odds, and a count per rarity | 3 | 12k | 2.5 | `claude-sonnet-5-5` | [051](issues/051-unique-collection-page.md) ready |
| Bounties: put obols on a marked shade's head; bots claim them too | 3 | 12k | 2.5 | `claude-sonnet-5-5` | [054](issues/054-bounties.md) ready |
| Daily Catacombs seed with a best-run board. One shared seed a day, with a board of the best runs against the bot world. | 3 | 12k | 2.5 | `claude-sonnet-5-5` | [098](issues/098-catacombs-daily-seed.md) ready |
| Ranked Catacombs depths past III. Harder, ranked depths below the Pale Descent. | 3 | 12k | 2.5 | `claude-sonnet-5-5` | [099](issues/099-catacombs-ranked-depths.md) ready |
| Feats (achievements) with titles shown on the highscores | 3 | 15k | 2.0 | `claude-sonnet-5-5` | [057](issues/057-feats-and-titles.md) ready |
| Longer skill curves past rank 8 (Slayer past 20) with unlocks along the way, and slower early ranks | 3 | 15k | 2.0 | `claude-opus-5-5` | [059](issues/059-longer-skill-curves.md) ready |
| Let food be eaten in watched duels and the Gloam, as a bout resource in the sim | 3 | 18k | 1.7 | `claude-opus-5-5` | [060](issues/060-food-in-watched-duels-and-the-gloam.md) ready |
| Events: a Blood Moon weekend with double PK gold in the Gloam, or a Coliseum tournament | 4 | 25k | 1.6 | `claude-opus-5-5` | [061](issues/061-weekend-events.md) ready |
| Ascension: pay the Ferryman to return to the living, reset to level 1 for a permanent bonus | 4 | 25k | 1.6 | `claude-opus-5-5` | [062](issues/062-ascension.md) ready |
| A tomb to spend obols on. **(playtest 2026-12-23)** The dearest things for sale cost 25,000 obols, and an attentive hunter holds 3.6 million by day 30. Let the shade build its tomb among the living, a painted scene that fills up piece by piece: a carved stone, a lamp, statues of beaten bosses, a wall of finds. Each piece costs far more than the last and gives a small lasting comfort (a Pack slot, a faster shore). It fits the premise: the closest they come to the living world is how it remembers them | 4 | 25k | 1.6 | `claude-opus-5-6` | [117](issues/117-a-tomb-to-spend-obols-on.md) ready |
| Coordinated 2v2 openers: one teammate draws the rival's swing while the other dashes in behind (rear hits are still only ~7% of 2v2 hits) | 3 | 20k | 1.5 | `claude-opus-5-5` | [063](issues/063-coordinated-2v2-openers.md) ready |
| 2v2 Coliseum tiers with your Sworn companion | 3 | 20k | 1.5 | `claude-opus-5-5` | [064](issues/064-2v2-coliseum-tiers.md) blocked by 68 |
| Rolled affixes on drops: common and fine gear with one or two rolled bonuses (rarity frames, named uniques and relics exist; see docs/items-plan.md) | 4 | 30k | 1.3 | `claude-opus-5-5` | [065](issues/065-rolled-affixes-on-drops.md) ready |
| Armor and shield uniques: named pieces need `engine/data.js` entries and their own drawing in `sprites.js` | 3 | 25k | 1.2 | `claude-sonnet-5-5` | [066](issues/066-armor-and-shield-uniques.md) ready |
| Grave-digging, a gathering skill: materials for crafting, with its own XP and highscore board | 4 | 35k | 1.1 | `claude-sonnet-5-5` | [067](issues/067-grave-digging-skill.md) ready |
| The Pale Coliseum: a ladder of named NPC gladiators climbed one rung at a time (plan §6) | 4 | 40k | 1.0 | `claude-opus-5-5` | [068](issues/068-the-pale-coliseum.md) ready |
| The Ledger: a player market with buy and sell orders and bot market makers (plan stage 9) | 4 | 70k | 0.6 | `claude-opus-5-5` | [069](issues/069-the-ledger-market.md) ready |
