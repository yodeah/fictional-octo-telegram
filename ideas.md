# Game ideas backlog

Improvement ideas for the 2.5D arena (Underworld Duel) and the idle RPG (Ash & Obol). Score is impact
(1–5) per 10k estimated tokens, best first. Fights stay fully idle: ideas must not add in-fight input.

Split into two lists by which coding agent is the better fit: **Codex** for art, sprite/animation and
audio generation, and server/infra-flavored systems; **Claude** for gameplay systems, balance, UI and
content built on the existing idle RPG rules. The Model column is a starting suggestion, not a hard
rule — pick a stronger model for anything that turns out trickier than it looks, especially the ones
marked Opus below (bigger new systems or balance-sensitive changes).

## For Codex

| Idea | Game | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- | --- |
| Hit-stop and a slow-motion killing blow: a 60 ms freeze on heavy hits and criticals, and the last blow at 0.3× with a short zoom | Underworld Duel | 4 | 6k | 6.7 | GPT-5-Codex |
| Map hazards: a fighter knocked against the forge pit's edge is burned for a few points, with a flash | Underworld Duel | 3 | 8k | 3.8 | GPT-5-Codex |
| Synthesized sound for swings, hits, blocks, dashes and deaths, with a mute button | Underworld Duel | 4 | 12k | 3.3 | GPT-5-Codex |
| Floor spike traps that knockback can push fighters into | Underworld Duel | 4 | 15k | 2.7 | GPT-5-Codex |
| Crowd favor: big moments (staggers, wall slams, guard breaks) fill a meter over the HUD; a full meter lets that fighter's next killing blow be a rare weapon-specific execution | Underworld Duel | 5 | 22k | 2.3 | GPT-5-Codex |
| Better fallen poses and rare weapon-specific finishers | Underworld Duel | 3 | 15k | 2.0 | GPT-5-Codex |
| Painted portraits and a Hades-style versus card between bouts | Underworld Duel | 3 | 15k | 2.0 | GPT-5-Codex |
| Pictures for every item: a small icon per weapon, shield, armor, charm and material, reusing the sim's own sprite art where it can, shown in the Pack, Sutler, Workshop and Gloam target lists | Ash & Obol | 4 | 25k | 1.6 | GPT-5-Codex |
| Push notifications (attacked, offline cap reached, order filled); needs the server | Ash & Obol | 3 | 20k | 1.5 | GPT-5-Codex |
| Redraw the seven older weapons (sword, spear, mace, greatsword, crossbow, bow, staff) at the champions' detail | Underworld Duel | 3 | 32k | 0.9 | GPT-5-Codex |
| Replace the code-painted fighters with artist-drawn sprite sheets | Underworld Duel | 5 | 60k+ | 0.8 | GPT-5-Codex |
| Brotherhoods (clans) with a shared Vault, clan PK wars and a clan board; needs the server | Ash & Obol | 4 | 60k | 0.7 | GPT-5-Codex |
| Beast enemies (ash hounds, wraiths, a three-headed gate dog) with new baked sprites | Ash & Obol | 4 | 60k | 0.7 | GPT-5-Codex |

## For Claude

| Idea | Game | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- | --- |
| Rotate the map between bouts when Auto-rematch is on | Underworld Duel | 2 | 3k | 6.7 | Sonnet 5.5 |
| Win odds on Gloam targets from a few trial bouts, like the Pit (equal-CL bots won 3 of 4 against a tier-behind test shade) | Ash & Obol | 4 | 8k | 5.0 | Sonnet 5.5 |
| Measure ENGAGE in the sim: watched kills take 1.3–1.9× the idle formula's time-to-kill, so the 0.5 swing share is high | Ash & Obol | 3 | 6k | 5.0 | Sonnet 5.5 |
| Watched bouts fill the screen in landscape on a phone (rotate hint, hide the card chrome) | Ash & Obol | 2 | 4k | 5.0 | Sonnet 5.5 |
| Cinder Pit board: net winnings and biggest single win on the highscores | Ash & Obol | 2 | 4k | 5.0 | Sonnet 5.5 |
| Ferryman's Lantern: an upgrade that raises the offline cap from 24 h to 48 h | Ash & Obol | 2 | 5k | 4.0 | Sonnet 5.5 |
| Cinder Pit pairs are one-sided about 40% of the time (the sim decides build matchups clearly); draw pairs whose trial odds land near even | Ash & Obol | 2 | 5k | 4.0 | Sonnet 5.5 |
| Bow mirror bouts drag to ~100 s in the sim (both champion archers juke every arrow); tune before PK | Ash & Obol | 3 | 8k | 3.8 | Sonnet 5.5 |
| Daily login gift with a 7-day streak (obols, then a charm on day 7) | Ash & Obol | 3 | 8k | 3.8 | Sonnet 5.5 |
| Shareable bout codes: a seed plus both builds, so anyone can watch a fight | Ash & Obol | 3 | 8k | 3.8 | Sonnet 5.5 |
| Compare a Pack item with the equipped item in its slot before swapping | Ash & Obol | 3 | 8k | 3.8 | Sonnet 5.5 |
| Loadout presets: switch between a farming build and a PK build in one tap | Ash & Obol | 3 | 10k | 3.0 | Sonnet 5.5 |
| Bout recap: damage by weapon, glances, blocks and stance breaks after each fight | Ash & Obol | 3 | 10k | 3.0 | Sonnet 5.5 |
| 2v2 PK in the Gloam's regular target list, not just the Ladder (same recruited Sworn, so you can grind Infamy 2v2 too) | Ash & Obol | 3 | 10k | 3.0 | Sonnet 5.5 |
| Combos between second attacks: a shield hook, leg wrap or hamstring sets up a follow-up the AI chains (a free chop, a lunge), with a combo callout | Underworld Duel | 4 | 14k | 2.9 | Sonnet 5.5 |
| Boons: before each bout both sides draw a random blessing (burning dash, chain lightning, lifesteal) | Underworld Duel | 5 | 18k | 2.8 | Opus 5.5 |
| Champion-level AI for every class (or a wits stat): the champions now dodge so well that they beat the generic shooters and mages 95–100% | Underworld Duel | 3 | 12k | 2.5 | Opus 5.5 |
| Show each item's stats (damage, speed, defense, mobility) as a tooltip or line in the loadout row | Underworld Duel | 2 | 8k | 2.5 | Sonnet 5.5 |
| Bounties: put obols on a marked shade's head; bots claim them too | Ash & Obol | 3 | 12k | 2.5 | Sonnet 5.5 |
| The encyclopedia opens from a "?" next to the relevant screen or action (not just its own tab), jumping straight to that entry, and its entries get a picture each, not just the three stage plates | Ash & Obol | 3 | 12k | 2.5 | Sonnet 5.5 |
| Rebalance the older weapons: the axe, mace and greatsword win only 15–25% against Varro's own gladius | Underworld Duel | 2 | 10k | 2.0 | Sonnet 5.5 |
| Find why some 1v1 loadouts (a sword or war hammer main) still run past 150 s now and then | Underworld Duel | 2 | 10k | 2.0 | Sonnet 5.5 |
| Feats (achievements) with titles shown on the highscores | Ash & Obol | 3 | 15k | 2.0 | Sonnet 5.5 |
| Seasonal Infamy board that resets monthly | Ash & Obol | 2 | 10k | 2.0 | Sonnet 5.5 |
| A revamped Pack: a paper-doll view of your own shade wearing its equipped weapon, shield, armor and charm, built out from the existing ChampionPreview, with swaps previewed on the figure before you commit | Ash & Obol | 4 | 20k | 2.0 | Opus 5.5 |
| Events: a Blood Moon weekend with double PK gold in the Gloam, or a Coliseum tournament | Ash & Obol | 4 | 25k | 1.6 | Opus 5.5 |
| Ascension: pay the Ferryman to return to the living, reset to level 1 for a permanent bonus | Ash & Obol | 4 | 25k | 1.6 | Opus 5.5 |
| Coordinated 2v2 openers: one teammate draws the rival's swing while the other dashes in behind (rear hits are still only ~7% of 2v2 hits) | Underworld Duel | 3 | 20k | 1.5 | Opus 5.5 |
| 2v2 Coliseum tiers with your Sworn companion | Ash & Obol | 3 | 20k | 1.5 | Opus 5.5 |
| Idle-RPG roster: name fighters, save their gear and records in the browser and pick from the stable for each bout | Underworld Duel | 5 | 40k | 1.3 | Sonnet 5.5 |
| Grave-digging, a gathering skill: materials for crafting, with its own XP and highscore board | Ash & Obol | 4 | 35k | 1.1 | Sonnet 5.5 |
