# Fighting polish plan

How the fight and its arenas should look, and the order of that work, is in [arena-look-plan.md](arena-look-plan.md).

The arena fight is the core loop: the player watches their shade fight. This plan covers four
things: the thin armor and enemy roster, the stab model, how dashes are earned, and the other gaps
found on the way. It is a plan, not shipped behavior; when a task ships, update
[mechanics.md](mechanics.md) and [architecture.md](architecture.md) and delete the row from
[../fighting-ideas.md](../fighting-ideas.md). Written against `fccee50`.

## What the code does today

Read from `idle/public/engine/` and `idle/src/rules/`:

- **Stabs.** `thrust` is a narrow cone (`covers()` in `sim.js`). `strike()` never reads the distance
  between fighters, so a blow does the same at the shaft as at the tip. The only close-range logic is
  the AI backing off a rapier under 1.45 (`sim.js` line 325). Reach: rapier 2.2, katar 1.65, spear 2.8,
  trident 2.85, sword Lunge 2.75, against the one-handed slashes at 1.8–2.0. The rapier outreaches a
  sword by only 10%. The thrust clip draws the full weapon whatever the distance, so a close stab
  pushes the blade into the body.
- **Dashes.** `moves` in `data.js`: dash, roll and blink all start with 2 charges. Melee dash,
  ranged roll, magic blink are picked from the weapon's style (`body[style]` in `build.ts`). Nothing
  in a save or a quest changes the count, so the second charge is free from level 1 for everyone,
  enemies included. A dash also cancels the fighter's own attack and gives invulnerability frames
  (`safe`), so a free second charge is a free second escape.
- **Armor.** Eighteen types: scale, mantle, plate, leather, robes, segmentata, cuirass, pelt, mail,
  linothorax, bonemail, hide, cloak, gambeson, shroud, vestment, rimerobe and habit. The renderer
  has a look for each (`armorLooks` in `sprites.js`, leather in the body drawing), and a shade without
  armor is drawn bare (`appearance.bare`). There is one look per type, so Bronze and Obsidian plate draw the same. Armor changes
  numbers and a coat of color, and does not change how a fighter moves.
- **Enemies.** 20 enemies on 13 kits. Five have their own look (Mire Lurker, Cinder Husk, Pale
  Banshee, Chained Gaoler, the Tollkeeper) and both Pit Champions have painted champion sprites. The other 13
  are a kit body with a weapon, shield and armor tint, and they animate as that kit does:

| Shared body (kit) | Enemies that look alike |
| --- | --- |
| raider | Restless Shade, Shade Reaver, Garden Reaper |
| hoplite | Drowned Legionary, Drowned Centurion |
| huntress | Bone Archer |
| breaker | Forge Thrall |
| frostmage | Frost Revenant |
| emberpriest | Ember Cultist |
| duelist | Hollow Duelist |
| marksman | Slag Marksman |
| stormmage | Storm Wraith |
| executioner | Grave Warden |

  Two enemies (Warden and Revenant) also share a body with a Slayer quarry in the same zone.

## Principles for every task

1. **Measure first.** No combat number changes until the regression harness (F0) exists and has a
   recorded baseline. A change that shifts win rates, bout length or draw rate must say so.
2. **Test the behavior and look at the result.** Each task has automated tests (listed) and a visual
   review on the contact sheet (F1) at arena size and at 375 px.
3. **Refine pass.** Each task ends with a second short pass after the first playtest: fix what looked
   wrong, tighten numbers, rerun the harness. A task is not done until that pass is recorded in its
   commit message.
4. **Playable at every commit**, per `AGENTS.md`. Update the Encyclopedia and tutorial when a
   mechanic, enemy or quest changes.
5. Arena art direction applies: stab impacts are stylized and brief, no close-ups, no prolonged
   suffering.

## Tasks

Do them in order; F0 and F1 unblock everything and are cheap.

### F0 · Fight regression harness

- Add a seeded tool (extend `tools/hades-balance.js`, wrap it in a vitest) that runs every kit pair
  at fixed seeds on all three maps and records win rate, mean and p90 bout length, draw rate, hits
  per bout, dash count per fighter, and the share of hits landed at the shaft versus the tip.
- Commit the baseline JSON under `idle/tests/fixtures/` and fail a test when a metric drifts more
  than a stated tolerance without an updated baseline.
- Add a thrust probe: two stationary dummies at 0.4, 0.7 and 1.0 of reach, same weapon, same seed,
  recording damage and stance. This is the test bed for F2.
- **Done when:** `npm test` runs it in under 20 s and the baseline is committed.

### F1 · Contact sheet and silhouette check

**Status 2026-12-25: done, as [tools/contact-sheet.html](../tools/contact-sheet.html)** (serve the repository folder, then open the page). It shows every weapon, armor and enemy in guard, windup, contact and follow-through, with long thrusts at all three reach looks, a 2× size, any facing and a flat silhouette switch, and lists armor and enemy pairs whose standing outline overlaps above 0.92. Not built from the list below: hurt and dead clips, armor tiers ([081](../issues/081-armor-tier-looks.md) adds that row), a capture script and a failing silhouette test ([083](../issues/083-distinct-looks-for-the-shared-body-enemies.md) has the looks it would test).

- A page (extend `public/sprite-preview.html`) that shows, at arena scale: every weapon clip
  (idle, windup, thrust, slash, recover, hurt, dead) at 0.4, 0.7 and 1.0 of reach; every armor type
  and tier on shade, Varro and Cassian bodies; every enemy facing both ways.
- Add a Playwright capture (or the browser pane script) saving PNGs into `docs/captures/` so a
  reviewer can diff before and after.
- A cheap automatic check: render each enemy as a flat silhouette and fail if two enemies in the same
  zone have a pixel difference below a threshold. This enforces "recognizable by silhouette".
- **Done when:** one command makes the sheet, and F3–F5 can attach it to a commit.

### F2 · Stab model: longer, with a penalty up close

**Status 2026-12-03: shipped in a different shape.** Range bands now apply to every long weapon (rapier, spear, trident, glaive, greatsword, falx, the sword's Lunge: shaft 85% damage, tip 120%) and the reverse to short ones (gladius, sica, katar), with AI that gives ground or presses in; the rapier reaches 2.45. Numbers and tests: `tools/fight-lab.js`, `idle/tests/fight-lab.test.ts`, `docs/mechanics.md`. The forward lunge step shipped too (rapier, spear and trident .25, the sword's Lunge .3; tip reach 35–52% past the sword). The extension by distance shipped as three looks (render.js `thrustReach`, sprites.js `posture`): full in the tip zone, about half in the body zone, and in the shaft zone a choked spear or trident (the shaft slides back through the hands) or a short, angled rapier jab; the thrust streak stops at the target. Weapon art stays longer than its reach (the rapier's tip is 2.77 at rest against a 2.45 reach), so a full-reach stab ends out the target's back: kept on purpose as the arena's skewer look (decided 2026-12-03). Don't shorten weapon art or the guard to fix it.

Design (numbers to tune with F0):

- **Reach.** A thrust weapon reaches at least 30% further than the one-handed slash it competes
  with. Add `lunge` to thrust data: the fighter steps forward on release (rapier .45, sword Lunge .4,
  spear .25, trident .25, katar 0). Effective tip reach is `reach + lunge`; rapier goes from 2.2 to
  about 2.65 against the sword's 2.0, and the spear's lunge keeps it ahead of the glaive.
- **Zones** on a thrust, by distance `d` between bodies at the instant of release, with `r` the
  weapon's reach:

| Zone | Distance | Damage | Stance | Other |
| --- | --- | --- | --- | --- |
| Tip | `d ≥ 0.8r` | ×1.15 | ×1.1 | trident hinder and rapier "disengage" bonus apply |
| Body | `0.5r ≤ d < 0.8r` | ×1 | ×1 | as today |
| Shaft | `d < 0.5r` | ×0.65 | ×0.5 | no hinder; attacker recovery +0.12 s ("jammed"); attacker shows a short jab |

- **Short thrusters are exempt:** katar, gladius Low stab, hammer Spike, maul Haft jab get
  `short: true`. They are built for close work.
- **Applies to** rapier, spear, trident, the sword's Lunge and any later long thrust. Not to arcs.
- **AI.** Generalize the rapier's back-off: a long thruster aims to hold `d` in `0.6r–0.95r`,
  steps back (or disengages with a dash charge, now scarcer, see F3) when pressed under `0.5r`, and
  swaps to its backup (a sword or axe) when crowded and cornered. Fighters should not choose a long
  stab when the penalty zone would apply and a better move is free.
- **Visual.** Scale the clip's weapon extension to the real distance so the tip meets the target and
  does not pass through it; in the shaft zone play a short one-handed jab with the guard hand on the
  shaft. The impact flash sits at the tip. A hit in the tip zone gets a slightly larger spark and
  a small recoil; a shaft hit gets a dull thud and no blood on the weapon.
- **Tests:** (1) probe: damage at 0.4r < 0.7r < 1.0r by the table, stance likewise; (2) a thrust
  weapon's reach beats the matching slash by 30% or more; (3) short thrusters show no penalty;
  (4) AI keeps the long thruster's median fighting distance in the tip or body zone in 50 seeded
  bouts, and the share of shaft hits drops under 15%; (5) F0 harness: rapier, spear and trident
  win rates stay within 5 points of baseline against the sword, axe and mace, or the data changes
  are noted; (6) snapshot the contact sheet at three distances.
- **Refine:** replay a rapier-versus-hammer bout and a spear mirror at Fight Sim, look for jittery
  step-backs, then retune the zone edges.
- **Doc/UI:** mechanics.md, Encyclopedia weapon notes, and a line in the combat log for a shaft hit
  ("crowded").

### F3 · Dashes earned

**Status 2026-12-03: shipped, replacing the level-and-quest table below.** Everyone has 1 charge; 20 points in Ranged earn a second and 20 in Magic a third, so only a build that spends points outside Strength gets more (derived from stats, no save change). Enemies: shooters and casters 2 from level 30. The table below is the superseded proposal.

Today everyone starts with 2 charges. Proposal: **1 charge by default for everyone**; the second
and third are earned, and the third is only for rangers and mages.

| Style (move) | Start | 2nd charge | 3rd charge | Recharge |
| --- | --- | --- | --- | --- |
| Melee (dash, 3.3, strikes on arrival) | 1 | Quest *The Second Step*, needs CL 30 | none | 4.5 s |
| Ranged (roll, 3.4) | 1 | Quest *Light Feet*, needs CL 20 | Quest *Ghost on the Sand*, needs CL 60 | 5.0 s |
| Magic (blink, 4.2) | 1 | Quest *A Thinner Veil*, needs CL 25 and Magic 25 | Quest *Between Breaths*, needs CL 60 and Magic 60 | 6.0 s |

Why these choices:

- A melee dash is also a gap closer and a Dash-strike, so it is the strongest per charge, and a
  third would erase the spacing game. Two is the ceiling.
- Rangers and mages live on spacing, and the engine's kiting AI already depends on charges
  (`sim.js` lines 315, 881, 986). They get the longer ladder, which is what you described, and it
  makes the ladder a reason to quest.
- "Energy" fits as a gate on mages: Blink's second and third charges need Magic rank, because Magic
  already drives mana and is the stat mages train. The melee and ranged gates use level and a
  quest, since neither has an equivalent stat.
- Recharge lengthens because one charge replaces two; the average dashes a bout should stay close to
  today's, which F0 measures (target: dashes per fighter per 60 s within 20% of baseline for
  charge-2 builds, and well under baseline for a fresh shade).

Implementation notes:

- Derive the count from completed quests and level in a new `dashCharges(save)` rule. No new save
  field, so no migration, and old saves earn their charges from quests they have already done.
- `fighterFrom` passes `charges` into the sim entry; `makeFighter` in `sim.js` uses it instead of
  `moves[kit.move].charges`. Enemies get the same ladder by enemy level (so a level 30 enemy that
  rolls has 2), and Pit Champions keep the champion kit (Varro 2 on his dash; Cassian 3 on his
  roll, since he is a boss).
- Quests: three new entries in `quests.ts`, each a short watched duel or a hunt count that fits the
  premise ("a half-remembered step from the living world"). Pair each with an Encyclopedia page
  and a tutorial line.
- Fight Sim loadout row gets a charge selector so the sim stays testable.
- HUD: charge pips already render (`main.js` line 209); make the empty pip for an unearned charge
  visibly locked.
- **Tests:** charges by style, level and quest state (table-driven); a fresh shade has 1; old saves
  with finished quests keep what they earn; enemies by level; an unearned charge never appears in
  the sim; F0 balance tolerance on a seeded sample of 1-charge bouts; saves round-trip the export code.
- **Refine:** after F0, check the champion matchup and the Pit (the champions beat generic shooters
  and mages 95–100% already, per `ideas.md`; fewer charges on the generic side makes that worse, so
  retune before shipping) and the bow mirror's 100 s bouts, which fewer jukes should shorten.
- **Open questions for you:** is 1 charge for melee at level 1 too weak against the first enemies?
  Should a quest or a level alone be enough? Would you rather the third charge be a rare drop than a quest?

### F4 · Armor coverage

1. **Audit** with the contact sheet (F1): list which armors have distinct torso, shoulder, hip and
   head treatment on shade, Varro and Cassian bodies, whether helmets render at all, and which of
   the eight types read as the same silhouette at arena size.
2. **Leather and "no armor"** have separate looks. Done.
3. **Tier looks:** rivets, trim and tint from the metal (iron, grave-steel, obsidian…), driven by
   the item's tier. This is the same tier already passed to weapons as `weaponTier`.
4. **New armor types** (each needs `gear.ts` stats and resistance triangle numbers, a look in
   `armorLooks`, item art in the Pack, and a drop or vendor source): padded gambeson (light melee),
   brigandine (mid melee/ranged), chain hauberk (anti-slash, weak to magic), bone harness (Slayer
   reward), ember plate (forge) and frost mail (garden). Target 12 types so every class has two or
   three real options per tier.
5. **Motion:** heavy armor reads heavier: slower windup lean and a shorter stride on plate, a
   lighter bounce on pelt. A small `weight` value per armor, driven by `mobility`, scales the existing
   posture sway; no new animation clips.
- **Tests:** every armor type has a look (a test fails when `gear.ts` adds an armor with none);
  silhouette check; item art present for every type; the resistance triangle stays internally
  consistent (the sum of taken multipliers in range); balance tolerance via F0.
- **Refine:** compare each new armor with an existing one at 375 px; trim detail that disappears
  at arena scale.

### F5 · Enemy coverage

Replace the shared bodies in three batches, one zone at a time, each with a look, a silhouette that
reads at arena size, and one signature move.

| Batch | Enemies | Look direction | Signature move |
| --- | --- | --- | --- |
| Drowned Temple | Restless Shade, Shade Reaver, Bone Archer, Drowned Legionary, Drowned Centurion | pale drowned shades: dripping rags, barnacled armor, bone bow | Legionary shield wall: holds a block stance and bashes when crowded |
| Molten Forge | Ember Cultist, Forge Thrall, Hollow Duelist, Slag Marksman | slag-smeared, cracked glowing seams, soot hoods | Cultist ember burst on a shaft-zone attacker; Thrall maul chain |
| Elysian Garden | Frost Revenant, Grave Warden, Storm Wraith, Garden Reaper | frost-rimed, marble-pale, wind-torn | Revenant ice shell; Wraith blink-strike |

- Follow the `enemyLook` pattern (`quarryLooks` in `build.ts`, `quarryPalettes` and `quarryHead` in
  `sprites.js`). Keep the art direction: gory at the point of impact, brief, no close-ups.
- Beasts (hounds, wraiths, a three-headed gate dog) were built as the Catacombs creatures;
  they need nothing from this plan.
- Each look needs its Hunt portrait, Encyclopedia entry and the Slayer/quest cards that mention it.
- **Tests:** every enemy in `enemies.ts` has either an own look or a documented reason to share
  (test fails on a new enemy with neither); silhouette check by zone; sim identity unchanged
  unless the signature move changes it; each signature move has a trigger test and an F0 tolerance.
- **Refine:** play each zone's fights at phone and desktop sizes, check the portrait against the
  arena sprite, and verify the signature move reads in the combat log.

### F6 · Other fight polish gaps

Taken from [../fighting-ideas.md](../fighting-ideas.md) after F2–F3 settle, best score first:

1. Telegraph colors and dash visuals (cheap, make F2 and F3 readable).
2. Hit reactions by weapon, so a stab reads differently from a smash.
3. ~~Corner behavior for kiters~~ (done: wall slide, Wall shot, Shove).
4. ~~Parry and block feedback~~ (done: weapon parry, Riposte, shield flash and braced pose).
5. Footwork, trails by metal, then enemy-specific moves from F5.

Each follows the same loop: probe or contact sheet, implement, tests, refine pass, doc update.

## Risks and watch items

- **Fewer charges worsen the existing champion imbalance.** The champions' special close-in dash
  logic (`sim.js` line 898) keeps working only with a charge. Tune enemy ladders after F0.
- **Stab penalty versus rapier identity.** The rapier is the fast duelist's weapon; after F2 its
  clips and its AI (the `disengage` alternation) must still feel fast. Keep its tip zone generous.
- **Visual cost.** Armor tiers and enemy looks multiply sprite cache entries; check the phone
  profiling idea in `ideas.md` before the third enemy batch.
- **Pacing.** Fewer dashes and a stab penalty both lengthen bouts. The draw rate at 150 s is the
  number to watch.

## Not in this plan

Fights stay idle, with no input. No new currency or save fields are planned: dash charges are
derived. The server, Gloam and economy are untouched.
