# Fighting ideas backlog

Ideas for the arena fight itself: the core loop, where a player watches their shade fight. The general
backlog stays in [ideas.md](ideas.md); anything about moves, animation, enemy and armor looks, fight
feel or fight AI goes here. Same scoring: impact (1–5) per 10k estimated tokens, best first. Fights
stay fully idle: no ideas that add in-fight input.

The plan that turns the top rows into ordered, tested tasks is [docs/fighting-plan.md](docs/fighting-plan.md).
Remove a row in the commit that implements it.

Rows marked **(gap audit 2026-12-03)** come from reading `data.js`, `sim.js`, `sprites.js` and
`enemies.ts`, not from a playtest. Each says what the code does today.

| Idea | Impact | Est. tokens | Score | Model |
| --- | --- | --- | --- | --- |
| Close-range stab penalty. **(gap audit 2026-12-03)** `strike()` never looks at distance, so a rapier, spear or trident hits as hard with its shaft against your chest as with its tip. Inside half its reach a long thrust does 65% damage and half stance, jams its own recovery by 0.12 s, and a trident's hinder fails; the tip zone (80%+ of reach) does 115%. Short thrusters (katar, low stab, spike, haft jab) are exempt | 5 | 6k | 8.3 | `claude-opus-5-5` |
| Fight regression harness: golden seeded bouts for every kit pair plus a close-versus-far thrust probe, run before any combat change so the rest can be measured. **(gap audit 2026-12-03)** Only `tools/hades-balance.js` and `sim-identity.test.ts` guard the sim today | 4 | 5k | 8.0 | `claude-sonnet-5-5` |
| Stab lunge. A thrust steps the fighter forward 0.25–0.45 on release, so a stab reaches further than a slash (rapier now reaches 2.2 against the sword's 2.0, only 10% more; the spear is 40% more). Tip-reach gap to the one-handed slash becomes at least 30% | 4 | 6k | 6.7 | `claude-opus-5-5` |
| Dash charges earned, not given. **(gap audit 2026-12-03)** Every kit starts with 2 charges (`moves` in `data.js`). Start at 1; the 2nd and 3rd come from quests and levels, mostly for rangers and mages (full proposal in the plan) | 5 | 10k | 5.0 | `claude-opus-5-5` |
| Weapon tip follows the target. The thrust clip always draws the full-length weapon, so a stab at close range pushes the blade through the body. Scale the extension to the real distance, and show a short guard-hand jab when the penalty zone applies | 4 | 8k | 5.0 | `gpt-6.2-astra` medium |
| Contact sheet and silhouette check: every weapon clip at 0.4, 0.7 and 1.0 of reach, every armor, every enemy, on one page at arena size. A review step for every art change in the plan | 4 | 8k | 5.0 | `claude-sonnet-5-5` |
| Telegraph colors: the windup glow says the attack type (unblockable, guard-break, heavy, ranged) so a viewer reads why a blow landed | 3 | 6k | 5.0 | `gpt-6.2-sol` medium |
| Distinct leather and "no armor" looks. **(gap audit 2026-12-03)** Leather is the fallback for no armor, so a bare shade and a leather-clad shade draw the same | 3 | 6k | 5.0 | `gpt-6.2-sol` medium |
| Dash afterimage and dust per style (dash, roll, blink), so a second or third charge is visible | 2 | 5k | 4.0 | `gpt-6.2-sol` low |
| Corner behavior for kiting ranged and mages: when backed to a wall with no charge, shove or snap-fire instead of standing | 3 | 8k | 3.8 | `claude-opus-5-5` |
| Hit reactions by weapon: a thrust makes the target fold at the point, a mace rocks the head, an axe turns the shoulders. Heavy weapons already shift weight; thrusts and bolts do not | 3 | 8k | 3.8 | `gpt-6.2-astra` medium |
| Armor tier looks. **(gap audit 2026-12-03)** The renderer has one look per armor type (`armorLooks` in `sprites.js`: plate, robes, scale, mantle, pelt, cuirass, segmentata) so Bronze and Obsidian plate draw alike. Add rivets, tint and trim by metal | 3 | 8k | 3.8 | `gpt-6.2-astra` medium |
| New armor types with their own look and numbers: padded gambeson (light melee), brigandine (mid), chain hauberk, bone harness (Slayer), ember plate and frost mail (zone rewards). Today there are 8 armor types for 5 classes | 4 | 12k | 3.3 | `gpt-6.2-astra` high |
| Distinct looks for the 13 enemies that still share a kit body (see the plan's enemy table), in zone batches of four | 4 | 12k per batch | 3.3 | `gpt-6.2-astra` high |
| Weapon trails by metal: a bronze streak, a grave-steel pale line, an obsidian ember | 2 | 6k | 3.3 | `gpt-6.2-sol` low |
| Footwork: pivot on a turn, backpedal when retreating, side-step while circling. Fighters currently face-and-slide | 3 | 10k | 3.0 | `gpt-6.2-astra` medium |
| Parry and block feedback: a held shield snaps, a weapon-on-weapon block sparks, and a well-timed block opens a riposte window | 3 | 10k | 3.0 | `claude-opus-5-5` |
| Enemy-specific moves: banshee wail that hinders, husk ember burst, gaoler chain pull, lurker trident drag. Each enemy still fights with its kit's moves | 4 | 20k | 2.0 | `claude-opus-5-5` |
| Beast enemies with their own bodies and moves (also on [ideas.md](ideas.md)); needs the enemy look pass first | 4 | 60k | 0.7 | `gpt-6.2-astra` high |
