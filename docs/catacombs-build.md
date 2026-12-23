# The Catacombs: build guide

For Claude Sonnet (`claude-sonnet-5-6`), one stage per session. The design is in
[catacombs.md](catacombs.md). Read this whole file before you start.

## Status

**Update this block at the end of every session. It is the only place the next agent looks.**

| Stage | State | Commit | Notes |
| --- | --- | --- | --- |
| C1 Creatures drawn | done | `8156f7a` | Three creatures, the boss and the elite look are in Sprite Preview. See the notes below |
| C2 Packs in the sim | done | `2c6429b` | `fight.html?preset=pack&seed=7` plays to a Cassian win. See the notes below |
| C3 Run rules and balance tool | done | `23e9bb7` | `node tools/catacombs.ts` plays whole runs. No screen uses the rules yet. See the notes below |
| C4 Playable practice mode | done | see `issues/002` | `#catacombs` plays whole runs. See the notes below |
| C5 Spectacle and boss | done, iPhone reading still to take | see `issues/003` | Fights are staged and the boss is introduced. See the notes below |
| C6c Gate Hound spells | done | see `issues/087` | Dread Howl, Three-Head Fire and Gate Leap. See the notes below |
| C6 Room pool | done | see `issues/004` | Seven floors a setting, mirrored and dressed. See the notes below |
| C6a Doors on the map | done | see `issues/088` | Doors and stair on the fight floor, no card screen. See the notes below |
| C6b Traps | done | see `issues/089` | Five traps that hurt both sides. See the notes below |
| C6d Bosses of II and III | done | see `issues/090` | The Bellows Keeper and the Pale Warden. See the notes below |
| C7 Lanternfall: Energy and rewards | done | see `issues/005` | The `#grind/catacombs` tab pays. See the notes below |
| C8 Playtest and tune | done | see `issues/006` | Finished. See the notes below |

**Next:** nothing; the stages are finished. Step 9's iPhone frame rate is still to be read.

**From C8:**

- Melee easing below level 30 went from 0.8 to 0.9 and Grave Mending from 5/8/12% to 8/12/17%. Figures are in
  `catacombs.md`. Whether a run is worth its Energy waits for the user in `issues/100`.
- `tools/catacombs.ts --boon=<id>` weighs one boon, and `tally()` takes any champion.
- Play-through was partial: four dungeon I runs through the screens (mostly skipped) and a few watched rooms of
  I and III, not five of each. Seen: on a portrait phone the door details run off the screen and the camera
  pulls far out (both queued); room 1 of dungeon I is over in seconds and can't hurt.
- The prototype folder is deleted; steps in C1 that mention it are history.

**From C7:**

- `rules/delve.ts` is the save side, `rules/energy.ts` the shared Energy, `ui/catacombs/Lanternfall.tsx` the tab.
  `tests/delve.test.ts` covers them.
- XP was cut from 40 / 60 / 80% of a level to 2 / 3 / 4% to hold level 50 within 10% of idle play (averaged over
  eight pacing seeds; single seeds swing by two days). That is far under what the same Energy pays in the Gloam, which `pacing.js` skips.
  C8 should decide whether runs are worth taking. Over 90 days they still add up: see `mechanics.md`.
- The daily Energy bonus is still claimed only by visiting the Gloam.
- No 7th shortcut was added to the start screen: the grid holds six.
- A room left mid-fight is resolved when the Catacombs tab is next opened, not on loading the game.
- Not tried on a phone or with a screen reader.

**From C6d:**

- The kits are `bellows-keeper` and `pale-warden` in `data.js`, their spells `keeperSpells` and `wardenSpells`;
  phases and per-style `aid` are `BOSSES` in `rules/catacombs.ts`. `tests/boss-rooms.test.ts` covers them.
- Balance and boss fight lengths are in `catacombs.md`; a few figures sit just outside. Left for C8.
- The design's "Gate Hound fire leaves burning floor after Unchained" is still not built. `addPool()` in `sim.js`
  is what it would use.
- A weapon key that matches a Fight Sim weapon silently replaces it (`hide()`); `sim-identity.test.ts` catches it.

**From C6b:**

- Traps are `TRAPS` in `rules/catacombs.ts`, run by `stepTraps()` in `sim.js`, drawn under "Catacomb traps" in
  `render.js`. `tests/catacombs-traps.test.ts` covers them; over 500 rooms the champion escapes 84%.
- C6d's burning pools can be traps pushed onto `duel.traps` during the bout (`setTrap()`, a `timer` trigger), and
  the design's "fire leaves burning floor after Unchained" is still not built.
- A trap's `rest` is also the gap between a timed trap's strikes. A spike plate only fires when stepped on, so some
  rooms never see it go off.
- III is a few points harder for blades and bows with bolts (table in `catacombs.md`).

**From C6a:**

- `ui/catacombs/CatacombFight.tsx` is now the whole room (fight, boon, doors), one instance a room; `Doors.tsx` is
  the resting loop, the buttons and the strip. The doors are drawn in `render.js` ("Catacomb doors").
- Doors stand on `doorSpots` and the stair at (0, 0.8 × b). C6b's `trapSpots` must stay clear of both.
- The champion still walks in from the left of the next room, not out of a door.
- The in-app browser pane pauses animation frames between screenshots, so a black arena in the first shot after
  loading is the pane, not the game.
- Not tried on a phone or with a screen reader.

**From C6:**

- Rooms are in `data.js` after the creatures; `doorSpots` has three clear places on the far side of every room, and
  `trapSpots` up to four. The arena floors have them too.
- The font's basin is painted (`dress.kind` `font`) but no screen shows it yet: C6a makes the font a room. Its
  `Door.layout` is the setting's arena, and a central wall or colonnade would cover the basin.
- The elite and hoard dressing follows the room's kind; the boss has its own `<theme>-gate` floor.
- `?map=temple-hall` (or any room) works on `fight.html`; `tools/rooms.html` shows them all and
  `node tools/rooms.ts` looks for stuck fighters (100 bouts a room: no timeouts, longest quiet 14 s).
- `catacombs-balance.test.ts` and `catacombs-rooms.test.ts` are the slow tests.
- Doors to the same room share one floor, so C6a's sign is the only thing that tells them apart.

**From C6c:**

- Spells live in `gateSpells` in `data.js`; warnings, `heed()` and fear in `sim.js`. C6b should push traps onto
  `duel.warnings` with `team: null` and no `action`, and relax `stepWarnings()` for them (it looks up `w.who`).
- The design's "fire leaves burning floor after Unchained" is not built. It needs C6b's trap state.
- Boss life is now 3.4× and damage 0.53× (was 2.1 and 0.75), and staff aid 1.05 (was 0.96).
- Against a blade the boss mostly howls: fire and the leap need the champion 3 units away.
- The `?preset=pack` champion now has 1100 life, so seed 7 is still a Cassian win.

**From C5:**

- Watched one run of each dungeon at level 30. The three dullest things, now fixed: the long walk together at the start
  of a room (1.8× until the first blow), words like ABSORBED piling up (said once), and the champion's life bar over
  their head repeating the fixed one (removed in the catacombs).
- Still dull, for C6 and C8: every room of a dungeon looks alike, III's 14 rooms take about 4 minutes, and a portrait
  phone zooms far out while the two sides are still apart.
- Headless desktop Chrome held 60 fps (two samples of 56) at 1–2 ms a frame on `?preset=pack`, cold and warm. The
  pack preset bakes past the 1,400-frame cache (about 1,700 in a bout), which may cost more on a phone.
- `CatacombFight` and `RunView` take `canSkip` (default true). C7 should pass false until the dungeon is cleared.

**From C4:**

- `useBout()` in `FightView.tsx` is the shared frame loop; `speed` and `skip` work, but `CatacombFight` passes
  neither yet (C5 step 8).
- The renderer still stacks creature bars and dash pips far above their owners, gives creatures the blue ring,
  and in III the camera sits far out on a phone because it frames the dead too. Rooms cut straight to the next
  screen.
- Varro's gladius is scaled to a sword's damage in `practiceChampion()`; the arena's own gladius (11) made III
  12% for him.
- A second `npm run preview` of this checkout needs `npx vite preview --port 8171 --bypass-lock`.

**From C3:**

- A run starts at `room: 0` in phase `doors`, so the first screen can be its doors (all fights). `enterDoor()` on a
  font heals and stays in `doors`. A run's `maxHp` is the champion's `entry.stats.hp`; pass `practice: true` as
  the fifth argument of `startRun()`.
- The bout on screen must be `roomBattle(run, champion)` with its `waves`, `seed` and `map`, stepped at 1/60 s.
  `finishRoom()` then runs it again without drawing and records the result, so call it when the watched bout
  ends (or on Skip).
- `sampleShade()`'s blade carries a sword and round shield, not the gladius C4 step 3 names for Varro. The
  balance was tuned on the path gear; if you change a champion's gear, rerun the tool.
- Balance at levels 10–90 is in `catacombs.md`. Numbers to doubt: a bow takes 1.3× creature damage, and III
  moves ten points on a few percent. Fights are short of the design: rooms 13–17 s, the boss 24–33 s at
  level 30. Left for C5 and C8.
- The elite trait Frenzied is a boss phase above full life, so it emits a `phase` event named `Frenzied` when
  the elite arrives. The C5 renderer must expect `phase` from elites.
- The 45 s damage ramp was left as it is; no engine file changed in C3.
- `catacombs-balance.test.ts` adds about 35 s to `npm test`.
- Another session may hold port 8164. The `ash-preview-badges` entry in `.claude/launch.json` starts a second
  preview.

**From C2** (the pack preset only, not runs):

- `wave` in a phase counts from 1 (`options.waves[wave - 1]`). A `thin` wave waits for a lone enemy to die.
- Size is collision only, and `elite` is only the look: `roomBattle()` sets both, and the elite's life.
- The pack preset is not balanced: its champion has 520 life and two blessings.
- For C5: creatures still show the team ring and dash pips, nothing draws `spawn` or `phase`, the camera keeps
  dead creatures in frame, and the preset filled the sprite cache (1400 kept, 1639 baked in one bout).

**From C1:**

- A creature is drawn when the fighter's `kit` has `monster: '<key>'`, and as an elite with `kit.elite`. The C2 kits need
  the first, and an entry's `elite` has to reach `f.kit`. The keys match the kit names in C2.
- Elites are baked 1.35× larger and the boss 1.85×. `f.size` is for collisions, shadows and labels; don't scale the
  sprite by it too.
- `Sprites.get()` drops the attack shape for creatures, so the boss's Howl (`spin`) shows the bite pose while `drawFighter()`
  turns the body a full circle. C5 needs a howl pose: pass the shape through, add it to the creature's arguments,
  and skip the turn for creatures.
- The run cycle uses the champion's stride length. Check in C2 whether the slow brute's feet slide.
- Not measured: baking speed on a phone. In desktop Chrome a frame took about 1.7 ms at 40 px a unit.
- `tools/sprites.html?monster=…&elite` shows every pose on one sheet. After changing a creature, look there for cut-off edges.

## Prompt for the next agent

Give this to the user, ready to paste, whenever you stop. Rewrite the bracketed parts.

> Continue building the Catacombs in `/Users/anemeth/Documents/ChatGPT/gladiator 3d manager` on branch
> `claude/idle-rpg-6210f4`. Read `AGENTS.md`, `docs/architecture.md`, `docs/catacombs.md` and
> `docs/catacombs-build.md` in full, then do **stage C4** from the build guide and nothing beyond it.
> **State: C3 is done in `23e9bb7`. The run rules are in `rules/catacombs.ts`, balanced and tested; no screen
> uses them yet. C4 is the first playable version, so deploy it. Read the C1, C2 and C3 notes under Status.**
> Follow the rules in the build guide. When the stage is done, or when about 70% of your context is
> used, follow "Handing over" in the build guide and give me the prompt for the next agent.

## Handing over

Do this when the stage is finished **or** when about 70% of your context is used, whichever is first.
Don't start another stage to use up the rest.

1. Get to a working state. Finish the step you are on, or take it out. Never commit something broken.
2. Run the checks below, commit, push and deploy.
3. Update **Status**: state, commit hash, and what the next agent can't see from the code, such as a
   number you doubt, a trap you hit, or a step you left out.
4. Rewrite the bracketed parts of the prompt above. Mid-stage, name the exact step: "C4 from step 5;
   steps 1–4 are in `abc1234`".
5. Commit those edits, then give the user the finished prompt as your last message, along with the
   commit hash and what to try.

If your context was summarized partway through, reread this file before doing anything else.

## Rules for every stage

- **Checks:** in `idle/`, `npm test`, `npm run typecheck` and `npm run build`. Then play it with
  `npm run preview` (port 8164) at 375 px and at desktop width, and look for console errors, clipped
  text and sideways scrolling (`scrollWidth === clientWidth`). Look at a screenshot; don't only read the DOM.
- **Commit** each working step. Stage only your own files: other sessions use this checkout. Leave
  `.claude/`, `work/` and `Sun-and-Tide.mp4` alone.
- **Docs in the same commit:** `CHANGELOG.md` (what a player sees), `docs/mechanics.md` (numbers) and
  `docs/architecture.md` (structure).
- **Deploy** from C4 on: push, run `gh workflow run pages.yml --ref swords-and-sandals`, wait for it,
  and check that `/idle/` serves the new build. C1–C3 only need a push.
- **Don't change the Fight Sim.** `tests/sim-identity.test.ts` must pass with its hash untouched. If it
  fails, your change leaked: gate it. Never re-pin the hash for this feature.
- `src/rules/` never imports the engine. No `Math.random` in `sim.js` or `rules/`.
- Numbers live in one table each: creatures in `data.js`, everything else in `rules/catacombs.ts`.

## Traps already found

1. **Adding to `weapons`, `kits` or `maps` breaks things.** `sim-identity.test.ts` picks from
   `Object.keys(kits)` and `Object.keys(maps)`, so a new key changes its hash. The Fight Sim menus,
   shuffle and auto-rematch, `rules.test.ts`, `skills.test.ts`, `fight-lab.test.ts` and `tools/` list
   `weapons` or `maps` too. Add creature kits, natural weapons and rooms as **non-enumerable**
   properties: every lookup by key works and every listing skips them.

   ```js
   const hide = (table, extra) => { for (const [k, v] of Object.entries(extra)) Object.defineProperty(table, k, { value: v }); };
   ```

2. **`slay()` ends the bout** when no enemy is alive. With a wave still to come it must not.
3. **`other()` returns `foes[0]` without checking** when there is exactly one foe, even a dead one. Test
   a wave arriving after a single enemy has died.
4. **A fighter holds one `boon`** and `boonOnHit()` reads one key. A run needs several.
5. **`FightView` assumes a fixed lineup.** Its bars are built from `slots`, so creatures that arrive later
   have none. C4 gives the mode its own view and HUD.
6. **The renderer repaints all scenery when the map changes.** Do it behind the door transition.
7. **`game.act()` can't delete a top-level field.** Set `shade.delve = null` to end a run.

---

## C1 · Creatures drawn

**Outcome:** Sprite Preview shows three creatures and the boss in the game's style.

1. Apply `docs/catacombs/prototype/engine.patch` (`git apply`). It adds a `monsters` table and shared
   `brushes` to `sprites.js`, and passes `monster` through `specOf` in `render.js`. If the engine has
   moved on, make the same edits by hand.
2. Copy `prototype/monsters.js` to `idle/public/engine/monsters.js`. Load it right after `sprites` in
   `loadHades()` (`FightView.tsx`), `fight.html` and `sprite-preview.html`. Vite and the service worker
   pick up files in `public/` without any setup.
3. Draw `tomb-brute`: a hunched body about 1.35× a champion's height, arms to the ground, shoulders and
   back made of cracked grave slabs, a small sunken head, and a green lantern behind ribs in the chest.
   Follow the structure of `hound()`: `space()`, `painter()`, parts with depth, `shine()` for light. It
   needs all of these poses: `idle`, `run`, `windup` (both fists overhead), `active` (fists on the
   ground), `recover`, `hurt`, `stun`, `dash`, `brace` and `dead`.
4. Fix what the prototype gets wrong: a wisp seen from behind is a blank ball (add cracks and more
   flame), and the boss's outer heads merge when it faces the camera.
5. Add an elite look: `spec.elite` gives a gold rim and a small burning crown. Add it to the cache key.
6. Add a creature picker to Sprite Preview: every creature, 8 facings, all poses, with the murmillo
   beside it for size.

**Done when:** every creature reads as itself at 390 px from the front, side and back, and the poses are
clearly different. Compare with `docs/catacombs/creatures.jpg`. The user asked for good-looking
monsters, so spend your effort here, and look at a screenshot after every change.

## C2 · Packs in the sim

**Outcome:** `fight.html?preset=pack&seed=7` plays one champion against waves of creatures.

1. **Natural weapons** in `data.js`, non-enumerable. Starting values:

   | Key | Shape | Reach | Damage | Windup / recover | Notes |
   | --- | --- | --- | --- | --- | --- |
   | `fangs` | thrust | 1.55 | 10 | .30 / .45 | `lunge: .25` |
   | `spit` | bolt, ranged | 7.5 | 12 | .60 / .60 | speed 8, slow enough to see and dodge |
   | `fists` | slam | 1.6, radius 1.4 | 26 | .85 / .75 | heavy |
   | `maw` | arc | 2.3, spread 1.7 | 24 | .55 / .60 | heavy; `alt`: Howl, a `spin` with `push: 1.8`, used when crowded |

   Copy the remaining fields (energy, stance, block) from sica, sling, maul and greatsword. Give each a
   name: the renderer and the log use it.
2. **Creature kits**, non-enumerable: `ash-hound` (speed 4.4), `grave-wisp` (3.0), `tomb-brute` (2.5) and
   `gate-hound` (3.4). Main weapon and reserve are the same natural weapon, so they never swap. One
   dash for the hound, none for the others.
3. **Size.** `size` on an entry (default 1) sets `f.size`. Use `radius * f.size` for the target's pad in
   `covers()`, projectile hits, `separate()` and `constrain()`. With size 1 the arithmetic must give
   exactly the old results.
4. **Carried life.** `startHp` on an entry sets `hp` and leaves `maxHP` alone.
5. **Waves.** `createBattle(lineup, seed, map, options)` with
   `options.waves: [{ slots, when: 'thin' | 'phase' }]`. In `step()`, after `stepDots()`, a `thin` wave
   enters when at most one enemy is alive. New fighters are appended, so indexes never change. Place
   them on the floor at least 3 units from the champion and clear of obstacles, using `duel.random()`.
   They can't act or be hit for 0.5 s. Emit `spawn`. Hold back the win in `slay()` while a wave is left.
6. **Blessings.** `entry.blessings: { ember: { burnShare: .6 }, … }` holds several boons with their own
   numbers. Make `boonOnHit()`, `startDash()`, `strike()` (Red Fury) and `createFighter()` (ward, swift)
   loop over them, falling back to the numbers in `boons`. An entry with the old single `boon` must
   behave exactly as before.
7. **Boss phases.** `entry.phases: [{ below: .6, name: 'The Pack Answers', wave: 1 }, { below: .3,
   name: 'Unchained', haste: 1.25 }]`. Each fires once and emits `phase`. One huge hit may cross both.
8. **Tests** (`tests/packs.test.ts`): the same seed gives the same bout; a wave arrives after a lone
   enemy dies; no early winner; nothing spawns inside an obstacle on any map; `startHp` is kept; two
   blessings both work; phases fire once; the champion dying ends the bout with waves left.
9. Add the `pack` preset to `main.js`, and add new cards to its HUD on `spawn`.

**Done when:** the tests and the untouched identity hash pass, and the preset plays to the end.

This stage changes combat logic. `AGENTS.md` allows one read-only subagent for that: give it the diff and
ask "can any of this change a bout that has no waves, blessings, size, startHp or phases?"

## C3 · Run rules and balance tool

**Outcome:** a whole run can be played from code, and the clear rates are in their target bands.

1. `src/rules/catacombs.ts`, pure and seeded:

   ```ts
   export type RoomKind = 'fight' | 'elite' | 'font' | 'hoard' | 'boss';
   export interface Door { kind: RoomKind; creatures: string[]; layout: string }
   export interface Run {
     v: 1; dungeon: DungeonId; seed: number; level: number; length: number;
     room: number;                       // the room you are in, from 1
     phase: 'doors' | 'fight' | 'boon' | 'over';
     door: Door | null;                  // the room being fought
     hp: number; maxHp: number;          // carried between rooms
     boons: { id: BoonId; rank: 0 | 1 | 2 }[];
     dry: number;                        // rooms since the last boon
     xp: number; gold: number;           // banked so far
     end?: 'cleared' | 'fell' | 'left';
   }
   startRun(dungeon, level, maxHp, seed): Run
   doorsFor(run): Door[]
   enterDoor(run, i): string | null
   roomBattle(run, champion): { slots, waves, seed, map }
   finishRoom(run, champion, sim): RoomResult   // runs the bout itself, as pit.ts settle() does
   boonOffers(run): BoonOffer[]
   takeBoon(run, i): string | null
   leave(run): void
   ```

2. Draw every roll from `hash(\`${run.seed}:${room}:${what}\`)`, never from a stored generator. Then the
   doors for a room are the same however often the page asks.
3. Boons that work in the rules change the champion's or creatures' `stats` in `roomBattle()`. The others
   become `blessings`. Long Breath raises `maxHp` and `hp` together.
4. `tests/catacombs.test.ts`, over 500 seeds a dungeon: the length is in range; 1–3 doors; the first room
   is a fight; the boss is last, behind a font; every limit in the design's room table holds; the three
   offers differ; no Epic boon is offered again; `finishRoom()` gives the same result twice.
5. `idle/tools/catacombs.ts`: clear rate, share of runs reaching the boss, seconds a room, minutes a run
   and boons a run, for each path and dungeon. Take a level and a run count, and choose doors with a
   simple policy (a font under 50% life, otherwise the most rewarding). Accept one path so three can run
   at once, and keep a full run under a minute.
6. Tune to the targets in the design at levels 10, 30, 60 and 90. Start from the numbers there. Change
   enemy damage first, then the aid for blades and bows, then the dungeon scale. Use 200 runs before
   believing a difference under 10 points.
7. Add `tests/catacombs-balance.test.ts` with wide bands (±15 points on the targets, few runs) so later
   engine changes can't break the mode unnoticed.

**Done when:** all three paths are in the bands, I is easier than II and II easier than III. Write the
final numbers into `catacombs.md`.

## C4 · Playable practice mode

**Outcome:** the user opens the home page, taps Catacombs, picks a champion and plays a run to the end.

1. Home page (`App.tsx`): a **Catacombs** card right after Fight Sim, "Pick a champion and see how deep
   they get.", linking to `#catacombs`, with a route for it. The four cards must look right in the
   two-column desktop grid, where the first card spans both columns and three are left.
2. Card art: until a painting exists, bake a scene from the engine (hounds around a champion) to
   `ui/art/guide/catacombs.jpg`.
3. `src/ui/catacombs/Practice.tsx`, the **character selector**: a large live portrait of each champion
   (`FighterPortrait`), name, weapon and one line on how they fight: Varro, Cassian, Livia and "Your
   shade" when `load()` finds a save. Below it, the level and the three dungeons with rooms and
   difficulty, then one **Descend** button. Remember the last choice in its own localStorage key.
4. `Run.tsx`, driven by `run.phase`. Use the same component for Lanternfall later: it takes the run and
   callbacks, and knows nothing about the save.
5. `CatacombFight.tsx`: the bout. Move the frame loop out of `FightView` into a shared hook rather than
   copying it, and check that hunts and the Pit still play. HUD: the champion's life in a fixed bar on
   top with boon icons, "Room 3 of 7", and the kill count.
6. `Doors.tsx`: 1–3 door cards, stacked on a phone and side by side on desktop, with the room type, its
   creatures as small portraits, and what it gives. Also the life bar, the path so far as a row of dots,
   and **Walk out**.
7. `BoonPick.tsx`: three cards with name, rarity color, what it does, and "Common → Rare" on an upgrade.
8. `Result.tsx`: cleared, fallen or left; rooms, kills, time, boons held, and the near-miss line.
   **Descend again** goes straight into a new run with the same choices.
9. Buttons at least 44 px high. All of it works with a keyboard and with reduced motion.

**Done when:** you have played a full win and a loss at 375 px and at desktop width, plus one run with
each champion. Deploy, and tell the user this is the first version to try.

## C5 · Spectacle and boss

**Outcome:** the fights are fun to watch. Work down the list in the design's "Making it fun to watch".

1. Renderer: draw `spawn` (ring, dust, burst) and `phase`. Creatures get no blue ring or dash pips.
2. Creature life bars: thin, close to the body, only once hurt, never stacked far above their owner.
3. Keep the champion visible: always outline them where a creature covers them, and fade a creature in
   front of them as obstacles already do. Scale the shadow, telegraph and labels by `f.size`.
4. Hit stop and slow motion by the design's rules. Limit floating numbers: merge hits on the same target
   within 0.2 s, and shrink those from weak blows.
5. The boss: a 2 s introduction, a wide bar with marks at 60% and 30%, Howl as a visible ring, chains that
   snap at Unchained, and a longer death.
6. Give each of the six engine boons its own clear effect.
7. Door transition: the champion walks out, fade to black, scenery repaints, they walk in. Under 1.2 s.
   Bake the common frames for the next room's creatures during the door screen, a few per frame.
8. Speed control and Skip as designed.
9. Measure: `?fps` on `fight.html?preset=pack`, cold and warm. Ask the user for a reading from their
   iPhone; desktop emulation doesn't count. Target 50 fps or more with six creatures. If it misses, cut
   particles before cutting creatures.

**Done when:** you have watched a full run of each dungeon and noted what was boring. Fix the top three.

## C6c · Gate Hound spells

**Outcome:** the dog attacks from range and can scare the champion. Built first, because the melee-only boss is
the weakest thing in the mode.

1. A creature kit can carry `casts: [...]`, each with a cooldown, a range rule, a windup, a floor warning and an
   effect. The boss picks one that fits the distance, and uses Maw up close. Only kits with `casts` run this
   code, so the identity hash stays.
2. Dread Howl, Three-Head Fire and Gate Leap from the design's boss table. Dread Howl replaces the old Howl.
3. A `feared` state: runs from the boss, can't attack or cast, ends on time, immune for 8 s after. Draw it (mark
   over the head, pale tint).
4. Champions and creatures react to a floor warning: one seeded roll per warning, then walk or dash out. Write
   this as one function, C6b uses it for traps.
5. Each cast needs a pose or effect in `monsters.js` and `render.js`, and a line in Sprite Preview.
6. Tests: each cast fires, fear ends and can't chain, a dash escapes a warning, same seed gives the same bout.
   Rerun the balance tool; aim for a 40–70 s boss fight inside the clear-rate bands.

**Done when:** in a watched fight at level 30 all three spells show, each warning can be read on a phone, and the
champion dodges most of them. This changes combat logic: use the one read-only review `AGENTS.md` allows.

## C6 · Room pool

**Outcome:** rooms in one run look and play differently, as in "Room layouts" in the design.

1. Room templates are non-enumerable entries in `maps`, with `theme: 'temple' | 'forge' | 'garden'`,
   `trapSpots` and `doorSpots`. Make `theme()` in `render.js` use `arena.theme ?? mapKey`. `?map=<room>` on
   `fight.html` then opens any of them.
2. At least 6 templates per setting, using obstacle kinds that exist: open floor, a central wall, a colonnade, a
   narrow hall (smaller `a` and `b`), a ring around a pit, a split floor. Check whether the floor painting
   follows `a` and `b`; if not, keep them at 10.2 × 6.9 and vary the obstacles.
3. `rules/catacombs.ts` draws the template and its mirroring from the run's seed: no repeat until the pool is
   used up, never twice in a row. `Door.layout` carries it.
4. Seeded dressing, painted into the floor once: bones, broken weapons, coffins, candles, chains, and a tint per
   setting. A font has a glowing basin, a hoard urns and coins, the boss room the barred gate with daylight.
5. Test every template and its mirror: spawn and door spots are clear, nobody gets stuck, no bout times out in
   100 seeds. Rerun the balance tool; obstacles favor shooters.

**Done when:** a contact sheet shows no two rooms that look the same, and ten runs never repeat a room back to back.

## C6a · Doors on the map

**Outcome:** you choose the next room by tapping a door in the room you just cleared, as in "Doors on the map".

1. Draw doors in the far wall at the template's `doorSpots`: barred, opening (0.6 s), open, with the sign above.
2. After the last kill and the boon pick, stay on the fight map. The camera frames all doors, on a portrait phone
   too. Place a real button over each door and one over the stair (walk out); at least 44 px.
3. First tap or focus shows creatures and rewards in a strip below; second tap or Enter goes. The champion walks
   to the door and through, then the existing fade.
4. Replace the card screen in `Doors.tsx`; keep its path dots, life bar, boons and sprite warming. The run's
   first doors are shown in an empty stair room. A font is a room you walk into, with its basin and its own doors.
5. Reduced motion: doors are open at once and the champion does not walk.

**Done when:** a whole run is played without the old card screen, at 375 px and desktop width, by tap and by
keyboard.

## C6b · Traps

**Outcome:** the traps in the design's table, hurting both sides and mostly dodged by the champion.

1. Traps come from `duel.traps` (set by `createBattle` options), never from the map alone, so arena bouts without
   them are unchanged. State: idle, warning, striking, resting. Emit an event for each change.
2. Spike plate, falling masonry, flame vent, forge pit edge, bolt launcher. Damage is a share of max life, through
   armor. A trap kill counts as a kill and can end a wave or the bout.
3. Dodging uses C6c's warning reaction: 80% champion, 30% creature. Fighters also avoid ending a plain walk on a
   warning plate.
4. `rules/catacombs.ts` arms spots by seed: none in room 1 or the boss room, at most 2.
5. Draw every state so the warning reads at 390 px, and add traps to the Encyclopedia's Catacombs text.
6. Tests: hurts both sides; a dodge takes no damage; same seed, same bout; no trap without `traps`. Over 500
   rooms the champion escapes 70–90% of warnings. Rerun the balance tool.

**Done when:** a watched run shows a creature knocked or walking into a trap, and the champion dodging one.

## C6d · Bosses of II and III

**Outcome:** the Bellows Keeper and the Pale Warden, each with a melee attack, three spells and two phases.

1. Draw both in `monsters.js` with every pose, in the game's ink style, checked on `tools/sprites.html`.
2. Kits and `casts` from the design's boss table, on C6c's system. Burning pools use C6b's trap state.
3. `DUNGEONS` names its boss; `roomBattle()`, the door sign, the result line and the introduction follow it.
4. Rerun balance at levels 10, 30, 60 and 90; each boss fight 40–70 s. Update the Encyclopedia.

**Done when:** all three bosses can be beaten and lost to, and each feels different in a watched fight.

## C7 · Lanternfall: Energy and rewards

**Outcome:** the real mode. It costs Energy and pays the shade.

1. `shade.delve?: Run | null` and `shade.catacombs?: { cleared: number[]; best: number[]; runs: number }`,
   both optional, so old saves load.
2. `beginDelve(shade, dungeon, now)`: check level and unlocks, spend 2 Energy exactly as
   `resolveAttack()` does (including `energyAt`), and seed from `shade.seed` and the run count. Move the
   Energy code shared with the Gloam into `rules/energy.ts`. A run must not set the Bloodmark.
3. Freeze the champion's build when the run starts, so changing gear halfway does nothing. The idle hunt
   keeps going meanwhile.
4. Save on every step of `run.phase`. On reload, a room that was being fought resolves from its seed and
   the run goes on from there. Closing the tab can't undo a loss.
5. Pay through `gainXp()` and `note()`. A fall halves the obols. Pay once, even if the button is tapped twice.
6. The **Catacombs** tab: Energy and when the next point arrives, the dungeons with locks and best depth,
   and "Resume" for an open run. Add it to `tabs`, the nav drawer, the menu shortcuts if there is room,
   and `rules/seen.ts` for a "!" when Energy is full.
7. The Gloam and the Encyclopedia must say that Energy is shared. Add a Catacombs page to the
   Encyclopedia with rooms, boons, creatures and rewards, and check that the tutorial still matches.
8. Tests: Energy spent once; not enough Energy refused; a reload in every phase; double payment refused;
   old saves; a save code with a run in it; and the daily Energy bonus still working.
9. Run `node tools/pacing.js` before and after with a profile that spends all its Energy here, and write
   down how much faster it levels. If level 50 comes more than 10% sooner, lower the XP.

**Done when:** a run in Lanternfall pays correctly after a win, a fall, a walk-out and a reload.

## C8 · Playtest and tune

1. Play 5 runs per dungeon as a new player would. Note where you got bored, confused or annoyed.
2. Check that every boon gets picked. Use the balance tool to compare runs that favor each one, and fix
   any that win far more or far less than the rest.
3. Rerun balance at levels 10, 30, 60 and 90 with real shade gear as well as `sampleShade()`.
4. Remove the Catacombs row from `ideas.md` and the beast rows from both backlogs. Add what is left from
   "After the MVP" with scores.
5. Delete `docs/catacombs/prototype/` and trim `catacombs.md` to what is still true.
6. Set Status to finished, and tell the user what you would build next.
