# Game ideas backlog

Improvement ideas for Ash & Obol, including its arena engine and Fight Sim. Score is impact
(1–5) per 10k estimated tokens, best first. Fights stay fully idle: ideas must not add in-fight input.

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
explanations say what was seen, so the impact can be judged without replaying.

## For Codex

| Idea | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- |
| A short camera zoom on the killing blow (the hit-stop and 0.3× slow motion are already in) | 2 | 3k | 6.7 | `gpt-6.2-sol` low |
| Synthesized sound for swings, hits, blocks, dashes and deaths, with a mute button. **(playtest 2026-11-30)** The game is silent; for a gory arena that is the single biggest gap in feel, and it is what makes a 15–20 year old watch a second kill. Add a crowd roar on a stagger or kill and a short death sting | 5 | 12k | 4.2 | `gpt-6.2-sol` medium |
| Profile seeded cold and warm 2v2 bouts on phones. Warm a few common champion poses before the bout, cap the sprite cache by pixel area, and scale ambient effects to the device budget | 4 | 10k | 4.0 | `gpt-6.2-sol` medium |
| Map hazards: a fighter knocked against the forge pit's edge is burned for a few points, with a flash | 3 | 8k | 3.8 | `gpt-6.2-sol` medium |
| Floor spike traps that knockback can push fighters into | 4 | 15k | 2.7 | `gpt-6.2-sol` high |
| Paint a compact route map linking the Drowned Temple, Molten Forge and Elysian Garden. Reuse the three existing stage paintings as chapter previews | 3 | 11k | 2.7 | `gpt-6.2-sol` medium |
| Earned scars and trophies on the shade's sprite from bosses and kill milestones | 2 | 8k | 2.5 | `gpt-6.2-sol` medium |
| Crowd favor: big moments (staggers, wall slams, guard breaks) fill a meter over the HUD; a full meter lets that fighter's next killing blow be a rare weapon-specific execution | 5 | 22k | 2.3 | `gpt-6.2-astra` high |
| Item art for the eight quest and Slayer weapons, the Gaoler's hood, fish, food and soul essence (they show line icons now) | 3 | 14k | 2.1 | `gpt-6.2-sol` medium |
| Better fallen poses and rare weapon-specific finishers | 3 | 15k | 2.0 | `gpt-6.2-astra` medium |
| Painted portraits and a Hades-style versus card between bouts | 3 | 15k | 2.0 | `gpt-6.2-astra` medium |
| Art for the descent through hell's levels: a painted arrival scene for each location, a portrait for each location's sutler, and a darker palette for each deeper circle. Reuse the three stage paintings where they fit. Goes with the Claude "Locations to descend through" row and the route map | 3 | 15k | 2.0 | `gpt-6.2-sol` medium |
| Paint heraldic emblems for the Gloam ladder ranks and reuse them on rival profiles and Highscores | 2 | 12k | 1.7 | `gpt-6.2-sol` medium |
| Extend the item art to the rest of the catalog and show it on Gloam targets | 4 | 25k | 1.6 | `gpt-6.2-sol` medium |
| Push notifications (attacked, offline cap reached, order filled); needs the server | 3 | 20k | 1.5 | `gpt-6.2-sol` high |
| Own arena sprites for the quest and Slayer weapons (they draw as the weapon they move like) | 3 | 20k | 1.5 | `gpt-6.2-astra` high |
| Own looks for the four Slayer enemies, which reuse existing fighter kits | 3 | 25k | 1.2 | `gpt-6.2-astra` high |
| Redraw the seven older weapons (sword, spear, mace, greatsword, crossbow, bow, staff) at the champions' detail | 3 | 32k | 0.9 | `gpt-6.2-astra` high |
| Replace the code-painted fighters with artist-drawn sprite sheets | 5 | 60k+ | 0.8 | `gpt-6.2-astra` high |
| Brotherhoods (clans) with a shared Vault, clan PK wars and a clan board; needs the server | 4 | 60k | 0.7 | `gpt-6.2-astra` high |
| Beast enemies (ash hounds, wraiths, a three-headed gate dog) with new baked sprites | 4 | 60k | 0.7 | `gpt-6.2-astra` high |

## For Claude

| Idea | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- |
| Hide the Fight Sim's developer links. **(playtest 2026-11-30)** Players see "Varro comparison · 2v2", "Varro mirror", "Blender Varro" and "Sprite Preview" under the arena. Show them only with `?dev`, keep Menu | 1 | 1k | 10.0 | `claude-sonnet-5-5` |
| Explain the kill time on Hunt. **(playtest 2026-11-30)** An enemy row says "12 s a kill" while the live panel says "Kill cycle 35 s"; the gap is rest and looting, but nothing says so. Show "4 s fight + 8 s rest" on the row, or label the panel figure "with rest" | 2 | 2k | 10.0 | `claude-sonnet-5-5` |
| A faster first five minutes. **(playtest 2026-11-30)** The first three kills took about 90 s and the shade was still level 1; level 2 needed about 15 more kills. A 15-year-old leaves before the first level-up. Aim for a kill every ~8 s and level 2 within a minute: soften the Restless Shade or the first few `xpToNext` steps, and let the first kill drop the bronze sword. Check bots and offline pacing still look right | 4 | 5k | 8.0 | `claude-sonnet-5-5` |
| Don't spoil Gloam bouts. **(playtest 2026-11-30)** After Attack, the record already read "1 lost" and the purse had dropped while the bout was still playing, at the bottom of a long page below the Sworn and Ladder lists. Play the bout in a modal like the Tollkeeper's and reveal the result, purse change and Infamy only when it ends (Skip reveals at once) | 3 | 4k | 7.5 | `claude-sonnet-5-5` |
| A "what next" strip on Hunt: the next enemy you can farm, the next gear tier, the open quest step | 4 | 6k | 6.7 | `claude-sonnet-5-5` |
| The first Glimpse. **(playtest 2026-11-30)** Beating the Tollkeeper ends The Last Crossing with only a "Claim reward" button, though the premise promises a glance at the living world. Add a one-screen scene after it: a few lines of text over the existing river or stage art, the shade's name, one memory of the sand. Saved in the Encyclopedia so it can be reread. A cheap first slice of the Glimpses idea below | 4 | 6k | 6.7 | `claude-sonnet-5-5` |
| Away report highlight: offer to watch the closest bot raid instead of only listing them | 3 | 5k | 6.0 | `claude-sonnet-5-5` |
| Opt-in auto-equip. **(playtest 2026-11-30)** After 8 h away the shade still had empty shield and armor slots, with 8 bucklers and 11 leathers in the Pack. A Pack toggle that equips an item when it is a clear upgrade for the current hunt (the Pack already computes "+N% kills/hr"), and says so in the away report | 3 | 5k | 6.0 | `claude-sonnet-5-5` |
| Show what is waiting on the menu. **(playtest 2026-11-30)** Nothing on the start screen says grudges have refilled, the Sutler restocked, the cart or creel is full or a quest can be claimed. Put small counts on the Lanternfall card and shortcuts, from the same data as the "!" marks in the game menu | 3 | 5k | 6.0 | `claude-sonnet-5-5` |
| Follow the best hunt. **(playtest 2026-11-30)** The shade farmed a level-1 Restless Shade all night while it climbed from level 2 to 10, and 24 stat points sat unspent because "wait for me" is the default. Add an optional "move to the best safe target" setting that `advance()` checks after each level, and default new shades to auto-spend in the style they picked first | 4 | 7k | 5.7 | `claude-sonnet-5-5` |
| Win odds on Gloam targets from a few trial bouts, like the Pit (equal-CL bots won 3 of 4 against a tier-behind test shade) | 4 | 8k | 5.0 | `claude-sonnet-5-5` |
| Measure ENGAGE in the sim: watched kills take 1.3–1.9× the idle formula's time-to-kill, so the 0.5 swing share is high | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| Blood magic as a fourth spellbook: the engine already has Drain, Surge and Pact, but nothing in the game uses them | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| Check PK XP against hunting. **(playtest 2026-11-30)** A level-10 shade earning 5,494 XP/h on hunts was offered 4,029 XP for one CL 17 win and up to ~107k XP for a CL 56 Bloodmarked target. Run trial bouts to see how often an under-levelled shade wins those, then cap PK XP (for example to an hour of the shade's best hunt) if it beats farming | 3 | 6k | 5.0 | `claude-opus-5-5` |
| Watched bouts fill the screen in landscape on a phone (rotate hint, hide the card chrome) | 2 | 4k | 5.0 | `claude-sonnet-5-5` |
| Cinder Pit board: net winnings and biggest single win on the highscores | 2 | 4k | 5.0 | `claude-sonnet-5-5` |
| Open the relevant Encyclopedia entry directly from a help button beside a screen or action | 3 | 6k | 5.0 | `claude-sonnet-5-5` |
| A reachable Ladder. **(playtest 2026-11-30)** A CL 13 shade is offered Challenge on the CL 101 top ten in both 1v1 and 2v2. Show the rank just above you and the next few within reach, with the top ten as a read-only list | 2 | 4k | 5.0 | `claude-sonnet-5-5` |
| Pacing simulator (`tools/pacing.js`): a scripted player runs 30 idle days and prints level, gold and tier per day | 3 | 7k | 4.3 | `claude-sonnet-5-5` |
| Cook while away: a hearth that cooks the creel on a timer, so long hunts need less tapping | 3 | 7k | 4.3 | `claude-sonnet-5-5` |
| Pack cleanup after a night away. **(playtest 2026-11-30)** One 8 h absence filled all 32 slots with 11 bronze axes, 8 bucklers and 11 leathers, and new loot started going to the Sutler at 40%. Stack identical gear in one slot, and add an opt-in "salvage duplicates below what I wear" that turns them into scrap. Every login currently starts with cleanup | 4 | 10k | 4.0 | `claude-sonnet-5-5` |
| Ferryman's Lantern: an upgrade that raises the offline cap from 24 h to 48 h | 2 | 5k | 4.0 | `claude-sonnet-5-5` |
| Cinder Pit pairs are one-sided about 40% of the time (the sim decides build matchups clearly); draw pairs whose trial odds land near even | 2 | 5k | 4.0 | `claude-sonnet-5-5` |
| Boss presentation. **(playtest 2026-11-30)** The Tollkeeper is a regular fighter who fell in about 15 s, with no name card or intro. Give story bosses a versus card with a line of dialogue, a tint or scale that sets them apart, enough life for a ~40 s bout, and a weapon-specific finisher when they fall | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Bow mirror bouts drag to ~100 s in the sim (both champion archers juke every arrow); tune before PK | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Daily login gift with a 7-day streak (obols, then a charm on day 7) | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Shareable bout codes: a seed plus both builds, so anyone can watch a fight | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Elite spawns: about 1 kill in 25 is a Hardened, Burning or Swift variant with more XP and sure scrap | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| Reinforce shields and armor too (+1 to +9 defense, same break rule as weapons) | 3 | 8k | 3.8 | `claude-sonnet-5-5` |
| A smaller Sutler list. **(playtest 2026-11-30)** The bronze tab lists 30+ items that look alike, most of which a Blade shade can't use well. Default the list to the shade's style with a "show all" toggle, and give each row its key number (damage, defense) and the "+N% kills/hr" the suggestion card already computes | 2 | 6k | 3.3 | `claude-sonnet-5-5` |
| Highscores for Mining, Smithing, Fishing, Cooking and Slayer against the bot world | 3 | 9k | 3.3 | `claude-sonnet-5-5` |
| Slayer superiors: a rare stronger version of a task enemy with bonus XP and essence, like RuneScape's | 3 | 9k | 3.3 | `claude-sonnet-5-5` |
| Small fixes from the playtest. **(playtest 2026-11-30)** The news feed pluralizes "Drowned Legionarys"; every Gloam target showed "Bloodmarked", so the label tells nothing; `fight.html` logged two "unknown error … fetching the script" messages (probably the service worker on 127.0.0.1; confirm) | 1 | 3k | 3.3 | `claude-sonnet-5-5` |
| Loadout presets: switch between a farming build and a PK build in one tap | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Bout recap: damage by weapon, glances, blocks and stance breaks after each fight | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| 2v2 PK in the Gloam's regular target list, not just the Ladder (same recruited Sworn, so you can grind Infamy 2v2 too) | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Save export and import codes, so a shade can move between phone and laptop (plan §12) | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Memory fragments: rare zone drops that are Encyclopedia pages of the shade's life; a full set gives a charm | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| A bestiary. **(playtest 2026-11-30)** Nothing rewards a 30–40 year old completionist after the story ends. Give each enemy an Encyclopedia page with your kill count, first kill date and a line of lore, and small permanent bonuses at 100 and 1,000 kills (+1% XP against it, a title). The kill counts already exist | 3 | 10k | 3.0 | `claude-sonnet-5-5` |
| Combos between second attacks: a shield hook, leg wrap or hamstring sets up a follow-up the AI chains (a free chop, a lunge), with a combo callout | 4 | 14k | 2.9 | `claude-sonnet-5-5` |
| Boons: before each bout both sides draw a random blessing (burning dash, chain lightning, lifesteal) | 5 | 18k | 2.8 | `claude-opus-5-5` |
| Continue the story past The Last Crossing. **(playtest 2026-11-30)** The only story chapter is three steps long and was finished about 10 minutes in, after which only trade quests remain. Add one chapter per zone (Molten Forge, Elysian Garden) of 3–4 steps each that mix hunt counts, a trade delivery and a watched boss duel, so Hunt always shows a story step. Each chapter should end closer to the living world. Replaces "More quest chains with story steps" | 5 | 20k | 2.5 | `claude-opus-5-5` |
| Champion-level AI for every class (or a wits stat): the champions now dodge so well that they beat the generic shooters and mages 95–100% | 3 | 12k | 2.5 | `claude-opus-5-5` |
| Pin one unfinished quest. Show its current objective and progress on Hunt and the relevant trade screen | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Show each item's stats (damage, speed, defense, mobility) as a tooltip or line in the Fight Sim's loadout row | 2 | 8k | 2.5 | `claude-sonnet-5-5` |
| Bounties: put obols on a marked shade's head; bots claim them too | 3 | 12k | 2.5 | `claude-sonnet-5-5` |
| Locations to descend through, each with its own Sutler. Turn the three zones (Drowned Temple, Molten Forge, Elysian Garden, and later circles) into places you travel to as you descend through hell's levels. Each one opens with a story chapter or zone boss, and its traders sell different things. The Temple sutler sells bronze blades and shields; the Forge smith sells iron, heavy weapons and hammers; the Garden's keeper sells grave-steel, staves and charms. Each sutler restocks on its own. Traveling sets where you hunt and which sutler you see, so a new circle feels like a new place to shop and not just a new row on Hunt. Fits with the story chapters, Glimpses and route map ideas. The art is a separate Codex row | 4 | 18k | 2.2 | `claude-sonnet-5-5` |
| Rebalance the older weapons: the axe, mace and greatsword win only 15–25% against Varro's own gladius | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| Find why some 1v1 loadouts (a sword or war hammer main) still run past 150 s now and then | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| Feats (achievements) with titles shown on the highscores | 3 | 15k | 2.0 | `claude-sonnet-5-5` |
| Seasonal Infamy board that resets monthly | 2 | 10k | 2.0 | `claude-sonnet-5-5` |
| A revamped Pack: a paper-doll view of your own shade wearing its equipped weapon, shield, armor and charm, built out from the existing ChampionPreview, with swaps previewed on the figure before you commit | 4 | 20k | 2.0 | `claude-opus-5-5` |
| Zone bosses and Glimpses: a named watched boss closes each zone and unlocks a short scene of the living world. **(playtest 2026-11-30)** The highest-impact idea for long-term retention: it turns the premise into the reason to level. Start with "The first Glimpse" and "Boss presentation" above, then build the rest on the story chapters | 5 | 25k | 2.0 | `claude-opus-5-5` |
| Longer skill curves past rank 8 (Slayer past 20) with unlocks along the way, and slower early ranks | 3 | 15k | 2.0 | `claude-opus-5-5` |
| Let food be eaten in watched duels and the Gloam, as a bout resource in the sim | 3 | 18k | 1.7 | `claude-opus-5-5` |
| Events: a Blood Moon weekend with double PK gold in the Gloam, or a Coliseum tournament | 4 | 25k | 1.6 | `claude-opus-5-5` |
| Ascension: pay the Ferryman to return to the living, reset to level 1 for a permanent bonus | 4 | 25k | 1.6 | `claude-opus-5-5` |
| Coordinated 2v2 openers: one teammate draws the rival's swing while the other dashes in behind (rear hits are still only ~7% of 2v2 hits) | 3 | 20k | 1.5 | `claude-opus-5-5` |
| 2v2 Coliseum tiers with your Sworn companion | 3 | 20k | 1.5 | `claude-opus-5-5` |
| Item rarity and affixes: common, fine and relic drops with one or two rolled bonuses | 4 | 30k | 1.3 | `claude-opus-5-5` |
| Grave-digging, a gathering skill: materials for crafting, with its own XP and highscore board | 4 | 35k | 1.1 | `claude-sonnet-5-5` |
| The Pale Coliseum: a ladder of named NPC gladiators climbed one rung at a time (plan §6) | 4 | 40k | 1.0 | `claude-opus-5-5` |
| The Ledger: a player market with buy and sell orders and bot market makers (plan stage 9) | 4 | 70k | 0.6 | `claude-opus-5-5` |
