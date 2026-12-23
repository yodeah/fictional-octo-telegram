# Game ideas backlog

Improvement ideas for Ash & Obol, including its arena engine and Fight Sim. Score is impact
(1–5) per 10k estimated tokens, best first. Fights stay fully idle: ideas must not add in-fight input.
Ideas about the arena fight itself (moves, animation, armor and enemy looks, fight AI) live in
[fighting-ideas.md](fighting-ideas.md).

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
1280 px, plus runs of the pacing tool.

## For Codex

| Idea | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- |
| A short camera zoom on the killing blow (the hit-stop and 0.3× slow motion are already in) | 2 | 3k | 6.7 | `gpt-6.2-sol` low |
| Synthesized sound for swings, hits, blocks, dashes and deaths, with a mute button. **(playtest 2026-11-30)** The game is silent; for a gory arena that is the single biggest gap in feel, and it is what makes a 15–20 year old watch a second kill. Add a crowd roar on a stagger or kill and a short death sting | 5 | 12k | 4.2 | `gpt-6.2-sol` medium |
| Profile seeded cold and warm 2v2 bouts on phones. Warm a few common champion poses before the bout, cap the sprite cache by pixel area, and scale ambient effects to the device budget | 4 | 10k | 4.0 | `gpt-6.2-sol` medium |
| Map hazards: a fighter knocked against the forge pit's edge is burned for a few points, with a flash | 3 | 8k | 3.8 | `gpt-6.2-sol` medium |
| Paint the second and third glimpses (a dusk street behind the arena, a hillside grave at dawn with an obol on the stone) and the Slag Marshal and Gatekeeper steps; the story cards reuse the brazier, ore and Garden paintings today | 3 | 8k | 3.8 | `gpt-6.2-sol` medium |
| Floor spike traps that knockback can push fighters into | 4 | 15k | 2.7 | `gpt-6.2-sol` high |
| Paint a compact route map linking the Drowned Temple, Molten Forge and Elysian Garden. Reuse the three existing stage paintings as chapter previews | 3 | 11k | 2.7 | `gpt-6.2-sol` medium |
| Earned scars and trophies on the shade's sprite from bosses and kill milestones | 2 | 8k | 2.5 | `gpt-6.2-sol` medium |
| Crowd favor: big moments (staggers, wall slams, guard breaks) fill a meter over the HUD; a full meter lets that fighter's next killing blow be a rare weapon-specific execution | 5 | 22k | 2.3 | `gpt-6.2-astra` high |
| Show the existing item art for rival loadouts on Gloam targets | 2 | 9k | 2.2 | `gpt-6.2-sol` medium |
| Better fallen poses and rare weapon-specific finishers | 3 | 15k | 2.0 | `gpt-6.2-astra` medium |
| Painted portraits and a Hades-style versus card between bouts | 3 | 15k | 2.0 | `gpt-6.2-astra` medium |
| Paint heraldic emblems for the Gloam ladder ranks and reuse them on rival profiles and Highscores | 2 | 12k | 1.7 | `gpt-6.2-sol` medium |
| Push notifications (attacked, offline cap reached, order filled); needs the server | 3 | 20k | 1.5 | `gpt-6.2-sol` high |
| Own arena sprites for the quest and Slayer weapons (they draw as the weapon they move like) | 3 | 20k | 1.5 | `gpt-6.2-astra` high |
| Own looks for the four Slayer enemies, which reuse existing fighter kits | 3 | 25k | 1.2 | `gpt-6.2-astra` high |
| Redraw the seven older weapons (sword, spear, mace, greatsword, crossbow, bow, staff) at the champions' detail | 3 | 32k | 0.9 | `gpt-6.2-astra` high |
| Replace the code-painted fighters with artist-drawn sprite sheets | 5 | 60k+ | 0.8 | `gpt-6.2-astra` high |
| Brotherhoods (clans) with a shared Vault, clan PK wars and a clan board; needs the server | 4 | 60k | 0.7 | `gpt-6.2-astra` high |

## For Claude

| Idea | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- |
| Wording fixes in the Gloam. **(playtest 2026-12-23)** A lost attack reads "Pell the Quiet beat you off and took 1,400 obols", and raids say "You beat off Senna Bonelamp". Both read as a sex joke in the middle of a fight. Say "drove you off" and "drove off". The Infamy board also still says your raids "open with PK in a coming update", which shipped long ago | 2 | 1k | 20.0 | `claude-sonnet-5-6` |
| Back steps through the game screens. **(playtest 2026-12-23)** Going Hunt, Shade, Pack and then pressing Back lands on the title menu, because `selectTab` in `Grind.tsx` replaces the history entry instead of adding one. Back is the main way around on a phone. Add an entry per screen, and let Back close an open menu, bout or dialog first | 4 | 3k | 13.3 | `claude-sonnet-5-6` |
| Keep the save safe. **(playtest 2026-12-23)** Weeks of play sit in one localStorage entry. The game never asks the browser to keep it, a save that fails to parse sends the player to "Your gladiator" where a new shade overwrites it, and only an Encyclopedia page points at the save code on Shade. Ask for persistent storage, keep a daily backup copy, offer it when the main save will not load, and suggest copying the save code now and then | 4 | 4k | 10.0 | `claude-sonnet-5-6` |
| What next knows what is in the Pack. **(playtest 2026-12-23)** With four Iron swords in the Pack, What next still says "Iron weapon: forge it or buy it from a sutler". `nextGear` only looks in the Pack when the shade is bare-handed. Name the better weapon and offer Equip right there | 2 | 2k | 10.0 | `claude-sonnet-5-6` |
| Forged gear sells for far too much. **(playtest 2026-12-23)** Four Lantern-gold scrap (24 s of mining, no level needed) become a plate that sells for 16,764 obols after 60 s on the anvil. A level 33 hunter earns about 1,300 an hour. Mining reaches rank 8 in 9 minutes, so in the pacing tool a hunter who also forges holds 706k obols on day 3 against 88k for hunting alone, and a level 10 miner who only smiths holds 377k. Obols stop mattering in the first week. Bring forge resale into line with hunting | 5 | 6k | 8.3 | `claude-opus-5-6` |
| Make a Catacombs run worth its Energy (waits for a decision; see issue 100) | 4 | 5k | 8.0 | `claude-sonnet-5-5` |
| Protect rare finds, and sell in bulk. **(playtest 2026-12-23)** One tap on Sell got rid of a Rare unique (Reaver's bonesaw) for 60 obols with no question, message or undo, right under "As secondary" on a phone. "Sell all scrap" will hand over 476 bronze scrap for 0 obols. Fifteen spare bronze plates take fifteen taps. Give sales an Undo, ask before selling uniques, let items be locked, and add "Sell spares" | 4 | 5k | 8.0 | `claude-sonnet-5-6` |
| The away report leads with the best find. **(playtest 2026-12-23)** After 8 hours the report put a common Iron plate in the picture frame and listed a Rare unique, the Iron Barnacle hammer, as a plain line, because `mostValuableDrop` goes by price. It is the one screen every returning player sees. Order finds by rarity, show uniques painted in their frame, group the repeats, and end with what to do now: points to spend, a quest ready, a better hunt, full Energy | 4 | 5k | 8.0 | `claude-sonnet-5-6` |
| Show what a stat point does. **(playtest 2026-12-23)** Shade offers +1 on five stats with a line of help each, but nothing says what a point changes. For someone new to stats the choice is a guess, and it costs a Draught of Lethe to undo. Beside each +1, show its effect on the current hunt and the next thing it unlocks | 3 | 4k | 7.5 | `claude-sonnet-5-6` |
| The Gloam shows fair fights first. **(playtest 2026-12-23)** The target list sorts by Bloodmark and level, so a level 34 shade in bronze saw 1, 0, 2, 1, 1 and only then 4 wins out of 8 trial bouts, and the page runs 8,300 px on a phone. The trial results are already there: sort by them, show the best three opened up and fold the rest, the ladder rungs and the raids | 3 | 4k | 7.5 | `claude-sonnet-5-6` |
| Forge status on Hunt: a one-line "Forging 4/10 Bronze sword, 2 m left" chip with a link to the anvil, and a reorder button that swaps the two orders | 2 | 3k | 6.7 | `claude-sonnet-5-5` |
| Catacombs door details fit a phone screen. On a 375x812 phone the strip that says what is behind a Catacombs door runs off the bottom of the screen, so "Tap the door again to go in" and often the reward are out of sight. Make the whole strip visible without moving the door under the player's finger. | 2 | 3k | 6.7 | `claude-sonnet-5-5` |
| A compact hunt list. **(playtest 2026-12-23)** Hunt is 4,266 px tall on a phone and the enemy list starts at 1,275 px. Rows are 178 to 355 px because up to eleven drop odds stack in a narrow column, and the six portraits are too small to tell apart. Give each enemy a larger portrait on its zone's painting, one line of rates and danger, and the rarest drop still missing; the rest opens on tap, where the drop list already is | 4 | 6k | 6.7 | `claude-sonnet-5-6` |
| Level-ups and rare finds get a moment. **(playtest 2026-12-23)** The first level-up and the first sword passed with nothing on screen but a Journal line, at the bottom of a page over 3,700 px long. These are the two rewards the whole idle loop is for. Show a short gold banner for a level (new points, and what it unlocked) and a card with the painting, rarity frame and lore for a unique, in blue, purple or gold | 5 | 8k | 6.3 | `claude-sonnet-5-6` |
| Defence on risky hunts. **(found 2026-12-11)** Fall chance follows the share of life a kill takes, so a no-Defence build that kills faster falls less: at level 40 on the Forge Thrall, 6% a kill against 13% for a Defence-heavy build. Let Defence or armor cut the fall chance, so a sturdy build is the safer one to push into risky hunts | 3 | 5k | 6.0 | `claude-sonnet-5-5` |
| A bottom bar on phones and a side menu on desktop. **(playtest 2026-12-23)** Every change of screen takes two taps, starting in the top corner, the hardest spot to reach one-handed; badges hide behind one number on the menu button. Put Hunt, Shade, Pack, Workshop and More along the bottom with their badges. On desktop there are empty margins on both sides, so keep the menu open at the side | 4 | 7k | 5.7 | `claude-sonnet-5-6` |
| Levelling is too fast. **(pacing tool, 90 days)** Every attentive build reaches level 100 by day 70 (level 25 on day 3, level 50 on day 11), and even a daily check-in reaches it by day 73. Slow the late curve so the 90-day player is still climbing | 4 | 8k | 5.0 | `claude-sonnet-5-5` |
| Idle hunt weapon balance. **(build review 2026-12-03)** The idle formula now favours two-handers: at level 40 the falx kills about 25% faster than the next common melee weapon and The Last Harvest tops every weapon, while the war hammer and sling trail. Add an idle-hunt check like `idle/tools/arena-balance.ts` that keeps every weapon within a band, and pull the falx back and the hammer and sling up | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| Measure ENGAGE in the sim: watched kills take 1.3–1.9× the idle formula's time-to-kill, so the 0.5 swing share is high | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| Blood magic as a fourth spellbook: the engine already has Drain, Surge and Pact, but nothing in the game uses them | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| Small fixes from the playtest. **(playtest 2026-11-30)** `fight.html` logs two "unknown error … fetching the script" messages (probably the service worker on 127.0.0.1; confirm), and every Gloam target may still read "Bloodmarked" in some saves; check | 1 | 2k | 5.0 | `claude-sonnet-5-5` |
| Gate Hound fire leaves burning floor. After Unchained, Three-Head Fire leaves burning floor. The design asked for it and it was never built; `addPool()` in `sim.js` is what it would use. Rerun `node tools/catacombs.ts` and keep dungeon I in its band. | 2 | 4k | 5.0 | `claude-sonnet-5-5` |
| Daily Energy bonus from the Catacombs tab. The +2 daily Energy is only claimed by visiting the Gloam. Claim it on the Lanternfall Catacombs tab too, once a day in all. | 1 | 2k | 5.0 | `claude-sonnet-5-5` |
| The live hunt stays open and pays out on screen. **(playtest 2026-12-23)** The arena is the best-looking thing in the game, yet Hunt folds it away after five kills and forgets when it is opened again. Remember the choice, float the XP, obols and drops over the fallen enemy, and on desktop keep the arena beside the enemy list. Watched bouts should remember 2× too, as the Catacombs already do | 4 | 8k | 5.0 | `claude-sonnet-5-6` |
| Track a drop. **(playtest 2026-12-23)** With 130 uniques at 1 in 700 to 1 in 20,000, a hunter has odds but no goal. Let the player mark one drop as the hunted one: Hunt shows its picture, kills so far and the chance of having seen it by now, and the find gets the full moment when it lands. Needs kills counted per enemy, which the save does not do yet (the Bestiary needs the same count) | 3 | 6k | 5.0 | `claude-sonnet-5-6` |
| Cook while away: a hearth that cooks the creel on a timer, so long hunts need less tapping | 3 | 7k | 4.3 | `claude-sonnet-5-5` |
| Dress some hunt enemies and Gloam bots in the ten new armors (bone lamellar on the Drowned Centurion, vestments on the Ember Cultist, rime robe on the Frost Revenant), so they drop as loot and show up on rivals. Re-check hunt odds after | 2 | 5k | 4.0 | `claude-sonnet-5-5` |
| Techniques on hunts. **(build review 2026-12-03)** Techniques only work in arena bouts, so building Strength and Defence for Shield Bash, or Magic for Echo, does nothing for hunting. Give each technique a small idle-hunt effect (Sure Cut raises the glance share, Heavy Hand adds damage against armor, Ward trims damage taken) and show it on the Techniques page | 4 | 10k | 4.0 | `claude-sonnet-5-5` |
| Three deeds a day. **(playtest 2026-12-23)** The best hunt is one tap and then the game asks for nothing; the Pit, Catacombs, Gloam and Workshop have no reason to be visited on a given day. Offer three small goals at 00:00 UTC, one each for hunting, the arena and a trade (fell 200 Bone Archers, clear a stair, cook 20 fish), picked from what the shade has open. Finishing all three pays essence or a gem. The login gift (issue 37) rewards showing up; this rewards playing | 4 | 10k | 4.0 | `claude-sonnet-5-6` |
| Boss presentation. **(playtest 2026-11-30)** The Tollkeeper is a regular fighter who fell in about 15 s, with no name card or intro. Give story bosses a versus card with a line of dialogue, a tint or scale that sets them apart, enough life for a ~40 s bout, and a weapon-specific finisher when they fall | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Daily login gift with a 7-day streak (obols, then a charm on day 7) | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Shareable bout codes: a seed plus both builds, so anyone can watch a fight | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Elite spawns: about 1 kill in 25 is a Hardened, Burning or Swift variant with more XP and sure scrap | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Reinforce shields and armor too (+1 to +9 defense, same break rule as weapons) | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Catacomb first-clear trophies. The first clear of each dungeon in Lanternfall gives a named unique as a trophy. | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Catacomb cursed door. A door that carries a penalty for the rest of the run in exchange for a better boon. | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Closer Catacombs camera on portrait phones. On a portrait phone the camera pulls far out while the champion and the creatures are on opposite sides of a room, so they are tiny. Keep the champion and the nearest creatures readable without losing floor warnings. | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Highscores for Mining, Smithing, Fishing, Cooking and Slayer against the bot world | 3 | 9k | 3.3 | `claude-sonnet-5-5` |
| Slayer superiors: a rare stronger version of a task enemy with bonus XP and essence, like RuneScape's | 3 | 9k | 3.3 | `claude-sonnet-5-5` |
| More hats: helms as hunt loot, a few on hunt enemies and Gloam bots, more head pieces (a wolf-head hood, a laurel, a full-face murmillo helm) and a head slot in the Fight Sim's champion builder. Hats are Sutler-only today | 3 | 9k | 3.3 | `claude-sonnet-5-5` |
| Hybrid and set bonuses. **(build review 2026-12-03)** A second damage stat only raises combat level, so a blade-and-bow shade is strictly worse. Add a reward for carrying weapons of two styles (e.g. the secondary hits harder after a swap) and two or three relic pairs that grant a bonus when worn with a matching unique | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Loadout presets: switch between a farming build and a PK build in one tap | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Bout recap: damage by weapon, glances, blocks and stance breaks after each fight | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| 2v2 PK in the Gloam's regular target list, not just the Ladder (same recruited Sworn, so you can grind Infamy 2v2 too) | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Memory fragments: rare zone drops that are Encyclopedia pages of the shade's life; a full set gives a charm | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| A bestiary. **(playtest 2026-11-30)** Nothing rewards a 30–40 year old completionist after the story ends. Give each enemy an Encyclopedia page with your kill count, first kill date and a line of lore, and small permanent bonuses at 100 and 1,000 kills (+1% XP against it, a title). The save only counts kills in total, so count them per enemy first (Track a drop needs the same) | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Catacomb pair boons. Holding two particular boons (such as Ember Stride and Storm Chain) unlocks a stronger third. | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Combos between second attacks: a shield hook, leg wrap or hamstring sets up a follow-up the AI chains (a free chop, a lunge), with a combo callout | 4 | 14k | 2.9 | `claude-sonnet-5-5` |
| Unique collection page. **(items-100, 2026-12-11)** With 130 named uniques, the Encyclopedia can no longer list them all in one paragraph. Add a Collection page: every unique as a card grouped by zone and enemy, owned ones painted, unseen ones silhouetted with their odds, and a count per rarity | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Pin one unfinished quest. Show its current objective and progress on Hunt and the relevant trade screen | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Show each item's stats (damage, speed, defense, mobility) as a tooltip or line in the Fight Sim's loadout row | 2 | 8k | 2.5 | `claude-sonnet-5-5` |
| Bounties: put obols on a marked shade's head; bots claim them too | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Daily Catacombs seed with a best-run board. One shared seed a day, with a board of the best runs against the bot world. | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Ranked Catacombs depths past III. Harder, ranked depths below the Pale Descent. | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Rebalance the older weapons: the axe, mace and greatsword win only 15–25% against Varro's own gladius | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| Find why some 1v1 loadouts (a sword or war hammer main) still run past 150 s now and then | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| Feats (achievements) with titles shown on the highscores | 3 | 15k | 2.0 | `claude-sonnet-5-5` |
| Seasonal Infamy board that resets monthly | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| Longer skill curves past rank 8 (Slayer past 20) with unlocks along the way, and slower early ranks | 3 | 15k | 2.0 | `claude-opus-5-5` |
| Let food be eaten in watched duels and the Gloam, as a bout resource in the sim | 3 | 18k | 1.7 | `claude-opus-5-5` |
| Events: a Blood Moon weekend with double PK gold in the Gloam, or a Coliseum tournament | 4 | 25k | 1.6 | `claude-opus-5-5` |
| Ascension: pay the Ferryman to return to the living, reset to level 1 for a permanent bonus | 4 | 25k | 1.6 | `claude-opus-5-5` |
| A tomb to spend obols on. **(playtest 2026-12-23)** The dearest things for sale cost 25,000 obols, and an attentive hunter holds 3.6 million by day 30. Let the shade build its tomb among the living, a painted scene that fills up piece by piece: a carved stone, a lamp, statues of beaten bosses, a wall of finds. Each piece costs far more than the last and gives a small lasting comfort (a Pack slot, a faster shore). It fits the premise: the closest they come to the living world is how it remembers them | 4 | 25k | 1.6 | `claude-opus-5-6` |
| Coordinated 2v2 openers: one teammate draws the rival's swing while the other dashes in behind (rear hits are still only ~7% of 2v2 hits) | 3 | 20k | 1.5 | `claude-opus-5-5` |
| 2v2 Coliseum tiers with your Sworn companion | 3 | 20k | 1.5 | `claude-opus-5-5` |
| Rolled affixes on drops: common and fine gear with one or two rolled bonuses (rarity frames, named uniques and relics exist; see docs/items-plan.md) | 4 | 30k | 1.3 | `claude-opus-5-5` |
| Armor and shield uniques: named pieces need `engine/data.js` entries and their own drawing in `sprites.js` | 3 | 25k | 1.2 | `claude-sonnet-5-5` |
| Grave-digging, a gathering skill: materials for crafting, with its own XP and highscore board | 4 | 35k | 1.1 | `claude-sonnet-5-5` |
| The Pale Coliseum: a ladder of named NPC gladiators climbed one rung at a time (plan §6) | 4 | 40k | 1.0 | `claude-opus-5-5` |
| The Ledger: a player market with buy and sell orders and bot market makers (plan stage 9) | 4 | 70k | 0.6 | `claude-opus-5-5` |
