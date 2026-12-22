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
| Plate behind the fighter HUD on desktop. **(visual review 2026-12-22)** Names, gauges and the gear line print straight over statues and shades, and nearly vanish on the pale Elysian Garden. Put a dark, soft-edged panel behind each card | 3 | 3k | 10.0 | `gpt-6.2-sol` low |
| Sharp arena on phones. **(visual review 2026-12-22)** `resize()` paints the floor, blood and obstacles at 1.25× while the portrait camera zooms to 2.85×, so they are stretched about 2.3× behind crisp fighters. Paint them at the portrait zoom, as sprites already are, and check memory. Retina desktop sprites also hit the 100 px cap in `setResolution` | 4 | 5k | 8.0 | `gpt-6.2-sol` medium |
| No black bands in portrait 2v2. **(visual review 2026-12-22)** When the phone camera pulls back to fit four fighters, the painted scenery ends and flat bands show above and below. Extend the cavern and water, or fade the edges to the map's color | 3 | 4k | 7.5 | `gpt-6.2-sol` medium |
| Impacts that show the wound. **(visual review 2026-12-22)** The white ring in `onEvent` sits on the struck torso and hides the contact, and every weapon gets the same ring. Use a thin slash along the cut, a point for thrusts and a low dust burst for blunt blows | 4 | 6k | 6.7 | `gpt-6.2-astra` medium |
| Bodies that lie on the sand. **(visual review 2026-12-22)** The shadow in `footing()` stays a small oval at the feet when a fighter falls, the blood pools there too, and the held weapon can stand upright. Stretch the shadow under the body, pool blood under the torso and drop the weapon flat | 4 | 6k | 6.7 | `gpt-6.2-astra` medium |
| Garden and temple flames. **(visual review 2026-12-22)** Brazier flames read as flat white-grey shapes, most of all in the garden. Give them a colored outer flame, a hot core and a pool of light on the floor | 2 | 3k | 6.7 | `gpt-6.2-sol` low |
| Blood with direction. **(visual review 2026-12-22)** Every stain is a smooth oval and every drop a circle, so a long bout looks polka-dotted. Stretch drops along their flight, use a few ragged splat shapes, add smears under rolls and slides and darken old stains | 4 | 7k | 5.7 | `gpt-6.2-astra` medium |
| Contact sheet and silhouette check: every weapon clip at 0.4, 0.7 and 1.0 of reach, every armor, every enemy, on one page at arena size. A review step for every art change in the plan | 4 | 8k | 5.0 | `claude-sonnet-5-5` |
| Telegraph colors: the windup glow says the attack type (unblockable, guard-break, heavy, ranged) so a viewer reads why a blow landed | 3 | 6k | 5.0 | `gpt-6.2-sol` medium |
| A dead caster's bolt kills the winner. **(signature review 2026-12-03)** A spell or arrow still in flight when its shooter dies can land after `duel.winner` is set, so the winner dies too and the Fight Sim logs a second death after VICTORY (12 of 60 seeded Stormcaller's rod mirrors). Drop a dead owner's projectiles, or stop them once the bout is decided, as `stepDots` now does for bleeds | 2 | 4k | 5.0 | `claude-sonnet-5-5` |
| Distinct leather and "no armor" looks. **(gap audit 2026-12-03)** Leather is the fallback for no armor, so a bare shade and a leather-clad shade draw the same | 3 | 6k | 5.0 | `gpt-6.2-sol` medium |
| A victory the winner takes part in. **(visual review 2026-12-22)** The winner drops into the idle pose and VICTORY prints over them. Add a raised-weapon pose, frame both fighters below the title and hide the winner's floating health bar | 4 | 8k | 5.0 | `gpt-6.2-astra` medium |
| Fighters lit by the arena. **(visual review 2026-12-22)** Shading and rim color come only from the team, so fighters look the same beside lava, blue flame or in daylight. Cast a soft directional shadow and tint sprites by map, with a warm lift near the pit and braziers. Tint at draw time to keep the sprite cache small | 4 | 10k | 4.0 | `gpt-6.2-astra` high |
| Hit reactions by weapon: a thrust makes the target fold at the point, a mace rocks the head, an axe turns the shoulders. Heavy weapons already shift weight; thrusts and bolts do not | 3 | 8k | 3.8 | `gpt-6.2-astra` medium |
| Armor tier looks. **(gap audit 2026-12-03)** The renderer has one look per armor type (`armorLooks` in `sprites.js`: plate, robes, scale, mantle, pelt, cuirass, segmentata) so Bronze and Obsidian plate draw alike. Add rivets, tint and trim by metal | 3 | 8k | 3.8 | `gpt-6.2-astra` medium |
| Fighters that show the fight. **(visual review 2026-12-22)** A shade at 1 health looks as clean as at the bell. Add blood on the struck side, on blades after a cut and torn or dented armor at two health steps, with the steps in the sprite cache key | 5 | 14k | 3.6 | `gpt-6.2-astra` high |
| Distinct looks for the 13 enemies that still share a kit body (see the plan's enemy table), in zone batches of four | 4 | 12k per batch | 3.3 | `gpt-6.2-astra` high |
| Weapon trails by metal: a bronze streak, a grave-steel pale line, an obsidian ember | 2 | 6k | 3.3 | `gpt-6.2-sol` low |
| Pivot on a planted foot during sharp turns between running directions | 3 | 10k | 3.0 | `gpt-6.2-astra` medium |
| Enemy-specific moves: banshee wail that hinders, husk ember burst, gaoler chain pull, lurker trident drag. Each enemy still fights with its kit's moves | 4 | 20k | 2.0 | `claude-opus-5-5` |
| Beast enemies with their own bodies and moves (also on [ideas.md](ideas.md)); needs the enemy look pass first | 4 | 60k | 0.7 | `gpt-6.2-astra` high |
