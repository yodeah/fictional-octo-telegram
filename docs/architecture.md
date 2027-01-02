# Architecture

How Ash & Obol fits together, and the rules that are easy to break without noticing. Written
2026-11-29 against `c7afcdd`. The code wins over this file; fix it when they disagree.
`docs/mechanics.md` lists the game's mechanics and numbers.

Follow the [architecture and testing guidelines](architecture-guidelines.md) for new changes.
The [incremental rewrite plan](architecture-plan.md#incremental-rewrite) gives the order of work
and ownership. This page describes the running game.

`docs/idle-rpg-plan.md` is the original design, not a description of the build. It still lists
things that don't exist (accounts, the Ledger market, the Pale Coliseum, the Java backend) and old
numbers (HP is now `150 + 3 × level`).

## Shape

Everything runs in the browser. There is no server. Paths are under `idle/`.

`npm run architecture` parses the imports and re-exports under `src/`. The build and
pre-commit hook reject runtime cycles, forbidden imports and access to private feature files.
The [dependency rules](architecture-guidelines.md#automated-boundaries) list the allowed edges.
The trade rank formulas live in `rules/skillRanks.ts`. Errands and trades both import them,
so trades can use errand unlocks without a circular dependency.

```
index.html → src/main.tsx → ui/App.tsx          hash routes: menu, #grind[/tab], item details, #encyclopedia, #catacombs
                              │
                 ui/*  ─execute()▶  state/store.ts ──▶ localStorage (one save and its backup)
                   │                    │
                   │                    ▼
                   │               rules/*          pure TypeScript, no DOM, no React
                   │                    │ fighter lineups, and `sim` passed in
                   ▼                    ▼
            adapters/arena.ts ────loadHades()──▶ public/engine/  data → sim-* → sim → sprites-* → sprites → monsters → render-* → render
                                                      ▲
public/fight.html ── <script> tags ───────────────────┘ + main.js (Fight Sim page only)
```

- **`public/engine/`** is plain script, copied as is by Vite. Each file sets a global
  (`HadesData`, `HadesSim`, `HadesSprites`, `HadesRender`), except `monsters.js`, which adds to `HadesSprites.monsters`; `data.js` and the sim files also export for
  Node, which is how tests and `tools/` run bouts. It has its own `package.json` marking it CommonJS.
- **The sim is several plain scripts.** Each sets its own `HadesSim…` global and takes the earlier ones as it
  loads, so a page lists them in this order, before `sim.js`: `sim-core.js` (seeded numbers, events, sides,
  derived stats and floor geometry), `sim-fighter.js` (`createFighter`), `sim-damage.js` (blows, signatures,
  boons, wounds and death), `sim-hazards.js` (floor warnings, boss spells, phases, waves and traps),
  `sim-actions.js` (dashes, attacks and shots) and `sim-decisions.js` (what a fighter chooses). `sim.js` keeps
  `createBattle()`, the one step coordinator and `HadesSim`; in Node, `require` of it loads the rest. All
  state that changes during a bout is on the duel, and the floor is read from `duel.arena`.
- **The sprite painter is several plain scripts.** Each `sprites-…` script adds to `HadesPaint` and takes what
  earlier ones put there as it loads; what changes while a frame is painted (the context, resolution, origin,
  ink widths, glows and the fallen and resting flags) is in `HadesPaint.state`. In load order: `sprites-kit.js`
  (state, colors, vector helpers, projection and brushes, the bow's frame), `sprites-effects.js` (glows, rim
  crescents, the kept silhouette), `sprites-shots.js`, `sprites-poses.js`, `sprites-limbs.js`, `sprites-gear.js`
  (champions' weapons), `sprites-weapons.js`, `sprites-rig.js`, `sprites-shields.js`, `sprites-heads.js`,
  `sprites-hats.js`, `sprites-armor.js` and `sprites-body.js`. `sprites.js` comes last and keeps baking, the
  cache and `HadesSprites`. `tests/sprite-traces.test.ts` pins every canvas call of its posed sheets.
- **The renderer is several plain scripts too.** Each `render-…` script adds to `HadesDraw` and takes what
  earlier ones put there as it loads; what more than one of them changes (the canvas, the painted layers and
  what a bout leaves on screen) is in `HadesDraw.state`. In load order: `render-kit.js` (state, projection,
  primitives), `render-blows.js` (what kind of blow a hit was and how hard it throws a body; pure, also loads in Node), `render-floor.js`,
  `render-scenery.js`, `render-stands.js`, `render-ambient.js`, `render-themes.js`, `render-obstacles.js`,
  `render-fighters.js`, `render-ground.js` (wind-ups, traps, spells), `render-effects.js` (impacts),
  `render-trails.js`, `render-hud.js`, `render-doors.js` and `render-camera.js`. `render.js` comes last and keeps
  resize, reset, the draw order and `HadesRender`. `tests/render-traces.test.ts` pins every canvas call of
  seeded scenes, so a structural change can be checked against them. Whatever belongs to a fighter's body (its
  picture, the smear of its blade, the outline over a creature) is drawn through `leaning` in `render-fighters.js`,
  which throws it over the feet for a moment after a hit (`recoil`); its shadow takes the same lean in `castShadow`.
  A `death` in the same instant as a `hit` marks the fall with that blow's force: the `dead` pose then has the shape
  `felled` (`posture` in `sprites-poses.js`, 16 pictures for the slow motion). Without a blow the shape is null.
  `animation` in `render-fighters.js` shows the end of a melee windup as `release`, the way down from the raised weapon to
  contact; `releaseTime` in `sprites-poses.js` says how long that takes, by weapon. A fighter's windup ends fully raised.
  `laySweeps` in `render-trails.js` puts the smear of a cut or whirlwind among the depth-sorted bodies, just behind the
  farthest one in reach; `drawTrails` paints what goes over them.
  `drawParticles` and `drawRings` in `render-effects.js` run twice a frame: before the bodies for what lies on the floor (a ring
  with `z` up to .6, a particle `spray` marked `low`), after them for the rest.
- **Scenery is painted once** by `resize()` in `render.js`: the `floor` and blood (`decals`) layers
  cover 30 × 20 arena units at 1.25× screen resolution. A portrait canvas (the camera zooms to
  2.85×) paints them at 2.5×, capped at `MAX_SCENERY` pixels each (about 17 MB), and adds a coarse
  `apron` of sky and water behind them, since its camera can pull back past the floor layer. In an arena the
  stone tiers behind the ring are part of the floor layer (`paintStands`), and their crowd is four more
  images, two calm and two cheering (`paintShades`), of which `drawCrowd` draws two a frame. A dressed
  catacomb room has neither. The light is painted into the same layer: `stageLight` brightens the middle of the
  floor, and `atmosphere` lays haze and dark over everything outside it (`paintShades` puts the same `hazeFill`
  on the crowd). Each map in `themes` sets those colors and `dusk`, the ink all scenery is outlined in, finer
  than a fighter's.
- **Blood is paint:** stains go onto `decals` once and can't be moved. The canvas is never read back
  (`getImageData` stalls phones); `spilled`, a set of half-unit floor cells filled as blood is drawn, tells
  rolls, dashes and wall slams when to smear. Every 6 s of bout time the layer takes a thin dark coat.
  `reset()` clears all of it.
- **`src/rules/`** never imports the engine. Code that needs a bout takes a `SimApi` argument.
- `rules/arena/index.ts` is the public arena module: the seeded bout request for raids and rooms, the sim
  contracts (`SimApi` for headless bouts, `ArenaSim` for rooms, demos and the loaded engine) and the headless
  operations. A seat (`BoutSlot`) holds a shade's entry or a catacomb creature's. `runToEnd` steps at 1/60 s to the
  first terminal step or a time limit, for Pit, Gloam, raid, room and hunt-picture bouts and for Skip in a watched
  bout; `runBout` and `boutResult` report the winner and margin. The Pit treats a timeout as a draw and a room
  treats it as a fall. A watched bout takes its result from `terminalOutcome` at that same step, then plays on for
  the picture. Demo searches step on their own.
  `tests/arena-contract.test.ts` checks the plain engine and a substitute against both policies, and
  `tests/arena-playback.test.ts` compares headless, watched, skipped and resumed results.
- **`adapters/arena.ts`** is the only way the app loads the engine. `loadHades()` injects the
  scripts once and in order, checks the functions the app calls on their globals, and forgets a failed
  load so the next call starts again. Screens import it through `fight/arena.ts`, without React. One arena
  canvas is shared; the view mounted last has it, except the live hunt, which stays below a watched bout
  (`claimArena` in `fight/FightView.tsx`).
- **Live hunts are in 3D** where both have a figure. `huntFigures` in `rules/figures.ts` says who stands for whom, or null. `fight/HuntFight3D.tsx` shows it and draws the 2D `HuntFight`
  until the 3D one is ready and whenever it fails: no WebGL 2, a failed download, an error, or under 24 pictures a second for 12 seconds.
  - It runs in a frame, `public/hunt-3d.html` with `engine/hunt-3d.js`, reached through `adapters/huntStage.ts`. That is on purpose: `showcase-attacks.js` rewrites the table of weapons
    as it loads, and the Pit's bouts and odds must never see that. So never load a showcase script into the game's own page.
  - **Where:** `arenas` in `rules/figures.ts` names each zone's arena, and `open(figures, arena)` passes it on. `take` in `hunt-3d.js` fetches it once, on a canvas of its own, as two would paint over each other while one loads. It keeps
    the last one and gives it back (`leave`) when somebody hunts elsewhere. `ARENAS` in `showcase-arena.js` has the files and the camera of each, and under `hunt` what is different from close by.
  - **Clothes:** `live-garment.js` fits a garment (`models/garment-NAME-BODY`, baked by `tools/gladiator/garment.py` on the swordsman's rig) to any rig by the names of its bones, in place of the pieces it `takes`. `huntFigures` names it
    in `hero.garments`, with the color of its metal. Without the file he keeps the leather.
  - The game owns the clock. `planSolid` in `rules/huntBout.ts` plays a trial bout with endless life, a little in each picture while the shade rests, and gives the enemy just the life that ends
    with the blow nearest the kill. So the blows run at .9 to 1.15 of their own speed; a kill too quick for that begins in the middle of the fight.
  - `ui/HuntScene.tsx` keeps the fight in one dialog for the card and the full screen. A frame that is moved in the page loads anew.
  - If the hunt page or its assets fail to load, the open hunt retries on the browser’s next `online` event. The fallback owns the shared canvas until the first 3D bout is ready. The 3D frame checks for a watched bout above it without claiming that canvas.
  - The files are not in the app's install. The service worker keeps what this page asks for in `ash-3d`, a cache that outlives the versions of the game.
- **The Gloam's practice bouts** run in `public/engine/odds-worker.js`, a classic worker that loads the sim scripts
  alone (`SIM_SCRIPTS` in `adapters/arena.ts`) and fights one bout per message. `adapters/trials.ts` owns the one
  worker. If it can't start or fails, the page fights the rest itself, yielding between bouts. The seeds and
  lineups come from `rules/odds.ts` either way.
- **`public/sprite-preview.html`** uses the same engine scripts to inspect champion poses over
  the Drowned Temple at phone size. It sets a pose for the renderer without stepping combat.
- **Paintings** in `src/ui/art/chronicle`, `crossing`, `guide` and `stages` are loaded as WebP. Each has a JPEG
  original beside it that the build leaves out; `tests/art.test.ts` keeps the two sets equal.
- **Back button:** each screen is its own history entry (`selectTab` in `ui/Grind.tsx`). Anything that opens on
  top of a screen calls `useBackCloses` (`ui/useBackCloses.ts`), which holds one extra entry with the same address
  while it is open, so Back closes it first. A new overlay should use the hook.
- **Moments** (level banner, rare-find card): the session queues them from every catch-up, and from an action that
  raises the level. `ui/Moments.tsx` holds them back while something matching its `BLOCKERS` selector is in the
  page, so a new overlay should be a `<dialog>` or carry the `modal` class.
- **Workshop** lives at `#grind/workshop[/station]`. The older `#grind/hearth` route opens Fishing.
  Pack, Sutler and Workshop stations share the item view. The optional `/item/<key>` suffix keeps a
  preview within the station, so players return to the same recipe or catch list.
  Its Encyclopedia articles are in `ui/workshop/guide.ts` and its rules in `ui/workshop/*.css`.
  `ui/style.css` only imports: `styles/` holds the shared rules, and the import order is the cascade, so
  Workshop files sit between the shared ones. The Cinder Pit works the same way: its article is in
  `ui/pit/guide.ts` and its rules in `ui/pit/*.css`. The boon article and the watch dialog's boon line
  serve the Gloam too, so they stay shared.
- **Techniques** lives at `#grind/shade/techniques[/branch]`. The Shade sheet links to each stat branch,
  and the page reads trained ranks and offhand gear. It derives unlocks from the current save. Opening a
  technique plays `ui/TechniqueDemo.tsx`: `rules/techniqueDemo.ts` stages a sample shade with just that
  technique against an enemy, finds the first seed where its sim event fires, and the clip loops around
  that moment on the shared arena canvas. It is for show and never touches the save.

## Sprite and arena art workflow

1. From `idle/`, run `npm run build && npm run preview`. Open
   [Sprite Preview](http://localhost:8164/sprite-preview.html). On desktop the page is capped at
   390 CSS pixels, matching the width used for portrait review. The canvas uses the live arena
   projection and sprite scale with a fixed camera. To review everything at once, serve the repository
   folder (`python3 -m http.server`) and open `tools/contact-sheet.html`: every weapon, armor and enemy
   in guard, windup, contact and follow-through, at phone arena size or 2×, as painted or as flat
   silhouettes, with the armor and enemy pairs whose standing outlines nearly coincide listed on top.
   It reads weapons, armor and creatures from the engine, and enemies from `tools/contact-sheet-data.js`.
2. Pick a facing and switch through Idle, Windup, Contact and Recovery. Original Varro is on the left and
   Blender Varro on the right by default. Use **Right side** to compare with New Varro instead.
   Both sides use the same team palette, facing, floor and arena scale. Blender Varro supports
   gladius and scutum; spear and greatsword switch the right side to New Varro. Check the
   gladius, spear and greatsword. At game size, check the silhouette, weapon tip and grip,
   and whether the shield reads in front and rear
   views. The greatsword should use both hands with the shield put away. The matched 390 px
   captures cover [gladius](captures/varro/gladius-390.png), [spear](captures/varro/spear-390.png)
   and [greatsword](captures/varro/greatsword-390.png). The Blender pilot's
   [four three-quarter poses](captures/varro/blender-390.png) use the same preview.
   From the repository root, rebake the transparent PNGs and their ground anchors with

   ```bash
   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/bake-varro.py
   ```

   The Blender source stays in `tools/`. The manifest in `idle/public/sprites/blender-varro/`
   records the image and pixel anchor for each facing and pose. The 384 px renders use 64 pixels
   per arena unit, keeping the same ground origin and on-screen scale. Sprite Preview loads those frames
   for its four facing options and passes them to the renderer's pose-only path. The same bake
   includes eight facings and two running poses for the
   [Blender Varro duel](http://localhost:8164/fight.html?preset=varro-blender&seed=7).
   That preset runs the standard murmillo mirror bout. Blender Varro uses the red team and
   baked frames while holding gladius and scutum, with procedural sprites for unsupported
   gear and falls.
   **Sculpted Varro** is a later Blender experiment, kept apart from the game: nothing links to it, and
   [arena-look-plan.md](arena-look-plan.md) says what the user decided about it. Open
   [Varro comparison](http://localhost:8164/varro-compare.html) to see it beside Original Varro or
   either November bake, in the same moves off the same rig, or fighting. `tools/gladiator/` holds the source:
   `poses.cjs` reads every pose out of the game's `rig()`; `sdf.py` is the sculpting kernel (smooth
   signed-distance shapes meshed with surface nets); `body.py` lays muscles over the joints again for
   each pose; `armor.py` grows armor and cloth from that body's surface; `gear.py` models the helmet, tower
   shield and gladius once; `studio.py` has the cel material and arena camera; `finish.py` adds the ink and
   the rim. Rebake from the repository root (about 15 minutes on an M1) with

   ```bash
   python3 tools/gladiator/bake.py
   ```

   It writes one sheet and one index per facing to `idle/public/sprites/sculpted-varro/` at 100 pixels per
   arena unit, the most the painted sprites use: 16 facings with the shield, 8 without. Indexes list each
   clip's frames as `[x, y, width, height, foot x, foot y]`. `sculpted-frames.js` loads them and hands
   the renderer a picture through `fighterSprite`. The set covers gladius and scutum in the red
   team's colors only. `tools/gladiator/closeup.py` renders the large picture under the stage.

   **The new blows** are the next step of that experiment and are not in the game either. Open
   [Blow comparison](http://localhost:8164/blow-compare.html) to see a slash, a shield slam and a war maul
   with today's animation and with a new one, in turn, on a real hit. `tools/gladiator/blows.cjs` animates them
   by hand: every channel (hips, ribs, hand, blade, shield, each foot) has its own keys in seconds, so the body
   leads and the weapon drags, and two-bone limbs keep their length. `weights.cjs` then loads the pose with what
   he carries. Every weapon, the shield and each worn piece has a mass: the hips shift to keep the whole of it
   over his feet, heaving it presses his knees down, footfalls jar him, and worn pieces give on their straps.
   The same masses decide what a hit does. The weight behind the blow times its speed, over everything the
   victim weighs, gives how far he is thrown, how long he reels, whether he leaves the sand and how long the hit
   hangs. The bake writes those numbers to the manifest beside each picture's time, and `sculpted-frames.js`
   plays the pictures with `blow(facing, name, seconds)`. The game's rules do not use any of this: they push
   every light weapon's victim the same and every heavy one's the same (`strike` in `sim-damage.js`), and
   land hits closer than these lunges reach, about 1.2 units apart instead of 2.3 to 2.95.

   [Two against two](http://localhost:8164/team-fight.html) puts them in a real bout, a gladius and a maul on
   each side, and switches between new and today at any moment. `moves.cjs` adds what a bout needs besides:
   running under each load, a stab, and today's own poses for dodging, reeling, kicking and falling. The sim is
   the game's; the page itself draws a man back in his windup when he stands too close for his lunge, adds the
   throw and the stagger of a new blow, and keeps shields whole, since there are no pictures without one. The
   sheets are red; `sculpted-frames.js` dyes the cloth blue for the other side, and loads them smaller on phones.

   The fighter there is a man made with MPFB, the MakeHuman add-on, instead of the sculpted muscles.
   `human.py` takes his mesh and bone weights out of it into `human.npz` (MPFB is only needed for that), and
   `person.py` bends him into a pose and measures him, so the same armor grows on him. Rebake with

   ```bash
   python3 tools/gladiator/bake.py --who human --blows --facings 0 2 4 6 8 10 12 14 --gears scutum --output idle/public/sprites/weighty-varro
   python3 tools/gladiator/bake.py --who human --moves --facings 0 2 4 6 8 10 12 14 --gears scutum --output idle/public/sprites/weighty-moves
   ```

   **The showcase** ([showcase.html](http://localhost:8164/showcase.html)) is the page to send to someone who has never
   seen the game: they drag the sculpted fighters into two teams of one to four, as uneven as they like, and watch them fight, bout after bout, with none of
   the game's painted fighters. Nothing in the game links to it. `?bout=flail-crossbow` skips the choice, `?bout=sword-axe,flail,hammer` is one against three: one to four a
   side, nobody twice in a team, out of `skeleton`, `goblin`, `lesser`, `crossbow`, `flail`, `hammer`, `sword`, `axe`, `blades`, `knight`, `wizard` and `demon`. Three scripts of its own run on the unchanged engine:

   - `showcase-cast.js` downloads the packs of the fighters shown (the 60% ones on phones and wherever the screen could
     not show more). A pack holds each pose compressed by itself, and a pose is unpacked only when it, or the clip it is
     in, is about to be shown: whole sheets meant hundreds of pictures cut a second, which phones could not do. The
     longest unused are closed beyond a budget of pixels. A pose is one object for as long as it is unpacked: the
     renderer keeps its shadow by it. The number beside the frame rate is the work of one frame in milliseconds.
   - `showcase-moves.js` picks clip, moment and side for each fighter through the renderer's `fighterSprite`. It carries
     a blow the last bit to the man it hits, in step with the hips' own travel, so nobody slides back before a lunge.
     Being hit, reeling, dodging, bracing, kicking and falling have clips here, chosen by what struck him.
   - `showcase-attacks.js` has every fighter's list of attacks: the distance each is drawn for, damage, what it does to the victim, when it is liked and what it
     follows. When the sim starts an attack, `wits` puts one of the list in its place, with dice of its own, never the same three times in a row, and only
     attacks whose pictures are there. The clip sets windup and end (`contact`, `seconds`), `again` a second hit. **On this page only** it also changes how far
     the weapons reach (`arm`).
   - `showcase-picker.js` (and `.css`) is the choice of teams, laid over the page: `teams` knows who stands where, `picker` drags, taps and shows them. A team grows by its free place, a small plus beside
     whoever is in it, up to `MOST` (`showcase-lineup.js`): dropped there, or anywhere else in the team's box, a fighter joins; tapped, the plus takes whoever is tapped next. Chosen teams
     fight again and again; "Surprise 1 v 3" takes a new line-up each time, with as many a side as stand in the picker. While it is open, or others arm, the bout stands still (`frame` in `showcase.js`). Its
     pictures, `sprites/showcase/faces.webp`, are cut from the packs by `tools/gladiator/faces.py`: run it again after a bake. Who has no packs is sculpted for it there.
     The picker orders fighters by equal-health duels and maps their names to the sheet's original columns.
     The three warriors have their own portraits in `sprites/showcase/FIGHTER.webp`, drawn from each live model with red above blue.
   - **Create fighter** opens `showcase-creator.js` from the picker. It keeps one named fighter in `ash.showcase.creator.v1` in local storage.
     The saved name, weapon set, four clothing switches, skin, hair and color live apart from the game save. A draft can be turned, reset, tested and cancelled.
     `shield` is optional in v1 too: `varro`, `astrid` or `drusus` from `shields` in `showcase-lineup.js`, whatever the weapon. `shieldFor` gives the weapon's own one for a missing or
     unknown name and none for a weapon that takes both hands. Three things stay apart: whose shield it is, its rules (`scutum` or `round`) and the bone it hangs on.
     The three appearance fields are optional in v1. Older or unfamiliar choices fall back to Bronze, bald and Brown. A helmet covers the hair while retaining the style and color.
     The empty-handed figure can be saved and dressed. Equipping one of the six original sets makes the card available to either team.
     `lineOf` takes the saved look for an explicit `custom` slot. Its `fighter` and `weapon` come from the weapon's original, so attacks, wards and
     health use that profile, and its `shield` from the shield he holds (`armed`). The page snapshots the look at team selection, keeps the bout in 3D and leaves the surprise roster alone.
   - `showcase-lineup.js` says who there is (`men`, with one health for teams, `hp`, and one for a duel, `alone`), reads `?bout=` and gives every bout the next pairing. `sprites/showcase/cast.json` lists the fighters that
     are baked, with their colors: add a new one there. The next bout's packs load while this one fights. `modelled` names those who were never baked and exist
     as 3D models only (the skeleton, goblin, lesser demon, Corvin, Isidor, Azramel): whoever chooses one switches the page to 3D, and by themselves they come only while it is in 3D.
     Whoever has `against` instead of `hp` is made to be outnumbered: it is his health against one, two, three or four, and drawn by lot he comes only alone against more, in every such bout.
   - A bout starts with everybody's `stand` pack, small on every screen: they walk in and circle, and `wits.armed` allows no attack until `struck` and `blows` are
     there. Then come `more`, the large pictures man by man where the screen shows them, and the next line-up.
   - `showcase-admin.html` is the lab, linked from the showcase (team picker and the row under the fight) but not from the game: it changes nothing for anyone else. `showcase-tune.js` lists every number that may be changed (health, walk and attack speed, and each blow's
     damage, stance and spell numbers, plus individual attributes), keeps changes in `sessionStorage` and, on the showcase, puts them into `men` and `lists` before `showcase-bout.js` arms the weapons. Attack speed is a faster clock for that man's blows
     (`hasten`, around `Sim.step`). `showcase-admin.js` is the page: the live model drawn by `live-paint.js`, and the boxes. Its scripts keep the order of `showcase.html`.
   - `showcase-attributes.js` owns the ten neutral-at-50 attributes per profile. In a fully 3D bout, `showcase-bout.js` copies
     them onto each fighter, derives health, pace, stamina, recovery and tactical weights, and supplies the optional `duel.adjustHit`
     hook used by `sim-damage.js` before damage and stance resolution. The optional stamina and recovery values in `sim.js` fall back
     to the original values in all other bouts. The hook rolls the glance itself and returns it as `glance`, which `strike` takes over as it does its own roll
     in a rated bout (both fighters with `stats`), so a bout must use one or the other. `weigh` in `showcase-bout.js` takes the reel, the fall and the ice out of a glance. No RPG save or gear table changes; a custom fighter inherits the chosen weapon set.
   - `showcase-feet.js` draws ring, life and name at each man's feet; the overhead bars are off (`lifeBars: false` in `Render.draw`).
   - `showcase-bout.js` has the rules of a bout here, shared by the page and `node tools/showcase-balance.ts` (in `idle/`), which plays many bouts and
     prints wins, attacks used and repeats, how far apart they stand while neither strikes, how many blows begin where the other could not begin one, and what becomes of the blows aimed at each. **Nobody dashes here**: all start and stay at 0 charges, so whoever is attacked blocks, ducks, parries or walks.
     The game's own fights keep their dashes. `1v1` as its first word plays duels, `1v3` one against three.
   - `showcase-shield.js` knows shields: when one is ready, how far each reaches and stands out (measured on the models, `boards`), where a blade meets it (`touch`)
     and what the weights on either side do (`weigh`, with the kilograms of `tools/gladiator/weights.cjs`). `boardOf` gives the face of the shield a model really holds. The lists of attacks say
     `with: 'scutum'` or `'round'` for what a blow was made with: `armed` and `impactOf` put the weight of the shield in hand in its place.
   - `showcase-ward.js` is fighting without a shield, a line of numbers per fighter in `men` (`knight`, `wizard`, `demon`, and `gladius` for the moments his shield is away): whether he is free to turn a blow off with his blade, by chance or too late (`fence`),
     where the two weapons touch on the strong half of his (`touch`), and what that does to both (`weigh`). His weapon is the page's own `longsword`, so that the game's 8% parry for a `greatsword` never comes on top.
   - `showcase-steps.js` is his feet, again a line per fighter in `men`. `band` is the distance he keeps from a man whose weapon is shorter: just beyond where the other can begin a blow, if he can still begin one there himself. `hold` keeps both
     there, until the other has waited long enough and comes through (`comes`). `feet().dodge` lets him step back or aside, and `carrier` moves whoever plays a clip that goes somewhere (`travel` in `FIGHTER.json`, from `travels` in `knight-moves.cjs`).
     In the list of attacks `needs: 'open'` keeps `answer` for the moment after a ward or a step (`open` in `showcase-attacks.js`), and `gives` a cut on the way back for when there is sand behind him.

   - `showcase-spells.js` is what only the wizard can do. `spells().step` lets him vanish when somebody crowds him or strikes at him, and puts him down on free sand (`refuge`), again a line of
     numbers in `men`. The bout emits `blink`. `kindle` starts fire at the lantern and ice and Soul Siphon at his palm.
     `weigh` in `showcase-bout.js` calls `drain` on a siphon hit. The `heal` event identifies the victim for the light returning to the caster.
     Sunburst uses `around` and `spreads` for the wave. `showcase.js` passes the ordinary bolts to the renderer while `showcase-magic.js` tracks the paths of magic shots for the sparks layer.
     A hit with `freezes` locks a man in ice (`freeze`: the game's `frozenUntil`, and `stunnedUntil` with it, so that he counts as helpless everywhere); `picture` in `showcase-moves.js` holds his pose, ice counts as an
     opening for a critical blow (`showcase-openings.js`), and the next hit breaks it (`shatter`). A spell with `casts` is long: `may` allows it only while nobody is within `CALM`, or whoever is stands in ice, any hit
     breaks it off (`hold`, event `broken`), and the storm at its end does not fly but strikes its man through `strike` directly (`fall`, event `bolt`), so there is nothing to dodge or block.
   - `showcase-demon.js` is what only the demon lord can do, once more a line of numbers in `men`. `powers().step` lets him fall apart into bats (event `bats`: he is nowhere while they fly, and comes down on free sand or beside somebody who
     shoots), throw himself back with his wings (`wingbeat`, carried by the clip's `travel`), throw fire, and go out of sight (`veil`). Out of sight he walks round behind somebody (`stalk`) and strikes `ambush` there; `blind` and `look` see to it
     that nobody goes for him meanwhile. The blows he begins by himself are `only` in the list of attacks and reach it through `wish`. A blow with `around` goes out on every side and hits each man when it gets to him (`spreads`).
     `firm` is when nothing staggers him: for some seconds after he was, and while fire gathers in his wings, which a kick still stops. His hide takes less from shots (`HIDE`), and from fire and lightning less still (`fireproof`).
     His fencing is meant to look superior: his line in `showcase-ward.js` lets him turn off shields and shoulders too (`bars`), from any side and just after a hit (`calm`), give up a blow of his own for it (`yields`), and fling
     whoever struck (`flings`). `swat` cuts bolts and fire out of the air (event `parry` with `shot`), and `answer` follows a ward with a thrust or a sweep. Kicks, hooks, chains and the storm are what gets through.
     `seen` on a fighter, 0 to 1, is how much of him is drawn (`live-cast.js`). `showcase-bats.js` draws bats, smoke and the ring, called by `showcase-magic.js`.
     `showcase-magic.js` draws all of it, as part of the sparks; the renderer asks a stage's `sparks.ice` for the block, so that it stands in its place among the fighters.
     Three spells reach everybody, each a blow with `around` that he begins when `reason` finds one: `rime` locks all near him in ice but the man he has chosen (`aside`: nobody runs to break it, showcase-openings.js), `gather` slides
     those farther off up to him, and `pillars` lets fire come up at marks under their feet, which stop following them shortly before (event `erupt`). What each needs besides its ring is in `works`.
     While a beat of his wings carries him back he is `aloft`: until he lands he begins no blow and wards nothing off, so the leap is always seen whole unless he is staggered.
     He is hard to stop: `beats` says of a blow that no blade and no shield is quick enough for it (`masters`), and `FORCE` in `showcase-shield.js` how much more his blows weigh for whoever does stop one.
     Somebody always closes in on whoever only shoots (`hunt` in `showcase-attacks.js`), but never another who shoots: two such would hunt each other for ever without a shot.

   **How a block works here.** The game decides in the instant a blow lands. On this page that is settled .14 s before the touch (`meet` in `showcase-attacks.js`), so
   that the shield can go and meet the blow:

   1. Is the shield up, turned to the blow, and its bearer free, on his feet and not out of breath? A bearer who is still busy has until .09 s before the touch.
      If it is there the blow is `caught`: it can't miss the shield, its windup ends where blade and shield touch (`meets` in the list of attacks), and until then
      the bearer starts nothing else. If not it is `late`, goes past the shield, and the shield is seen hanging low. Hooks, kicks and sweeps ignore shields; a hook drags one down, and a kick at one that is up lands on the wood.
   2. As they touch, `parted` in `showcase-bout.js` ends the blow, its second half too, and `stop` in `showcase-moves.js` finds the spot from the two models. The picture holds
      for .035 to .14 s, by weight.
   3. The heavier side wins (`weigh`). A light blade is flung back and its owner is open for longer; a hammer drives shield and bearer back. A perfect block pushes the shield at the blade.
      A block costs breath by the weight of the blow. Nobody is hurt and nothing bleeds.
   4. Kalypso and Corvin have a recoil clip for each blow a shield can stop (`caught:NAME`). Everyone else's weapon goes back the way it came, keeps sinking back while he is open, then goes home. Nobody may stand still in that time (`showcase-recoil.test.ts`).
   5. `showcase-sparks.js` throws sparks at the spot: a bright burst off boss and rim, splinters and few sparks off wood.

   **How a ward works.** The same, for a man with a line in `showcase-ward.js` and no shield. If he is free, faces the blow and has breath, `ward` is how often he tries and `tardy` how often he is then too late: his sword is seen
   coming up, and he is hit. Otherwise the blow is `turned`: his clip (`brace`, `brace:right`, `brace:deflect`, `brace:high`, by `guard` in the list of attacks) has his sword up at its `contact`, the weapons meet on the strong half of
   the blade, and `stop` turns the striker aside with his weapon while he is open. A heavy blow drives the sword and its bearer back and costs him some life, never the last of it. Kicks, hooks, the chain, shields, shoulders and bolts cannot be warded.
   Varro has a shield for that. Only when it is hooked away, hangs low or is on the wrong side may his blade turn a light blow (`spare`: 15% of those, up to a weight), in his right hand alone (`hands`) and
   with a clip of its own, `brace:blade`, in which the shield stays down.

   **What a stagger is worth** (`showcase-openings.js`). As somebody's balance breaks (the game's `stagger`, 1.05 s), the rival who can be there first goes for him: he sees his own blow through, breaks off its end, finds the breath
   and takes the hardest blow that still lands in time (`left`, `choose` in `showcase-attacks.js`). The first hit in that time is the critical one: 1.4 times as hard on top of the game's 15%, by another armor that the victim wears
   only during the game's step (`expose`); it throws him farther, holds the picture longer, and he shows the wound and is then free again. On this page only that blow and one in the back are called critical, not the game's dice.
   Kicks, stumbles and falls that are no `stagger` open nobody.

   **What they do about a shield** (`showcase-guile.js`). Each shield has a line of numbers in `shields`: how much of a wall it is, how many blows it may stop in a row (`patience`), how long its bearer reels when it is knocked away. `worth` makes plain
   blows at a raised shield rarer and tricks likelier, more so with every blow it has stopped, and once a man is `fed` up he does only tricks. A trick is whatever `opens` (kick, hook), `bursts` (Corvin's shoulder charge, unless the block is perfect) or
   `feints` (his `feint`: the shield goes up to meet a cut from above that comes in low; tall shields only, and nobody falls for it every time), or cannot be blocked. A kick at a raised shield is settled like a block (`kicked` in `meet`): the foot meets the
   wood, `slam` drives it back, and there is no blood. After any trick the bearer is `wary` for some seconds. Who opens a tall shield while its bearer is not wary gets the `gap`: he goes on at once with a hard blow, as after a stagger, but it is no
   critical one. A blow of the bearer's that is warded or dodged takes his shield along for a moment (`bare`), so an `answer` gets past it. And whose sword a shield has just thrown back cannot ward with it yet (`FLUNG` in `showcase-ward.js`).

   **How a step out of the way works.** It is settled .28 s before the blow lands, before any ward. The blow is then `slipped`: it stays aimed at the spot where he stood (`at`), reaches a hand's breadth beyond it and no farther, and the game's own hit test
   decides. So he is missed because he is gone, and hit if he started too late. He steps only on free feet, with breath, with free sand behind him, and never twice without doing something else in between.
   - `showcase.js` runs the bout with the game's `createBattle` and `step`. **On this page only** the bout holds idle rivals apart and friends out of each other's way,
     plants the feet of whoever strikes, throws a victim by the `impact` of the blow, shows one word a fighter at a time, and keeps shields whole, since no
     pictures exist without one.

   They fight in a **lava arena** of their own, `HadesData.maps.firepit`, which only this page adds. The page hands it to the renderer as
   `Render.init(canvas, { stage })` (its parts are described above `init` in `render.js`): the renderer then paints no floor, scenery,
   bowls or stands, leaves its canvas clear where nothing is drawn, and sorts the page's cut-outs among the fighters. Without the option it draws
   what it always drew; `render-stage.test.ts` and the pinned traces hold that.

   - `showcase-arena.js` loads the pictures, adds the map and makes the stage: cut-outs a fighter can walk behind, and the fire in the bowls. Its `far` keeps the
     camera 10% farther off than in the game (`render-camera.js`).
   - The 3D showcase links to Skull Gate (`?view=3d&arena=skull`). The link starts a new bout and keeps a pairing chosen in the address.
     `arena.py -- --skull` builds the platform, guardian, galleries and falls from `skull_gate.py` into `sprites/arena/skull/`.
     The map shares the lava, flames and crowd sheets with the fire pit. Red and green together mark falling lava.
     The ground shader stretches hot streaks down the falls. On lava, blue gives the proximity to the foot of a fall
     for the waves. On stone it still controls reflected light. The same paths give the layout its `plunges`
     (screen x, y and half width) for the spray in `showcase-fire.js`. Only the lake spawns bubbles.
     Add `--blend [path]` for an editable scene with two cameras, packed floor textures and animated fire and lava
     from `skull_studio.py`. These Blender materials are for preview. The showcase animates its own effects at runtime.
   - `showcase-fire.js` has fire and heat: the bowls' flames and the sparks they spit, tongues on open lava and in cracks, bubbles that burst, glowing air over
     everything hot and falling ash (at most 10 tongues, 6 bubbles, 16 curls of air and 26 flakes, on phones 5, 3, 7 and 10). They choose places the camera
     sees, on the lava only where a flame covers nothing else (`poolsOf` in `showcase-arena.js`). The flames are pictures from `flames.webp`, 40 of each of
     three, 24 a second. `tools/gladiator/flames.py` makes them in about 12 seconds: it lets hot gas rise, swirl and cool on a grid and paints it by its heat in
     soft steps; `--strip FILE` shows some side by side. Both files must agree on the sizes. Which picture is shown comes from the clock alone, so a flame stands
     still in a pause. On computers the ground's shader also makes the air tremble over lava, grates and cracks.
   - `showcase-blood.js` is the stage's `blood`. Where a stage has one, `render-effects.js` asks it for the drops of a wound (`shed`, by the kind of blow), their
     look in the air (`fly`) and on the floor (`drop`, `splats`), the pools (`lie`) and where a body lies (`reach`). The game's own arenas have none and keep theirs.
   - `showcase-ground.js` draws the arena on a second canvas underneath, in one WebGL pass: two copies of the lava texture slide along a flow map and
     fade into each other, cracks and grates pulse, and lava and bowls light the stone. Without WebGL, or after its context is lost, the still
     picture is drawn in 2D.
   - `showcase-life.js` moves embers, smoke and steam (at most 60 and 10, on phones 24 and 5) and turns what happens in the bout into flares of the cracks
     and a surge of the lava. `showcase-crowd.js` seats the dead (`dead` and `seats` in `arena.json`) and lets them stir, leap and cheer; the graphics chip
     draws them all in one call. Both hear of a blow through `arena.hear` and never touch the bout: no dice of the sim's, no damage.
   - `showcase-sparks.js` is the stage's `sparks`: what a clash throws. Where a stage has them, `render-effects.js` hands them everything it would spray but blood
     (`shed`), moves the particles with its own and lets the stage draw those that have a `look` (`draw`); `covers` names the marks and hoops of the game that
     they stand for. `hear` adds sparks out of struck iron, dust under a hammer, a hard push and a falling body, and a flash, whose light falls on the sand and,
     through `lamp`, on the 3D fighters near it. At most 340 particles at once, on phones 170.
   - `showcase-pace.js` watches the frame times; the aim is 60. Under 57 fps for two seconds it goes one step down, under 45 two at once: 1 half of all that flies about (embers, smoke,
     flames, ash, sparks, dust), 2 no embers, smoke, ash, heat and flames but those of the bowls, 3 no moving crowd and sparks and dust at 30%, 4 lava at half the
     rate, 5 still lava, 6 canvases at 70%. Blood, the flash and a few sparks always stay, as they show where a blow lands. A steady 30 fps
     with little work is the browser's own limit (an iPhone in Low Power Mode): it tries the last step for a moment and goes back if nothing got faster. The step
     stands beside the frame rate; `?step=3` forces one. A switch between 2D and 3D starts it at 0 again.

   `arena.py` models and paints that arena in Blender with the fighters' material and camera, and writes everything in
   `idle/public/sprites/arena/`; the files are listed in [showcase-plan.md](showcase-plan.md).

   What they do is keyed in `tools/gladiator/`: one file a fighter (`gladius.cjs`, `maul.cjs`, `flail.cjs`, `arbalest.cjs`, `axe.cjs`,
   `blades.cjs`), `close.cjs` (older shoves and guards) and `reactions.cjs` (dash, three ways of being hit, reel, kick, brace, stun and two deaths, as offsets from any
   fighter's guard). `chain.cjs` simulates the flail's chain and head from the keyed handle, and its drag goes back into
   the arm and trunk; a dropped weapon falls by it too. `clips.cjs` lists every clip by fighter, with where hips and head
   are in each picture. `pieces.py`, `legionary.py`, `brawler.py`, `flail.py` and `arbalest.py` model what the men wear and carry, and `figure.py`
   puts a pose together. `strip.py` renders a film strip to judge poses by before a full bake:

   ```bash
   /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/gladiator/strip.py -- strip.png flail:strike arbalest:shoot@2 --draft
   python3 tools/gladiator/cast.py flail --teams red blue
   ```

   Astrid (`axe`) is the first with a woman's body: `human.py` takes it from MPFB into `woman.npz`, and an outfit in `figure.py` names the body it wears.
   `shieldmaiden.py` has what she wears and carries, `axe.cjs` her guard, attacks, guards and how she takes a hit. Cloak, braid and skirt need no keys:
   `cloth.cjs` lets a few points hang from the keyed body over the whole clip, late to start and late to stop, and `hanging.py` shapes cloth, braids and
   rags from them. Kalypso (`blades`: `kalypso.py`, `blades.cjs`) shares that body and cloth; she holds a blade in either hand and can turn as a whole (`spin`),
   and a clip's `again` is the moment of a second hit. `lying.cjs` lays the dead, their shields and weapons flat on the sand. `unbaked` in `clips.cjs` names the fighters whose pictures are older
   than the newest shared clips; strike a name off when he is baked. `solid` names those who never will be.

   Varro (`gladius`: `legionary.py`, `gladius.cjs`) holds his sword low at his right hip, point forward past the edge of the shield. All his clips are `ahead` of his pictures in `clips.cjs`: the pictures still have it behind him.

   Corvin (`knight`: `knight.py`, `knight.cjs`) was made as a model from the start, mostly out of what was there: the man's body, Varro's greaves, Brutus' boots and belt and Astrid's
   shoulder plates, painted over by `blackened`, Kalypso's blade maker, and everybody's reactions. He fights with both hands on the sword, out of the roof guard at his right shoulder
   ([why](sword-handling.md)): `both` in a key is how far the left hand is on the grip, `slide` behind the right one (`skeleton` in `blows.cjs`), and it leaves it only for the charge, the lunge and
   the kick, and in `halfsword` to take the blade by its middle. At rest he passes through ox and plough. That loop says how long it takes (`seconds`): the page then begins it anew each time he comes to rest, and a blow or guard out of it takes
   a little longer to pass into (`LEAVES` in `live-cast.js`). The length of his blade is in `sword()` in `knight.py`, `edges` in `live_kit.py`, `LENGTH` in `knight.cjs`, and `room` and `reaches` in `showcase-attacks.js`.
   His keys know nothing of his plate, which is wider than a man. `knight-arms.cjs` goes over every finished pose: `OUTLINE` is how far the plate reaches at each height, and `clear` swings the elbows outside of it and moves
   the hilt out in front of him, by as little as will do. Speed and impact are worked out before that and stay. Whoever changes his plate measures `OUTLINE` anew; `knight-arms.test.ts` checks poses and shipped model.
   Every move ends with a pose at its last second (`home` in `knight.cjs`), or he would stand still until it is over.

   Isidor (`wizard`: `wizard.py`, `wizard.cjs`) is a model only too. His blows with the staff and his wards are Corvin's keys (`borrowed`) and his dagger is the crossbow man's thrust seen in a mirror (`mirrored`), so a
   change to theirs changes his: export him again. `feed` in a pose is how far the staff has run out through his hands; `told` keeps its foot above the sand with it. The length of the staff is in `FOOT`, `LIGHT` and `TOP` in
   `wizard.py`, `edges` in `live_kit.py`, `LENGTH` in `wizard.cjs`, and `LANTERN` in `showcase-spells.js`.

   Azramel (`demon`: `demon.py`, `demon.cjs`) is a model only too, and the first who is larger than the others: `size` in `live_kit.py` makes the finished model grow, so his keys are written for an ordinary man. Every pose says how far his
   wings are open, lifted and wrapped round him (`wings`, added by `told`); they and the tail are nets of bones like cloth, whose bends are blended in a straight line, so fast beats need poses close together. His blade is in `demon.py` and `edges`
   in `live_kit.py`.

   `cast.py` bakes one fighter (about 25 minutes on an M1, one at a time on 8 GB) to `idle/public/sprites/showcase/`.
   A `.pack` holds one of 8 sides, one kind of clip (`stand`, `blows`, `struck`, and `more`, which loads behind the first bout) and one team's cloth: the number of
   pictures and the length of each as little-endian 32-bit numbers, then the WebP pictures, clips by name. One
   `index.json` has their sizes and where the foot is in each. Finished poses stay in `work/stage/`, so a stopped bake goes on, `--clips NAME` redoes one
   clip and `--pack` only writes the packs again.

   **3D fighters.** This is the showcase's direction ([decision](showcase-plan.md#direction-real-time-3d)): new work goes into the models, and the baked pictures described above
   stay as they are. The button "3D fighters" under the arena, or `view=3d` in the address, shows the same bout with models drawn by the graphics chip in every
   frame instead of baked pictures, for all twelve fighters. It can be thrown at any time during a bout; models and pictures are only fetched once somebody wants
   to see them. `tools/gladiator/live.py` makes the models, and `live_kit.py` says what each fighter wears, holds and lets hang:

   ```bash
   python3 tools/gladiator/live.py axe blades          # a few minutes each on an M1
   python3 tools/gladiator/live.py axe blades --mesh   # only the shape again, much faster
   ```

   It builds the sculpture once in an open stance, thins it to 47,000 to 87,000 triangles and hangs every vertex on up to four bones: the skeleton
   `person.py` bends the body by, one for each hand's weapon, and nets of bones for skirt, sashes, hair and plume, fitted to the cloth the pictures' own code
   shapes for each pose. `models/FIGHTER.bin` holds 28 bytes a vertex, the triangles, then twelve 16-bit numbers for each bone in each pose; `FIGHTER.json` has
   the clips with the same times, contacts and marks as the pictures (`live.test.ts` holds them together: export again after a change to the clips). Clips the models have and the pictures don't, or have in an
   older form, are named in `ahead` in `clips.cjs`; `live.test.ts` holds those against the keys instead.
   Paint and shade lie on the vertices: there are no textures.
   A shin and a forearm share the axis across the joint with the half above (`hinged` in `body.py`), and an elbow is carried along by its arm (`elbowOf` in `blows.cjs`), so neither jumps
   to the other side however far it bends. `live-limbs.test.ts` holds every limb of all fourteen at 300 moments of every clip.

   - `tools/gladiator/creator.py` builds the neutral figure and fits it to the ten weapon rigs, as a man (`custom-SET`), a woman (`woman-SET`) and a build between them (`between-SET`). Run it in Blender after the original models.
     `body` in a look names the last two; only the game's hunts do, by the shade's gender. `custom.bin` includes the neutral pose. Each `SET.bin` of a body ends at the triangles and uses the named rig's motion through `live-model.js`.
     The accompanying JSON names the pieces, their vertex and triangle ranges, rest transforms and cloth nets. The short rag rides the waist,
     thighs and the rig's own cloth. The cropped cap, swept hair and knot ride the head. The braid follows the head and upper spine with some of Astrid's or Kalypso's hair motion where available.
     `person.py` marks the brow, eyelid and lip paint in the custom model's `details`. `live-creator.js` selects the visible triangles, applies the skin and hair colors to a private copy of the vertex paint and uses the marks to preserve those details. `live-paint.js` releases the buffers
     of replaced previews and departing custom fighters. `live-shield.js` puts the shield of one pack into another (`join`): the rest transform of the bone that holds it there times the inverse of the one
     it was made on, for places, normals, its bounding sphere and its `boards` line. It reads the bone from the vertices and refuses a shield that is not stiff. The pair a weapon comes with never goes
     through it. Only the other pack is fetched, not the other rig's motion (`pack` in `live-model.js`), and each of the six pairs is made once. A shield of another depth would lie in the
     sand or above it after a fall, so `settled` lifts it, with hand and arm, to where the old one came to lie. `live-forge.js` makes weapons from the pieces of other packs by `recipes`: whose
     moves (`rig`), which pieces go, change shape or come from elsewhere, all measured from the hand. They stay stiff on the hand's bone, and `compose` widens the pack's `spread` for one that is
     longer. Only the game's hunts use them so far (`HELD` in `rules/figures.ts`). `paint.metal` in `live-creator.js` gives the metal pieces the color of their tier. `live-finish.js` holds the finishes of a weapon: paint, metal and glow
     of the pieces named in `METALS`, put on the private copy by their place measured from the hand, so that any shield or pose has the same spots. Only the sword offers one (`finishFor` in `showcase-lineup.js`).
     The sword goes without a shield too: `board: 'none'` leaves the shield's pieces out, and `armed` gives him the weapon `lonesword`, so that attacks, wards and weights know him as `lone` and not as Varro (`gladius`). See the [creator plan](character-creator-plan.md).
   - The archer (`bow.cjs`, `bow.py`) is on that body only, so his rig is saved without one (`bare` in `live_kit.py`) and he is missing from `modelled`. In `blows.cjs` a pose with `stave` is measured from the bow in
     his left hand: the right one is on the string, at the quiver (`fetch`) or `free`, and an arrow that `stays` waits on the string while he has the dagger out. A blow's `high` is where its arrow leaves the bow (`level` in
     `showcase-player.js`). One that `draws` is never begun, and is given up, while he is `pressed`: somebody stands next to him, strikes at him from near or has just hit him (`showcase-attacks.js`).
   - The boxer (`fists.cjs`, `fists.py`) is on that body only too. His weapon is `barehands`, as `fists` are the Tomb Brute's. A blow is thrown `by` the left or the right fist, each with a held bone of its own. A blow in `lists`
     that `lands` at a height is aimed at that part of the man as he was last seen, rearing back or reeling (`aimed` in `showcase-moves.js`), has all its reach as it touches, and its `contact` is where flash and blood begin.
   - `tools/gladiator/skeleton.py` builds the skeleton in Blender from the legionary's rig and exported motion.
     Its collarbones run from the breastbone to the arm pivots. The shield and sword keep their original grip and reach.
     `skeleton.cjs` extends the windup and recovery around the fast strike. The six pairs of ribs each have their
     own bone. Only the killing blow goes from `showcase-moves.js` to `live-skeleton.js` through `live-cast.js`.
     Each piece tumbles from its last pose and settles inside the pit. It keeps the position and facing of the blow
     in arena space. `render-camera.js` follows the scatter with a wider shot. `showcase-bout.js` marks the skeleton bloodless for `render-effects.js`.
   - The `warrior` profile in `showcase-lineup.js` supplies the sword, round shield, pace and health for the skeleton,
     goblin and lesser demon. The weapon `bonesword` selects `lists.skeleton` and `reaches.skeleton` in `showcase-attacks.js`
     and the same shield face and weights in `showcase-shield.js`. The `fighter` field selects the model and the effects.
     For another skin, extend `Warrior` in `tools/gladiator/warriors.py`, give it a head and a shield emblem, and register it in
     `build`. Run that file in Blender after `skeleton.py`. Each skin's JSON names its parent `rig` and gives the new mesh
     bounds. Its binary ends after the triangles. `live-model.js` loads the parent once for the clips, grip points and
     motion. Add the fighter to `men` with `...warrior`, to `modelled`, and to the picker order with a two-team portrait
     and a button in `showcase.html`.
   - `live-model.js` reads that and works out the bones for any moment between two poses, the smear behind a blade and the room a fighter takes.
   - `live-limbs.js` is how arms, legs and weapons get from one pose to another, between two poses of a clip and from one move into the next: each turns about its joint
     and goes with the bone it hangs on, so nothing gets thinner on the way. `joints` in `FIGHTER.json` names them, from the trunk outward: the bone, the one it hangs on,
     the joint, and whether it stands by itself. A foot does, and the second hand on a two-handed weapon: there the limb reaches for it. Trunk, cloth and hair are mixed number by number.
   - `live-weight.js` changes a pose by what a shield has to bear (`bear`): it is driven back and turned about its grip, hand and arm follow and the back gives a moment later.
     It also lets a guard hang low, and lifts it over the head of whoever has no clip of that (Drusus).
   - `live-ward.js` brings a sword the last bit to the weapon it wards off, on top of the clip: hands and hilt go there, the arms reach after them, and where they end the trunk leans (`bend` in `live-weight.js`).
   - `live-shaders.js` is `cel_material` and `finish.py` again as shaders: paint, light, a flash near by, painted metal, then ink and rim from depth, shape and cover.
   - `live-paint.js` draws one fighter in three passes (his shadow on himself, himself, ink) on a WebGL 2 canvas that is not on the page. It is made anew when a
     phone gives back a graphics chip it took away.
   - `live-cast.js` stands between the page and `showcase-cast.js` and hands out fighters who can be either. A model's picture is one object with `live: true`:
     the renderer makes its floor shadow anew in every frame, and afterimages keep a `still()` of it. `turns` and `markAt` tell `showcase-moves.js` that he may
     face any way and stand between two poses. Movements pass into each other in 0.09 s (`live-limbs.js`). Without WebGL 2 the pictures stay, and whoever has none (`modelled`) cannot come: the page says why. From step 2 of `showcase-pace.js` on
     models are drawn less fine, from step 3 without a shadow on themselves, from step 5 coarser still.

3. Edit shapes and materials in the `sprites-*.js` files (listed under the engine above). Start with
   `championFigure` in [`sprites-body.js`](../idle/public/engine/sprites-body.js), `murmilloHead` and `archerHead`
   in `sprites-heads.js` for the body and helmet, and `posture` in `sprites-poses.js` for visual poses. Keep armor and weapon art attached to the rig's joints so it follows each
   loadout through the swing. `HadesSprites.get` bakes and caches each pose by rig, gear, facing and
   frame. Fight Sim passes one visual rig per fighter index to the renderer. Both Varros use the
   same murmillo combat kit and differ only in the crest. An omitted rig draws Original Varro.
   Every fighter holding a melee weapon takes the wide stance, whatever the body or rig (`wideStance`
   in `sprites-poses.js`): `takeGuard` and its `guards` table set the crouch and how each weapon is held,
   `habits` gives each weapon family its idle motion (whole turns only, so the loop has no seam), and
   `rig()` turns the flat of the blade to the viewer and keeps hands within arm's reach and feet within leg's reach.
   On the run, in a dash, when hit and when staggered the arms leave the guard: `offGuard` (weapon arm) and
   `offArm` (the other) place them, and `posture`'s `tip`, `bank` and `nod` tilt the body above the hips and the head.
   A slash has its own path (`cuts` in `sprites-poses.js`: windup, contact and end poses
   per weapon family, `backCut` for the backhand). `HadesSprites.cutPath` samples the blade along that
   path, and `drawCutTrail` in `render-trails.js` smears the trail over it, so change the pose and the trail follows.
   For cuts and slams, `aimStrike` estimates the target on release. The first hit on a swing supplies the actual
   victim and contact time in `strikePoint`. The rig uses the target offset rounded to quarter units, and
   `cutPath` puts the same edge position at the middle of the trail. The blood and mark start there.
   The renderer keeps this information with the trail for the current action and leaves combat timing alone.
   An edge or striking face leads the blow: `rig()` turns it toward `-side`, the way `leading` finds the head
   travelling into contact. It measures a blow at a victim straight ahead, so the answer is the same in
   every phase of a swing, and an edged swing with no victim is aimed there too. A weapon drawn with its edge toward `+side` goes in `turned`
   (`sprites-weapons.js`). For the first .06 s of a hit, `drawBites` in `render-fighters.js` paints the spot
   again over the impact marks: the weapon alone (`spec.blade`) when the victim stands nearer the camera,
   the whole swinger when they stand nearer, so their own body still covers the head.
   Edit the Temple theme in
   [`render-themes.js`](../idle/public/engine/render-themes.js) for the floor and lighting. Put static detail in the cached floor and layer bright accents around the rim so
   the fighting area stays readable. Rebuild and reload to compare.
   Each theme paves its own floor: `pave` lays the stones (`courses`, `setts` or `flags` in `render-scenery.js`), `worn` tints the
   path trodden round the middle, and `overlay` lays a second ground over parts of it (`floodwater`, `ironAndCinders`, `turf`),
   outside the ring of curved stones and drawn in on a floor smaller than an arena's. A catacomb room gets no iron grates,
   because its flame vents are real.
   Shadows are drawn from the sprites themselves: `castShadows` in `render-fighters.js` lays a quarter-size dark copy of
   each fighter's current frame across the floor before any floor warning or body, along the theme's row of the
   `sunlight` table. The copies sit in a `WeakMap` keyed by the sprite, so they go when the sprite cache drops it.
4. For a live rig comparison, open the
   [2v2 preset](http://localhost:8164/fight.html?preset=varro-team&seed=7) or the
   [1v1 mirror](http://localhost:8164/fight.html?preset=varro-mirror&seed=7).
   Each Champion menu can switch rigs while keeping a Varro’s gear and bout seed.
   For the archer matchup, check a live
   [seeded Varro vs. Cassian bout](http://localhost:8164/fight.html?map=temple&mode=1v1&seed=7&a=murmillo&b=sagittarius)
   at 390 CSS pixels. Capture the same pose or moment before and after at the same viewport
   and pixel ratio. For scripted captures, stub `requestAnimationFrame` before page scripts
   load and seed `Math.random` for the visual effects. Click **Begin duel**, then advance the
   page clock with the same `hadesTest.play(seconds)` calls in both builds. Run a full bout as
   well to check the art in motion.
5. Check the layout and controls at phone and desktop widths. For a phone on the same local
   network, start preview with `npm run preview -- --host` and use the development machine's
   LAN address. To measure performance, run the
   [seeded 2v2 with the FPS overlay](http://localhost:8164/fight.html?map=temple&mode=2v2&seed=7&fps)
   on the phone, first after loading and then in a rematch with the same loadouts and a warm
   sprite cache. The overlay reports FPS, draw time and sprite bakes. Desktop phone emulation
   is a layout check.

[Sun & Tide](../idle/public/fight.html?preset=sun-tide&seed=36) pairs the Sun khopesh and Sunscale harness against the Tide lance and Tideguard coat. Both moves use existing arena decisions (`reachEdge` and `crowded`). The weapons and armor use `championGear` in `sprites-gear.js` and `armorLooks` in `sprites-armor.js`. Regenerate the four inventory paintings with `node tools/item-art.mjs khopesh sunscale tidelance tideguard` in `idle/`.

The Fight Sim’s [armory exhibition](../idle/public/fight.html?preset=armory&seed=7) fields the rapier, longbow, heavy crossbow, kite shield and wizard’s codex. The rig draws the weapon in hand and the spare with their own finish. Rapier thrusts alternate between a straight point and a disengage, with a sweeping riposte against a winding opponent. Both new ranged weapons occupy both hands. The codex has zero shield durability, so it can never block or bash.

In the RPG, all five are ordinary `rules/gear.ts` entries, so the local sutlers and the Workshop offer them. The codex is a `shield` with `magicDamage`: it requires Magic, adds spell damage in `rules/combat.ts` and, through `SimStats.power`, in rated arena bouts. `offhandSpell` raises the bonus with the item’s metal. The unrated sim has no metals and applies the bronze bonus from `engine/data.js`.

In [Sprite Preview](http://localhost:8164/sprite-preview.html), choose Rapier, Longbow or Heavy crossbow to see the field and gilded versions side by side. Choose an attack, pose and frame, then rotate the facing. Rapier carries the kite shield here. Staff carries the open codex.

## Creatures

`engine/monsters.js` draws the catacombs' creatures (`ash-hound`, `grave-wisp`, `tomb-brute` and the bosses `gate-hound`,
`bellows-keeper`, `pale-warden`). Each is a
function from facing, pose and moment to a body of its own, painted with the brushes `sprites.js` exports, so the
baker, cache, ink outline and rim light are shared with the fighters. `Sprites.get({ monster, elite, frozen }, …)` ignores
team and gear, and bakes 10 run frames instead of 32. The only attack shapes it keeps are the spell poses (`SPELL_POSES`). `specOf()` in `render-fighters.js` reads `monster` and
`elite` from the fighter's `kit`. An elite is baked 1.35× larger, with a gold rim and a crown of fire, so don't scale its sprite again.
A creature's picture is as large as the `points` it returns, measured before `draw()` runs: push every painted part's
reach in the body of the function, not inside a `part()` callback. Glows need no points, the picture grows to hold them.
`tools/sprites.html?edges` lists any creature frame cut off at the edge.
The catacombs (`#catacombs`) and `fight.html?preset=pack` put creatures in a fight; the plan is in
[catacombs-build.md](catacombs-build.md).

Their kits, natural weapons and `beast` armor are **non-enumerable** properties of the tables in `data.js`, so
`kits[key]` works while menus, shuffle, tools and `sim-identity.test.ts` never see them. Creature numbers live
there.

`sim.js` takes these on a lineup entry: `size` (collision only, sets `f.size`), `startHp` (current life),
`blessings` (`{ ember: { burnShare: .6 }, … }`, numbers falling back to `boons`; the single `boon` still works) and
`phases` (`[{ below, name, wave, haste }]`). `createBattle(lineup, seed, map, { waves: [{ slots, when }] })` adds
fighters mid-bout: a `thin` wave when its team is down to one, a `phase` wave when a phase names it
(`wave` counts from 1; the lineup is wave 0). Arrivals are appended to `duel.fighters`, so indexes never move and
anything that builds per-fighter UI must handle the `spawn` event. A bout using none of these is unchanged.

A kit with `casts` (the three bosses; the spell numbers are in `data.js`) casts them as an action of kind `cast`,
and the renderer treats it as the boss (`title` and `roar` are for its introduction).
Each cast puts a floor warning in `duel.warnings` (circles, lanes or a cone, `HadesSim.inWarning()`), which the renderer
draws from that state and every fighter it would hit answers through `heed()` in `sim-hazards.js`, one roll of
`duel.random` per warning. Traps use the same list and function, with `team: null` to hurt both
sides and `trap` in place of a caster. `createBattle(…, { traps })` sets `duel.traps`, never the map alone; each goes
idle, warning, striking, resting, emitting `trap` and `trapHit`, and is placed on the room's `trapSpots` or its pit.
Their numbers are `TRAPS` in `rules/catacombs.ts`, which arms them in `roomBattle()`. The sim emits `warn`, `burst`, `fear`, `root`, `pull` and `vanish`; a feared fighter has `fearUntil`, a rooted one
`rootUntil`, a leaping one `leap`. Slag Toss's pools are traps of kind `pool` added during the bout, their warning
marked `lasting`. A phase can also carry `traps` to start, `throws` and `blink`; `BOSSES` in `rules/catacombs.ts`
holds each boss's phases.

Give a new creature weapon a key the Fight Sim doesn't use: `hide()` silently replaces an existing one.

A creature must return every joint that can stick out in `points`, or its picture is cut off at the edge. To look at them,
choose one under **Show** in [Sprite Preview](http://localhost:8164/sprite-preview.html), or open
`tools/sprites.html?monster=tomb-brute,gate-hound&elite` for a sheet of eight facings by ten poses.

Catacomb rooms are more non-enumerable entries in `maps`: `<theme>-<shape>` plus a mirrored `…~` of each and of
the three arenas. `theme` picks the look (`theme()` in `render-themes.js`), `litter` has the floor dressed, `floor` lays
flags or a carpet over the seal, `gate` marks the boss room, and `trapSpots` / `doorSpots` are clear floor kept
for traps and doors. `rules/catacombs.ts` lists the pools by key (it may not import the engine;
`tests/catacombs-rooms.test.ts` checks the two agree). A duel may carry `dress: { kind, seed }`, which only the
renderer reads. `tools/rooms.ts` looks for rooms where fighters get stuck, and `tools/rooms.html` (serve `idle/`
with any static server) is a contact sheet of them all.

`rules/catacombs.ts` is the run on top of that: a `Run` is plain data, `doorsFor()`, `boonOffers()` and
`roomBattle()` hash every roll from `run.seed`, and `finishRoom(run, champion, sim)` fights the room at 1/60 s steps
and moves the run on. A screen that shows a fight must play `roomBattle()`'s slots, waves, seed and map at the same
step, or what the player sees will not be what the run records. Creature life and damage, dungeons, rooms, boons and
pay are tables at its top; bodies and weapons stay in `engine/data.js`. `tools/catacombs.ts` plays whole runs for
balance and `tests/catacombs-balance.test.ts` keeps the clear rates in wide bands.

`rules/delve.ts` is the run in Lanternfall: `shade.delve` is a `Run` plus the frozen `champion`, and
`shade.catacombs` the record. `beginDelve()` spends Energy (`rules/energy.ts`, shared with `pk.ts`),
`stepDelve()` saves each step and pays the run once when it ends (a step that isn't further on than the save is
refused), and `resumeDelve()` fights out a room nobody is watching. `ui/catacombs/Lanternfall.tsx` is the tab;
watched and left rooms are both settled by
`application/delve.ts` through `game.execute()`, which answers with the result and the bout's replay request only
once it is saved. The other steps go through `advanceDelve()`, and `leaveDelve` sets `shade.delve = null` when the result is dismissed.
A change to the sim changes how a saved room in progress comes out.
On a clear, `settle()` adds the dungeon's materials to the Pack or to `shade.catacombs.waiting` if full.
`collectScrap()` transfers one clear's reward at a time. The optional `delve.scrap` records the result text
for this run, so an older paid result never displays a new reward.

The screens are in `ui/catacombs/`. `Practice.tsx` (the `#catacombs` route) picks the champion and dungeon and holds
the run; it never writes the save, only its own localStorage key for the last choice. `Run.tsx` shows the screen for
`run.phase` and hands every step back as a new `Run` object, knowing nothing about the save (Lanternfall
passes `embedded`, and its own button labels). `CatacombFight.tsx`
plays the room with `useBout()`, then calls `finishRoom()`.

In bouts without creatures each health bar hangs over its own fighter (`fighterBars()` in `render-hud.js`): `sprites.js`
gives every fighter frame the painted position of its head, bars that would collide are moved and eased, and the page's
name panels (`.hud` and `.fight-side` around the canvas) are kept clear of.

The spectacle is all picture and reads the duel without changing it. The renderer treats any bout with a creature in it
as a pack: entrances, creature and boss bars, the outline round a covered champion, merged numbers, boon auras, the
howl and the boss's chains, and a camera of its own. That camera (`packSpots()` and `followPack()`) never jumps: each
creature counts in the framing by a weight that rises and falls, the zoom is eased with a cap per frame, and the
champion is held in the picture. Other bouts keep the plain follow with its hard clamp in portrait. `HadesRender.camera`
is a read-only copy, and `tools/pack-camera.html` (`npm run dev`, then open `/tools/pack-camera.html`) plays some 200
rooms with it and prints the zoom steps, changes of direction and how often anyone is out of the picture; run it after
touching the camera. In any bout the camera leans in on the death
that settles it, for 0.35 s of bout time. `blowKind(e, duel)` sorts each `hit` event into cut, point, blunt or magic
for its impact mark, from the attacker's current action (a shot reads only the weapon). `draw()` takes `walk`, `intro`, `fade` and
`bare` for staging. `useBout({ staged: true })` holds the sim while the champion walks in and the boss is introduced.

The doors are part of the arena. `Run.tsx` mounts one `CatacombFight` per room and keeps it through the fight, the
boon pick (hidden, so the floor keeps its blood) and the doors. Once `useBout()`'s `still()` answers, the sim stops and
`Doors.tsx` moves the champion and returns the draw options itself. `draw({ doors: { kinds, open, chosen, rest } })`
draws the doors, signs and stair and, at rest, frames them; `places()`, `screen()` and `route()` give their spots,
where a floor point is on the canvas (for the real buttons over each) and a walk round the stone. The doors onward
are `doorsFor()` of the same run, known before the fight ends. A run's first doors are on `<theme>-stair`, a font
uses the arena's own map. `Doors.tsx` also bakes the next creatures' common frames with `Sprites.warm()`, which does
nothing before the arena has set its sprite resolution (so not before the first room).

`useBout()` in `fight/FightView.tsx` is the one frame loop for watched bouts (hit stop, slow last blow, speed,
skip); `FightView` and the catacomb fight are its two users, each with its own HUD. The hit stop rules are in
`fight/hitStop.ts`, shared with the live hunt. The Fight Sim page (`engine/main.js`) keeps its own copy.
`tests/hit-stop-views.test.ts` runs both views in Node with stand-ins for React's hooks and the page.

## Two combat models

The same build is resolved two different ways.

| Used by | Model | Code |
| --- | --- | --- |
| Hunting, offline progress, bot levels | formulas: damage per second, time to kill, rest | `rules/combat.ts`, `rules/farm.ts` |
| Gloam attacks, bot raids, Cinder Pit, watched fights, the Tollkeeper quest | the arena sim, stepped at 1/60 s | `engine/sim.js` via `rules/build.ts` |

- `rules/build.ts` is the bridge: it turns a shade, bot or enemy into a lineup entry with a `stats`
  block. RPG fighters wear one of the two champion bodies (blade: murmillo; bow or staff:
  sagittarius). The hunt's enemy portraits use their own `kit` sprites.
- The live hunt (`fight/HuntFight.tsx`) is a sim bout for show: `rules/huntBout.ts` picks one the
  shade wins and paces it so the enemy falls when the formulas say. `playHunt()` in `fight/hitStop.ts`
  steps it: a hit stop holds the picture, which then catches up and is never behind at the kill.
  Watching a hunt fight is for show too; neither changes the save.
- A balance change usually has to be made, or at least checked, in both models.
- `rules/milestones.ts` defines the thresholds and descriptions. `fighterFrom()` passes trained
  technique IDs and display names in the rated fighter's optional `stats.milestones` block.
  `engine/sim-damage.js` and `sim-actions.js` resolve the effects, stores cooldowns on the fighter, and emits technique callouts
  through the same event as alternate weapon moves. A missing block keeps NPC behavior, including
  for legacy replays and Fight Sim. Idle hunt formulas use the new stat budget and enemy stats.
- The secondary weapon (`Loadout.reserve`) is the sim's backup. In the formulas `combatant()` builds the same
  fighter holding it as `alt`, and `huntInfo()` fights with whichever deals more damage (`bestArm()`), adding
  `SWAP_SECONDS` to the kill when that is the secondary. In the sim the `stats.reserve` block carries its own
  power and accuracy. `pickWeapon()` leads with the weapon whose style the fighter is stronger in (`strength()`:
  stats for rated fighters, the kit's own style otherwise) and draws the other less eagerly the weaker it is.
- The head slot (`Loadout.head`, optional so older saves load without it) is app-only: the engine has no helm
  data. `fighterFrom()` adds the helm's armor and evasion to the sim stats and folds its style power into
  `power`; `shadeFighter()` passes its type as `appearance.helm`, which `sprites-hats.js` `hat()` draws on the shade.
  Kit fighters and hunt enemies still wear the helmets and hoods their armor gives them in `figure()`.
  `figure()` also draws the other armors from the champions' `armorLooks` (its own drawing for plate and robes,
  leather as the plain body), so a new armor look shows on both kinds of body. Below the waist every robe is
  `gown()`, all the way round: a robe armor names its cloth in `armorLooks[...].gown`.
  A swap costs `switchCost` energy and has a 1.8 s cooldown. `f.holding` names the slot in hand, so a same-model
  secondary of a better tier still counts, and a projectile keeps the rating of the weapon that fired it.

## Save and time

**Schema status.** The current save is still version 1. The schema version belongs to the
payload. The local storage key identifies the slot, and `AO1.` identifies the save-code
encoding. The backup wraps the payload in `{ at, save }`. These are separate compatibility
decisions. The [migration protocol](architecture-plan.md#save-schema-migrations) defines
future upgrades, validation and recovery.

- One JSON save at `localStorage['ash-and-obol.shade.v1']`, typed as `Shade` in `rules/shade.ts`.
  `load()` accepts `v: 1` and runs `restoreTraining()` before catch-up. The optional
  `pointBudget` marker distinguishes old training from the one-point curve. Older saves
  get a proportional conversion, a one-time rebuild, and a refund for any open Pit wager.
  Optional fields need defaults for old saves.
- `rules/saveSafe.ts` checks the version and restores the parsed candidate for primary saves, backup
  payloads and pasted codes. `rules/saveValidation.ts` checks required v1 fields, quantities, clocks,
  equipment and active references before and after restoration. `rules/saveCode.ts` rejects damaged
  encoding, malformed JSON, future versions and incomplete shades before either screen offers
  replacement. It reads the serialized result again before allowing replacement. The Shade sheet
  confirms a valid replacement. Recovery can restore directly. Both write the restored shade through
  `replaceSave()`, which blocks later autosaves only after the write succeeds.
- `application/saves.ts` owns the three slots and every read, write and delete of them, through its
  `Slots` interface and the session's `Clock`. `adapters/browser.ts` supplies both from `localStorage`
  and `Date.now()`. `state/store.ts` creates one per page load, so the replacement and deletion guards
  last until a reload.
- `rules/saveSafe.ts` reads a stored save from its text and tells none, ok and damaged apart. `load()` writes
  `ash-and-obol.shade.backup.v1` as `{ at, save }` from a save that has just read properly, at most once a
  day (sooner if the copy is unreadable or another gladiator's). `Grind` shows `ui/DamagedSave.tsx` for a
  damaged save, so nothing writes over it without asking. `wipe()` removes both entries.
- `ash-and-obol.code-reminder.v1` holds when the save code note on Hunt was last dismissed or a code copied.
- `useGame()` ticks every 250 ms and saves every 5 s and on hide. Live and offline progress run the
  same `advance()`. Offline time is capped at 24 h, or 48 h with the Ferryman's Lantern.
- `application/session.ts` holds the open game's decisions: `createSession()` owns one shade, its away
  report and its moments, over a clock, a save writer, the sim and a change callback passed in.
  `state/store.ts` supplies them from the browser and keeps the timers and the page hide events.
- Catching up moves `lastSeen`, and raids need the sim, so a session ticks only once the engine has
  answered (`Game.ready`; `Playing` shows no screen until then). If the engine fails to load, farming
  continues without raids.
- The moments bots may raid are worked out once per bot list and UTC day, and each catch-up picks its window from them
  (`rules/raid.ts`). A bot list is therefore never changed in place.
- `tick(now)` catches up, restocks the sutlers and notes why a hunt stopped. A gap over 90 s or any raid
  is told as an away report (merged with one still open) and saved; anything less is told as moments.
- `ui` changes the save only through `game.execute(action)`, over the session's `execute()`: catch up,
  clone, run the action, save, then copy back onto the same object. A refusal or a failed write
  discards the clone and keeps the elapsed time. `execute` does not restock or make an away report, so what a
  catch-up over 90 s found there is not told. The copy back is `copyShade()` (`rules/shade.ts`), which
  also drops the fields the action deleted; a plain `Object.assign` would keep them.
  `tests/session.test.ts`, `tests/store-session.test.ts` and `tests/session-contract.test.ts` pin this.
- The actions are typed use cases in `application/`, one file a feature: `hunt.ts`, `pack.ts`, `quests.ts`
  (Quest Journal and the chapters on Hunt), `slayer.ts`, `workshop.ts`, `training.ts` (the Shade tab and the
  seen marks), `sutler.ts`, `gloam.ts`, `pit.ts` and `delve.ts`. Screens commit them with `perform()`
  (`ui/perform.ts`), which tells success only for a saved value. `tests/progression-session.test.ts` and the
  other `*-session.test.ts` files pin this.
  A Gloam attack is settled through `gloamAttack()`: eligibility, the bout, the ladder rank and the replay's
  inputs all come from the one draft, and an order carries the attack count so it is paid once. The Pit takes
  a stake with `pitWager()` and pays it with `pitSettlement()`: both answer with the pair drawn from the saved
  wager, an order names the card it was made for, and nothing is told as paid unless it was saved.
- Creating, importing and deleting a save go through `application/saves.ts`, not the session.
- Rules functions mutate the shade they are given and return an error string or `null`.
- `shade.locked` lists item keys that `sell()` and `salvageable()` refuse. Code that changes a weapon's key
  calls `carryLock()` (`rules/shade.ts`). Screens sell through `ui/sales.ts`, which asks before a rare piece
  and offers Undo (`rules/sales.ts`).
- Weapon keys are `type@tier[+plus][~enchant][!sockets]`; `sockets` is 1 or 3 characters, `.` for an open socket and `r`, `s` or `o` for a set gem (`rules/gear.ts`). `withPlus`, `withEnchant` and `withGem` keep the suffixes. Gems are stackable `gem.<r|s|o>` items sold only by `rules/exchange.ts`. A socketed weapon is never sold or salvaged.
- `ui/FighterPortrait.tsx` paints a still of a fighter from the arena's own sprites, used on the Gloam.
- PK energy regenerates one point every 3 h (no midnight reset). The three sutlers reset at 00:00, 08:00 and 16:00 UTC.
- `shade.seen` remembers what you have looked at, for the "!" marks in the game menu (`rules/seen.ts`, shown by `ui/NavDrawer.tsx`). `load()`
  sets a baseline for older saves before offline catch-up, so gains while away can still be marked.
- Risky hunts (`rules/farm.ts`): an enemy taking more than `DANGER` of your life per kill can be farmed for a
  `RISK_BONUS` premium, shown as Deadly from a `DEADLY` fall chance. The Encyclopedia builds its numbers from
  these constants. `advance()` rolls `fallChance()` before each kill. `shade.run` tracks the
  obols and items the run won, and a fall takes them back, ends the hunt and sets `shade.shore`. XP is kept. Bots never
  farm risky targets.
- Item keys are `type@tier`; a reinforced weapon adds `+N` (`sword@3+2`, `rules/gear.ts`). +0 has no suffix, so
  old saves are unchanged. Reinforcement adds `PLUS_POWER` per level to weapon power in both combat models
  and draws from `shade.rng`, so a failed gamble can't be rerolled by reloading.
- Forged and looted copies share an item key. `shade.forged` counts the forged copies owned, in the Pack or
  worn (`rules/shade.ts`). Anything that removes gear from the Pack calls `takeForged()` first, or
  `trimForged()` after losing looted copies, and anything that changes a key calls `reworkForged()` and
  `addForged()`. A missed call lets a later looted copy sell at the forged price. Undoing a sale restores the count.
- Item art is keyed by item key in `ui/art/items/`. Reinforcements use the base item’s art.
  Exact metal paintings take precedence. Helm art and other gear with a distinct arena palette keep
  those colors across tiers. Other shared paintings can pick up a metal finish.
  Scrap and gems use their own inventory art. Gear illustrations use the shapes and color accents drawn by the `public/engine/sprites-*.js` files as references.
  Pack and Sutler open the same item detail view through their own hash routes. Hunt estimates try a swap on
  copied equipment and inventory using `equip()` and the same `huntInfo()` as Hunt. Drag-and-drop and
  the Pack buttons commit the real swap through `application/pack.ts`.
  The Pack's paper doll (`ui/Pack.tsx`) previews a Try on, or the item being dragged, by running `equip()` on a
  `structuredClone` of the shade and drawing `shadeFighter()` of the copy; only Wear it or a drop changes the save.
- Hunt journal entries for kept gear and charms record an optional `itemKey`. Entries from older
  saves still display their text. The journal and away report link their highlight to the Pack item page.

## Travel and trade

- `rules/locations.ts` tracks the shade’s current place and story access. The Last Crossing opens the
  Forge. The Last Ember's final step opens the Garden. Older saves
  keep access to their active hunt and any already assigned Slayer task.
- `rules/story.ts` holds the chapters past the Crossing (The Last Ember, The Open Gate) and their progress in the
  optional `shade.story`. `farm.ts` calls `storyKill()` per hunt kill; `ui/Story.tsx` shows the current step on
  Hunt, runs boss duels through `Watch` with `challenge()`'s seed and shows `ui/Glimpse.tsx`'s scene at the end.
  Progress for a save without `story` is derived: `forgeKills` for The Last Ember, done if the Garden is open.
- Hunt lists local enemies and `startHunt()` enforces the location. Travel ends the hunt and banks its
  loot as `stopHunt()` does. New Slayer tasks use local enemies. Existing tasks stay assigned on travel.
- `rules/shop.ts` defines local catalogs and clocks. Temple inventory keeps the older `shade.shop`
  field. Forge and Garden inventory live in optional `shade.otherShops`. Purchases and item pages use
  the current location. The Fight Sim and bot hunts use the existing arena zones directly.

## Skills, supplies, Slayer and quests

- Fishing, Cooking and rations are `rules/supplies.ts`; Slayer is `rules/slayer.ts`; side quests are
  `rules/errands.ts` (the story quest stays in `rules/quests.ts`); enchanting is `rules/enchant.ts`. Mining and
  Smithing are in `rules/trades.ts`. All their save fields are optional.
- The forge queue is `shade.forge`, an array of `ForgeOrder`s (`type`, `tier`, `qty`, `made`, `cost` and `ms` per piece, `nextAt` for the piece in hand). `forgeWork()` runs from `advance()` beside `gather()`, so it works online and through `catchUp`. Scrap is paid at the order, so it never competes with mining for Pack space. `forgeSlots()` is 1, or 2 once the `second-anvil` side quest (`afterDays` in `errands.ts`, read from `lastSeen - created`) is done. The pacing tool places orders the same way and models whichever slot count the shade has. `queueForge()` also records the optional `shade.lastOrder` (`type`, `tier`), which `forgeDefault()` reads once when the anvil's form opens; it is ignored if the metal is above the smith's rank.
- New shades set the optional `apprenticeship` flag. `rules/skillUnlocks.ts` reads Mining access from
  the first Crossing chapter and the other trade unlocks from apprenticeship IDs in `shade.quests`.
  Older saves without the flag keep open trades. Magic remains a combat stat, and Enchanting still
  needs The Lantern Rite.
- Mining and Fishing deposit items and XP directly into the Pack while active. `rules/gathering.ts`
  advances both jobs alongside hunt kills. A full Pack pauses the job, and older carts and creels
  retain their accumulated haul. Mining seams (`rules/ores.ts`) award the same numbered
  `scrap.<tier>` stacks that hunts drop.
  Smithing folds those materials into gear directly. Reinforcement uses a single action with the
  previous successful timing bonuses built in.
- Rations and the Slayer task change idle odds only, so call `shadeHunt()` for the player; `huntInfo()` alone is for
  bots and plain comparisons. Neither affects arena bouts. `startHunt()` eats the food and `advance()` counts the task.
- A quest or Slayer weapon has `base` in `rules/gear.ts`: it uses that arena weapon's timing and moves, and
  `rules/build.ts` turns its extra damage into power. The renderer uses `weaponLook` and `reserveLook`
  for their distinct art. The Tollkeeper and four Slayer quarry use `enemyLook` for their bodies.
  These names affect the renderer and sprite cache only.
- An enchantment is the last part of a weapon key: `sword@3+2~ember`.
- Named uniques: their numbers are ordinary `rules/gear.ts` entries (weapons with `base`, helms with
  `unique: true`, and `relics`, keyed `relic.<id>` and parsed as charms with a `relic` def).
  `rules/uniques.ts` is pure data: rarity, lore and source for each, `uniqueDrops()` for
  `dropTable()`, and `rarityOf()` and `rarestMissing()` for the UI. `rules/masterworks.ts` crafts four of them in one action.
  A unique weapon's arena look is `questGear[type]` in `sprites-weapons.js`; a unique helm is `hats[type]` in `sprites-hats.js`.
  The hundred inventory paintings added on 2026-12-11 use SVG rendered to `ui/art/items/<type>.jpg`
  by `tools/item-art.mjs` (headless Chrome and `sips`). `ItemView` prefers `*-2.5d.jpg` paintings
  where present and keeps their original colors at the unique's own metal. `tests/uniques.test.ts`
  checks each has a source, art and an arena drawing.
- Signature effects (`rules/signatures.ts`): each unique weapon type has a `sim` half and a `hunt` half.
  `combatant()` sets `Combatant.sig` from the held weapon and `swing()`/`huntInfo()` apply it (`executeMul`
  for the Headsman). `fighterFrom()` puts the `sim` half in `stats.sig` and the secondary's in
  `stats.reserve.sig`; `sim-damage.js` reads `(hit.rating || rating(f)).sig`, so it follows the weapon in hand and
  works only in rated bouts. `sigPower()` changes a blow before armor, `sigOnHit()` acts after it lands, and
  `stepDots()` ticks bleeds and burns (`f.dots`). The sim emits `signature` events (`who` is the wielder,
  `target` the foe; the renderer draws `signatureEffect()` by `kind`) and `dot` ticks; announcements that
  change a blow go out after its `hit` event so the name reads above the number. Deaths from either go
  through `slay()`. `tools/signatures.ts` measures both halves and `tests/signatures.test.ts` pins them.
  `rules/signatureDemo.ts` stages each for its item page; `ui/TechniqueDemo.tsx` `ArenaClip` plays it.
  With `?still` in the URL (before the `#`) every clip renders the moment 0.18 s after its effect
  synchronously, freezes and sets `data-frozen` on its host, for comparing the art across weapons.
- Enemies with `slayer` set are skipped by bots.
- Boons (`rules/boons.ts`): `withBoons(slots, seed)` adds `entry.boon` per side, drawn from the bout's seed. Gloam
  attacks, raids (`raid.ts`), Gloam practice bouts (`odds.ts`) and Pit cards (`pit.ts`) call it before the bout, so the
  stored or shown slots replay with the same boons. `createFighter` in `sim-fighter.js` reads `kit.boon`; the sim, announces it with a `boon`
  event at creation and applies it in `strike()` (`boonOnHit`), `startDash()` and the fighter's start. A lineup without
  boons is unchanged, so the Fight Sim hash holds. Watch and the Pit card name them with `boonsOf()`.

## Determinism

- Rules use seeded randomness (`rules/rng.ts`): `shade.rng` carries farm state, and Pit, PK and raid
  bouts hash a seed from the save, so reloading doesn't reroll them.
- Bots are not stored. All 240 are derived from the save's `seed` and `created`, and their level at
  any time is computed. Only what happened between you and them is saved.
- Hunt and Highscores show the bots as of the start of the current ten seconds and share one copy of their rows
  (`ui/Board.tsx`), so those rows are never changed in place. Your own row is read live.
- A replay is `lineup + seed + map` run again. Stored raids keep the result too, but **an engine
  change can make an old raid replay disagree with its recorded result** (signature effects did, for a
  shade holding a unique weapon). Open Pit wagers regenerate
  their fights. The one-point migration refunds stakes because it changes how the fighters are drawn.
- `Math.random` is fine in the `render*.js` files and `main.js`, never in the sim files or `rules/`.
- Cross-browser floating-point differences are not handled (plan §14.3). It matters only once results
  are shared between devices.

## Things that must stay in step

| Change | Also change | Guard |
| --- | --- | --- |
| Weapon, shield or armor numbers | `engine/data.js` and `rules/gear.ts` | `rules.test.ts`: "gear numbers match the arena engine" |
| Hit chance | `rules/combat.ts` and `engine/sim-core.js` (`hitChance`) | `fight.test.ts` |
| Enemy spellbooks | `rules/build.ts` and `engine/data.js` | `fight.test.ts` |
| A new weapon | also `techniques` in `data.js`, `altRules` in `sim-decisions.js`, drawing in `sprites-gear.js` or `sprites-weapons.js` | none |
| Mechanics, progression, quests, stages, enemies | `ui/Encyclopedia.tsx`, including the tutorial `lessons`; Workshop articles in `ui/workshop/guide.ts` | `workshop-guide.test.ts` pins article order |
| An enemy, or how `build.ts` dresses one | `tools/contact-sheet-data.js`: `node tools/contact-sheet-data.ts` in `idle/` | `contact-sheet.test.ts` |
| A unique weapon | an entry in `rules/signatures.ts` | `signatures.test.ts`: every unique weapon has one, inside its band |

**The sim has two modes.** Bouts where fighters have no `stats` block (the Fight Sim) must stay
bit-identical: `sim-identity.test.ts` hashes 100 of them. Gate RPG behavior on `stats`. The hit roll
and rated damage need both sides to have it. The hash does not cover rated bouts. If you change the
unrated sim on purpose, run `node tools/hades-balance.js` and update the hash.

`tools/fight-lab.js` is the balance lab for the sim: `range` prints damage by distance for each weapon, `duel a b` and `matrix` give seeded win rates between weapons, and `charges` compares 1, 2 and 3 dash charges per style. `tests/fight-lab.test.ts` pins the range bands and the dash rules. A spear, trident, tide lance or rapier has three grip distances. In `render-fighters.js`, `reachLook` follows the nearest living opponent in front during guard, movement and windup. A small margin at each boundary keeps the grip steady. At contact `thrustReach` uses the struck opponent when available and remembers the extension for that action. The sprite cache distinguishes the grip for idle and running frames and the thrust shape for attacks. Both body painters use the rig’s `weaponOrigin` for the shaft, while the rapier changes its angle and arm extension. Weapons carry `range: 'long' | 'short'` and, for long thrusts, `lunge` (the step forward, `lungeStep` in `sim-actions.js`) in `data.js`; the bands themselves are in `rangeBand` in `sim-actions.js`. `idle/tools/arena-balance.ts` asks the same weapon question the way the game plays it: rated level-30 sample shades built by `build.ts` on the path that fits the weapon (Blade, Bow or Staff), differing only in the weapon; a staff is named with its spellbook (`staff:frost`). `node tools/arena-balance.ts [bouts] [level] [melee|ranged|all|weapon ...]` in `idle/` prints each one's average win rate, worst and best matchup and bout length. `tests/arena-balance.test.ts` keeps every weapon and spellbook between 30% and 70%, the spread under 9 points and bouts under 30 s. The sim's melee and ranged `damage` in `data.js` is tuned against it and so differs from `gear.ts`, which the idle hunt and shop use. Rated fighters read only `READ_SHOT` (40%) of incoming shots in `juke` in `sim-decisions.js`, and the Fight Sim's unrated champions `READ_UNRATED` (70%), checked by `node tools/fight-lab.js shooters` (each ranged weapon against every blade, and the archer mirror's length). A lineup entry's `charges` sets a fighter's dashes (`milestones.ts` `dashCharges` and `build.ts` `enemyCharges`); an entry without it keeps its move's 2.

## Fight capture tool

`idle/tools/fight-capture.ts` plays a Fight Sim bout in headless Chrome and saves a picture and a strip of consecutive frames round a fight event, at 1280 × 900 and 375 × 812. In `idle/`:

```bash
node tools/fight-capture.ts --seed 7 --list
node tools/fight-capture.ts --seed 7 --event "second heavy hit" --red main=maul --out <folder>
node tools/fight-capture.ts --help
```

- **Same command, same files.** `freezeClock` in `tools/capture/stage.ts` runs before the page's scripts and replaces `Math.random`, `performance.now`, `Date.now`, `setTimeout` and `requestAnimationFrame`, and CSS motion follows the same clock. Each frame is a 60th of a second played by the page's own loop, so hit-stop and slow motion are in the strip. If a new engine script takes time or chance from anywhere else, freeze that too.
- A first run without painting finds the event; each view then gets a run of its own, which must hear the same events or the tool fails. It also exits 1 if the page logs an error.
- `--gpu` is about three times faster but not the same to the last pixel. Use the default for before and after pictures. `--public <folder>` shows another checkout's `idle/public`, for a "before" once the code has changed.
- It uses `window.hadesTest`, `HadesRender.onEvent`, `draw` and `screen`, and the ids `play`, `arena` and `loadouts` in `fight.html`; `tests/fight-capture.test.ts` checks they are there. It needs Google Chrome, or `CHROME_PATH`; the tests need neither. Chrome is driven through a pipe, so it quits with the tool.

## Pacing tool

`idle/tools/pacing.js` runs 26 scripted players (a casual or hyperactive blade, archer, mage, tank, one-stat and two-stat builds, miner-and-smith only, fisher only, a player who returns every 30 days, a weekend-only player, bare-handed AFK, reckless) through 90 idle days on the real rules, with no sim bouts. `node tools/pacing.js` in `idle/` prints each one's level at day 7, 30 and 90, obols, kills, trade ranks, falls and when it reached levels 25, 50 and 100. `--profile <text>` shows one profile week by week, `--days` shortens the run and `--crafts` sets how many pieces a smith forges per visit (12). Run it before and after a change to XP, hunt, shop or trade numbers. It skips the Gloam, the Pit and Slayer. It assumes the Tollkeeper duel is won at the profile's `duelCL` and a chapter boss once the profile hunts enemies of the boss's level, and it keeps a delivery's scrap when selling. `tests/pacing.test.ts` keeps it working.

## Build, offline and deploy

- `npm run build` writes `dist/`. A plugin in `vite.config.ts` generates `sw.js`, which precaches
  every built and `public/` file of the game. Hashed assets are cache-first; everything else is network-first.
  The Blender experiments (`sprites/`, their pages and the scripts only they load; `EXPERIMENT` in that file) stay
  out of it, so no player downloads them, and the worker does not touch their requests. `tests/offline.test.ts`
  fails when a page is on neither side.
  The worker registers only in production builds.
- The start screen's changelog comes from the repository's `CHANGELOG.md`: a plugin in `vite.config.ts`
  reads it at build time (`virtual:changelog`, parsed by `rules/changelog.ts`), so only entries with a
  timestamped `###` heading are shown. Its oldest notes, never shown, are in [changelog-older.md](changelog-older.md),
  so that it stays under the limit of 1,000 lines.
- Tests are `node --test` on the TypeScript directly, so imports keep their `.ts` extension and
  TypeScript syntax must be erasable (no enums or parameter properties).
  Local installs enable the [pre-commit hook](../.githooks/pre-commit). It checks staged line
  counts and `GIVEN … WHEN … THEN …` titles, runs the dependency and compiler checks, then
  runs the suite on the staged checkout. [Changed code needs 100% coverage](architecture-guidelines.md#coverage-of-changed-code).
  The [strict TypeScript rollout](architecture-plan.md#typescript-rollout) tracks legacy errors by file and code.
  The app
  passes the loader's simulation directly to `SimApi`, `CatacombSim` and `DemoSim` consumers.
  TypeScript checks compatibility and `tests/fight.test.ts` exercises the plain JS implementation.
- Pages is built by `.github/workflows/pages.yml`, which checks out **`main`** for `/idle/`. A push to `main`
  deploys. The same file on `swords-and-sandals` and the 2D art branch publishes the other parts of the site,
  so keep the three copies identical. To redeploy without a push:

```bash
gh workflow run pages.yml --ref main
```
