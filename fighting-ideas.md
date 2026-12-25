# Fighting ideas backlog

Ideas for the arena fight itself: the core loop, where a player watches their shade fight. The general
backlog stays in [ideas.md](ideas.md); anything about moves, animation, enemy and armor looks, fight
feel or fight AI goes here. Same scoring: impact (1–5) per 10k estimated tokens, best first. Fights
stay fully idle: no ideas that add in-fight input.

The plan that turns the top rows into ordered, tested tasks is [docs/fighting-plan.md](docs/fighting-plan.md).
Remove a row in the commit that implements it.

Rows marked **(gap audit 2026-12-03)** come from reading `data.js`, `sim.js`, `sprites.js` and
`enemies.ts`, not from a playtest. Each says what the code does today. Rows marked **(arena review 2026-12-24)** come from
watched and simulated bouts; [tasks.md](tasks.md) has their prompts.

| Idea | Impact | Est. tokens | Score | Model | Issue |
| --- | --- | --- | --- | --- | --- |
| Dress the back of the fighters. **(arena review 2026-12-24)** From behind, melee fighters are a bare, featureless torso with bare buttocks, because the loincloth is drawn only at the front. The nearer fighter is often seen from behind. | 4 | 5k | 8.0 | `gpt-6.2-astra` medium | [153](issues/153-dressed-backs.md) ready |
| Make blows land in the live hunt. **(arena review 2026-12-24)** Watched bouts freeze for a split second on heavy and critical blows, which gives them weight. The live hunt, the fight players see most, skips that, so the same blows feel light. | 4 | 5k | 8.0 | `claude-opus-5-6` medium | [159](issues/159-live-hunt-impacts.md) ready |
| Show the fighter hidden behind the other. **(arena review 2026-12-24)** In 29% of melee hits, the fighters are lined up top to bottom and the nearer one covers the other. You see an effect but not who did what. | 3 | 4k | 7.5 | `gpt-6.2-astra` medium | [160](issues/160-outline-hidden-fighter.md) ready |
| Use the wide fighting stance everywhere. **(arena review 2026-12-24)** The current stance is upright with the knees together. A better one already exists: weight low, feet apart, shoulders turned into the blow. Only the Fight Sim’s New Varro uses it, never the RPG. | 5 | 8k | 6.3 | `gpt-6.2-astra` high | [152](issues/152-wide-stance.md) ready |
| Contact sheet and silhouette check: every weapon clip at 0.4, 0.7 and 1.0 of reach, every armor, every enemy, on one page at arena size. A review step for every art change in the plan | 4 | 8k | 5.0 | `claude-sonnet-5-5` | [074](issues/074-contact-sheet-and-silhouette-check.md) ready |
| Telegraph colors: the windup glow says the attack type (unblockable, guard-break, heavy, ranged) so a viewer reads why a blow landed | 3 | 6k | 5.0 | `gpt-6.2-sol` medium | [075](issues/075-telegraph-colors.md) ready |
| A dead caster's bolt kills the winner. **(measured 2026-12-23)** A spell or arrow still in flight can land after `duel.winner` is set, so the winner dies too: 5 of 40 Stormcaller's rod mirrors, 1–2 of 40 with bows. Stop projectiles from striking once the bout is decided, as `stepDots` does for bleeds | 2 | 4k | 5.0 | `claude-sonnet-5-5` | [076](issues/076-stop-a-dead-caster-s-bolt-killing-the-winner.md) ready |
| A victory the winner takes part in. **(visual review 2026-12-22)** The winner drops into the idle pose and VICTORY prints over them. Add a raised-weapon pose, frame both fighters below the title and hide the winner's floating health bar | 4 | 8k | 5.0 | `gpt-6.2-astra` medium | [078](issues/078-victory-pose.md) ready |
| Carry the Marshal and Gatekeeper into the arena. **(playtest 2026-12-24)** Match the maul, lantern crown and glaive to their paintings | 4 | 8k | 5.0 | `gpt-6.2-sol` medium | [131](issues/131-boss-silhouettes.md) ready |
| Redraw the crested helmet from the side and back. **(arena review 2026-12-24)** From the front it is a great gladiator helmet. From the side and back, the dome is a plain circle over a wide brim, so it looks like a sun hat. Nine of the 19 hunt enemies wear it. | 3 | 6k | 5.0 | `gpt-6.2-astra` medium | [154](issues/154-crested-helmet.md) ready |
| Cut the dead time after a dash. **(arena review 2026-12-24)** The first dash, around level 17 for an ordinary build, slows the fight down. Without a dash there is almost no dead time. With one, two greatswords spend half the bout circling at a distance. | 5 | 10k | 5.0 | `claude-opus-5-6` high | [161](issues/161-dead-time-after-dash.md) ready |
| Stop long weapons at the body. **(arena review 2026-12-24)** Up close, a spear passes right through the opponent even before the thrust begins. 13% of melee hits land at that distance. | 3 | 6k | 5.0 | `gpt-6.2-astra` medium | [163](issues/163-long-weapons-stop.md) ready |
| Keep your shade red in raid replays. Your shade is the second fighter there, so it turns blue and moves to the right, unlike everywhere else. | 2 | 4k | 5.0 | `claude-sonnet-5-6` medium | [165](issues/165-raid-replay-sides.md) ready |
| Fighters lit by the arena. **(visual review 2026-12-22)** Shading and rim color come only from the team, so fighters look the same beside lava, blue flame or in daylight. Cast a soft directional shadow and tint sprites by map, with a warm lift near the pit and braziers. Tint at draw time to keep the sprite cache small | 4 | 10k | 4.0 | `gpt-6.2-astra` high | [079](issues/079-fighters-lit-by-the-arena.md) ready |
| Show the weapon’s metal in the arena. **(arena review 2026-12-24)** A level 95 sword looks exactly like the first Bronze one. Players spend the whole game chasing better metal and never see it in a fight. | 4 | 10k | 4.0 | `gpt-6.2-astra` high | [155](issues/155-weapon-metals.md) ready |
| Hit reactions by weapon: a thrust makes the target fold at the point, a mace rocks the head, an axe turns the shoulders. Heavy weapons already shift weight; thrusts and bolts do not | 3 | 8k | 3.8 | `gpt-6.2-astra` medium | [080](issues/080-hit-reactions-by-weapon.md) ready |
| Armor tier looks. **(gap audit 2026-12-03)** The renderer has one look per armor type (`armorLooks` in `sprites.js`: plate, robes, scale, mantle, pelt, cuirass, segmentata) so Bronze and Obsidian plate draw alike. Add rivets, tint and trim by metal | 3 | 8k | 3.8 | `gpt-6.2-astra` medium | [081](issues/081-armor-tier-looks.md) blocked by 74 |
| Fighters that show the fight. **(visual review 2026-12-22)** A shade at 1 health looks as clean as at the bell. Add blood on the struck side, on blades after a cut and torn or dented armor at two health steps, with the steps in the sprite cache key | 5 | 14k | 3.6 | `gpt-6.2-astra` high | [082](issues/082-fighters-show-damage.md) ready |
| Distinct looks for the 13 enemies that still share a kit body (see the plan's enemy table), in zone batches of four | 4 | 12k | 3.3 | `gpt-6.2-astra` high | [083](issues/083-distinct-looks-for-the-shared-body-enemies.md) blocked by 74, 154 |
| Weapon trails by metal: a bronze streak, a grave-steel pale line, an obsidian ember | 2 | 6k | 3.3 | `gpt-6.2-sol` low | [084](issues/084-weapon-trails-by-metal.md) ready |
| Turn the fight side-on to the camera. **(arena review 2026-12-24)** Swings, lunges and staggers read best from the side, yet only 31% of melee hits happen clearly side by side. This fixes the cause of the overlap. Proposal 160 only softens it. | 4 | 12k | 3.3 | `claude-opus-5-6` high | [162](issues/162-side-on-fights.md) blocked by 161 |
| Pivot on a planted foot during sharp turns between running directions | 3 | 10k | 3.0 | `gpt-6.2-astra` medium | [085](issues/085-planted-foot-pivots.md) ready |
| Enemy-specific moves: banshee wail that hinders, husk ember burst, gaoler chain pull, lurker trident drag. Each enemy still fights with its kit's moves | 4 | 20k | 2.0 | `claude-opus-5-5` | [086](issues/086-enemy-specific-moves.md) blocked by 83 |
