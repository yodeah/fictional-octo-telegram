# Showcase plan: a living arena, two new fighters, better old ones

For [showcase.html](../idle/public/showcase.html) only. The game's own arenas, fighters and rules do not change. How the 3D fighters get into the game is a
plan of its own: [game-3d-plan.md](game-3d-plan.md). How the page and the Blender tools work
today is in [architecture.md](architecture.md) ("Sculpted Varro", "The new blows", "The showcase").

## Direction: real-time 3D

The user decided on 2026-12-28: the showcase's fighters are real-time 3D models, and the 2.5D view (pictures baked for eight sides) is dropped as a goal. This goes before
everything below that says otherwise.

- Build, tune and check in 3D only: `showcase.html?view=3d`. Nothing has to work or look right in 2.5D, and nothing waits for it.
- No more picture bakes (`cast.py`). New or changed clips go into the models with `tools/gladiator/live.py`, a few minutes a fighter.
- What stage 6 still lacks, Drusus' new attacks, is made for his model only.
- The baked pictures and the button stay for now, as they are, for devices without WebGL 2. They may fall behind the models. The page still opens in 2.5D unless the address says `view=3d`.
- The lava arena is a painted ground with cut-outs, and stays.
- New fighters are models only. Corvin (`knight`) is the first: no packs, no entry in `cast.json`, but one in `modelled` (`showcase-lineup.js`) and `solid` (`clips.cjs`).

## Custom fighter

The [creator](character-creator-plan.md) opens in the team picker. Name and dress a new gladiator, choose a weapon set and try a move.
The short rag stays on under all four clothing choices. A saved fighter with a weapon can join either team, including against the original
owner of the weapon. Each set uses that fighter's existing moves. Choose one of six skin tones and go bald, cropped, tied back or braided.
The five hair colors follow the style. A helmet hides the hair until it comes off again.

## Stages

In this order. The prompt at the end works through them by itself, and picks up at the first open one whenever it is started again.

| # | Stage | Size | State | Commit |
| --- | --- | --- | --- | --- |
| 1 | Arena picture, with the fighters standing in it | L | done | 8b4832e |
| 2 | Arena alive: lava, fire, crowd, reactions | L | done | 5e33d5c |
| 3 | Astrid, and what every new fighter needs: a woman's body, a cloak, attack lists | L | done | 8e7e0ea, 6261fb5 |
| 4 | Kalypso | M | done | 99990dd |
| 5 | Varro and Brutus: fixes, new attacks, red | L | done | d64f32d, 545cca1 |
| 6 | Drusus and Cassius: fixes, new attacks | L | partly | after 545cca1 |
| 7 | Changing line-ups, balance, download size, phone | M | partly | d64f32d |

**Why this order**

- **The arena sets the light, so it comes first.** The fighters are lit by "a cool light from the river below" (`cel_material` in `studio.py`), made for the drowned
  temple. Over lava it has to be warm. That is baked into every picture, so it must be settled before the next bake.
- **Every old fighter is baked again only once**, with the new light, the fixes and the new attacks together. Never bake one just for a fix.
- **The women come before the old four**, because the attack lists and the wide stance are built for them and then reused.
- **A fresh subagent per stage** keeps each one short. A long chat costs more with every step, and this file carries what the next one needs.
- **Every stage ends live and working,** so the run can stop anywhere and leave something worth seeing.

States: `open`, `in progress`, `done`, `partly` (live, but something is missing: say what under "Handover").

A full bake of one fighter in two colors took 23 to 28 minutes, one color 16 to 24. It costs no tokens, so write the page's code while it runs.

## Pictures from the user

In this worktree, not in git: `work/reference/arena.webp` and `work/reference/astrid-kalypso.webp`. They set the look and the poses. Don't publish them.

## Stage 1 · Arena picture

A round fighting pit of dark cracked stone over a lava lake: worn brass inlays, barred grates, gates and broken pillars at the back, spikes and fire bowls round the
rim, stands with the dead behind.

- New `tools/gladiator/arena.py`, with the cel material, ink and camera of `studio.py` (straight projection: `K` .64 across the floor, `Z` .80 up). It has to match
  `HadesRender`'s painted area (`bounds`, 30 × 20 units, and `beyond`, 30 × 40, for tall phones).
- Two sizes like the fighters: 100 pixels per unit, and 60 for phones. Outside `bounds`, a quarter of that is enough.
- Written files: the picture; a map of where lava and glowing cracks are and which way they flow; cut-outs with a depth for all that a fighter can walk behind.
- A map of its own, added by the page to `HadesData.maps` as it already does with weapon reach: the usual oval (10.2 × 6.9) and nothing standing in the middle. What
  stops a body must be where it is drawn.
- `Render.draw` gets an option for a page's own stage. Without it, the game must draw exactly what it draws today, with a test.
- **Fighters win.** Darker and calmer than the reference: the brightest lava stays outside the ring, the middle of the floor is plain, and red fighters stand out from
  orange. Check in grey, small, and at phone size.
- Settle the new warm light in `cel_material` here, on one pose of each fighter. Until stages 5 and 6 bake it in, tint the old pictures on the page at most.
- Extend the exception in `AGENTS.md` and [arena-look-plan.md](arena-look-plan.md) to this arena.

**Files**, all in `idle/public/sprites/arena/`, written by `arena.py`. Screen units are the renderer's: x right, y down, floor depth times `K`, middle of the pit at 0, 0.

| File | What it is |
| --- | --- |
| `floor.webp`, `floor-small.webp` | `bounds` (30 × 20) at 100 and 60 pixels a unit: everything that stands still, bowls without their flames, stands without the dead |
| `beyond.webp` | `beyond` (30 × 40) at 25 pixels a unit, for tall phones; joins the floor picture without a seam |
| `flames.webp`, `flames-small.webp` | three flames of 40 pictures each, 20 to a row, 144 × 240 pixels a picture (72 × 120); from `flames.py`, not `arena.py` |
| `flow.webp` | lossless, 30 × 40 units at 16 pixels a unit, two halves side by side. Left: red and green are the flow direction (.5 is still), blue a random phase. Right: red is lava, green cracks and grates, blue the light that lava and bowls throw on stone |
| `lava.webp` | 512 × 512, repeats on both axes: bright veins between dark crusts |
| `pieces.webp`, `pieces-small.webp` | cut-outs of all that a fighter can walk behind |
| `arena.json` | `pieces`: `[x, y, w, h, left, top, depth]` (pixels in the large atlas, then screen units, then floor y); `bowls`: `[x, y, size]` in screen units at the flame's foot with its floor depth; `seats`: `[x, y, size, turn]` for the dead; `cracks` and `grates`: `[x, y]` on the floor |

**Done when** a bout runs in the new arena on the live page with a still picture. Save one picture for desktop and one for phone for the final report.

## Stage 2 · Arena alive

- **Two canvases.** Underneath, a WebGL one draws arena, lava and glow in a single pass. On top, today's 2D canvas, clear where the arena shows. That is less work for a
  phone than today's large floor picture in 2D. Without WebGL, the still picture is drawn instead.
- **Lava:** two copies of the texture slide along the flow map and fade into each other, so it never visibly repeats. Half resolution, 30 times a second on phones.
- **Cracks and grates** pulse with it. **Fire bowls, embers, smoke:** capped counts. **Heat shimmer:** desktop only.
- **The dead in the stands:** six to eight kinds with three poses each, about 10 changes a second.
- **Reactions, for looks only:** a hammer slam makes nearby cracks flare and throws embers, blood hisses on a hot grate, a death makes the lava surge and the crowd leap.
  Nobody is hurt by the arena.
- **Steps down** when the page stays under 50 fps for two seconds: smoke and embers, then the crowd, then lava at half the rate, then still lava, then a lower canvas
  resolution. Show the step beside the fps. Never drop fighters, blood or names.

**Done when** all of it runs on the live page, and each step down has been forced once and looks right.

## Stage 3 · Astrid, the shieldmaiden

Axe and round shield (`axe`, `round`). Blond braid, mail, plate shoulders, fur collar, a torn teal cloak with a red edge, fur boots. Her team shows on cloak, skirt and shield.

| Attack | What it looks like | Does to the victim |
| --- | --- | --- |
| Cleave | Axe far behind the head, whole body turns, down through him into a deep knee | rocks; heaviest |
| Backhand chop | Out of the low end of a cleave, back up across the hip | turns; fast |
| Shield hook (the game's own second attack) | The axe's beard catches rim or knee and hauls him in | pulls him toward her |
| Shield bash | Off the back leg, shoulder in the shield, boss first | rocks back |
| Front kick | Past the lowered shield | folds |

Guards, by what comes: **Shield wall** (blades), **Deflect** (thrusts and bolts, shield swept aside), **High brace** (hammer and overhead blows).

Shared work, done here once:

- **A woman's body.** `human.py` can make one from the MakeHuman add-on in `/Users/anemeth/Documents/ChatGPT/mpfb-2.0-b2` (`gender` 0, own shapes). `person.py` loads
  one man today; let each outfit name its body. Strong and athletic, not a slim man.
- **Hair and cloak that move by themselves:** late to start, late to stop, on the principle of `chain.cjs`. Masses go in `weights.cjs`.
- **Attack lists.** The game only starts `attack`, `alt`, `bash` and `kick`. On the page, `crowd` in `showcase.js` already changes an attack as it begins. Turn that into
  a list per fighter: when each attack is used (distance, victim guarding or reeling, what came before), its reach, windup, recovery, damage and stagger. Never the same one three
  times in a row. The sim files stay unchanged.
- **Wide stance:** feet clearly apart from every side, as in the reference.

**The attack contract**, for `tools/gladiator/` and the page alike

- A fighter is named by his folder: `gladius`, `maul`, `flail`, `arbalest`, `axe` (Astrid), `blades` (Kalypso), `knight` (Corvin), `wizard` (Isidor) and `demon` (Azramel).
- Clip names. `axe`: `cleave`, `backhand`, `hook`, `bash`, `kick`. `blades`: `lunge`, `cross`, `hook`, `leap`, `sweep`. New for `gladius`: `rising`, `chop`, `rim`. `maul`: `side`,
  `up`, `jab`. `flail`: `smash`, `bash`, `whirl`. `arbalest`: `dagger`, `backslash`, `shove`, `kick`, `snap`.
  `knight`: `cleave`, `feint`, `sweep`, `double`, `thrust`, `answer`, `thwart`, `withdraw`, `rise`, `whirl` and `pommel` with both hands, `lunge`, `charge` and `kick` with one, and `halfsword` with the left on the blade.
  `wizard`: `fire`, `frost`, `storm`, `siphon`, `sunburst`, `smash`, `sweep`, `jab`, `dagger`, `kick`, and `brace:blink` as he vanishes.
  `demon`: `cleave`, `reap`, `pierce`, `nova`, `fire`, `ambush`, `kick`, and `brace:bats`, `brace:wings` and `brace:veil` for his three ways of being gone.
- Guards are `brace` (against blades) and, where a fighter has them, `brace:deflect` (thrusts, bolts), `brace:high` (hammers, overhead blows), `brace:spin` and `brace:duck`. A guard with a `contact` meets the blow at that moment of its clip.
- `caught:NAME` is what becomes of the blow NAME when a shield stops it, for the 3D models only ([how a block works](architecture.md)). Kalypso (`blades.cjs`) and Corvin (`knight-caught.cjs`) have them.
- The clip sets the time: `contact` is the page's windup, `seconds` its end. A second blow in the same clip has its moment in `again` (seconds).
- Being hit: `hurt:fold`, `hurt:turn`, `hurt:rock` as before, new for everyone `hurt:drag` (hauled forward, stumbling) and `hurt:knee` (driven down on one knee, up again).
  A fighter baked without them shows `hurt:turn` and `hurt:fold`.
- Packs: `stand` (idle, run, dash, every brace), `blows` (his three main attacks), `more` (his other attacks, loaded while the first bout runs, used once there), `struck`.
- The page keeps the lists in `showcase-attacks.js`: for each attack the distance it is drawn for, from how near and far it is used, damage, stagger, what it does to the victim and
  what it likes to follow.

## Stage 4 · Kalypso, blade and dagger

Sword and wavy dagger, no shield (`sword`, `none`). White dreadlocks shaved at one side, tattooed arm, leather and teal top, sashes in red, orange and teal. The lightest and
fastest: always moving, sashes and hair trail behind.

| Attack | What it looks like | Does to the victim |
| --- | --- | --- |
| Lunge and slash (the game's "Lunge") | A long thrust that turns into a pulling cut | folds, then turns |
| Cross cut | Both blades, one after the other, hips lead twice | turns; two small hits |
| Hook and rip | The dagger drags his arm or shield aside, the sword rips through | opens his guard |
| Leap strike | Both feet off the sand, both blades down, lands low | rocks; closes a gap |
| Low sweeping kick | A spin on one hand | drops him to a knee |

Guards: **Crossed guard** and **Spin parry** on the game's `parry`, **Duck guard** on `dodge`. The game lets her parry only light melee blows (`PARRY`, 12% with a sword) and
never block, and nobody dashes in the showcase, so she lives by ducking and quick feet: balance her with health and pace.

## Stages 5 and 6 · The four we have

**Seen on their pictures and in bouts**

1. Varro and Brutus wear the same helmet and armor and look like twins. Make Brutus his own man, as in the arena reference: blue mohawk, no helmet, bare chest, dark bracers, a
   heavier belt and kilt.
2. Feet too close together. From the side one leg hides the other, and Brutus seems to stand on one.
3. Legs are thin for such trunks and heads (`leg` 1.20 against `trunk` 1.55 and `head` 1.98 in `person.py`).
4. Varro's shield hides his sword at rest and his foot in the kick.
5. Varro's slash ends with his chest on his knee. Contact needs a raised chest and the blade at chest height.
6. Brutus's chest strap breaks into pieces when his arms go up.
7. Cassius runs in short, crouched steps, and in the reload his body hides the bow.
8. The dead keep a leg in the air, and shield or weapon floats over them. All of it must lie on the floor.
9. Varro and Brutus exist in blue only.
10. Two friends often stand inside each other, and "Staggered" stacks up over the fight.

Look through every clip from at least three sides for more before keying anything, and add what you find here.

| Fighter | Has | New |
| --- | --- | --- |
| Varro, sword and tall shield | slash, shield slam, stab, shield shove, kick | rising backhand slash, overhead chop, sideways blow with the shield's rim |
| Brutus, hammer | slam, haft shove, kick | side sweep that can hit two, upswing that lifts a man, jab with the haft's end |
| Drusus, flail and round shield | strike, leg wrap, punch, kick | overhead smash over a shield, full shield bash, double whirl |
| Cassius, crossbow | shot, blow with the butt | **dagger**: a quick stab and a backhand slash; crossbow shove, front kick, snap shot from the hip |

Stage 5 is Varro and Brutus, stage 6 Drusus and Cassius.

**The dagger, for everyone who shoots.** When someone gets close, Cassius lets the crossbow hang from one hand, pulls a dagger off his belt and stabs, then puts it away
before he aims again. The dagger hangs on his belt in every picture, and drawing it is part of the windup, so the other man can see it coming. Every ranged fighter after
him gets a blade for close quarters in the same way.

## Stage 7 · Together

- Each bout takes the next line-up out of the six, two a side. The next pair loads while the current one fights. `?bout=` keeps working, with `axe` and `blades` as the new names.
- Either side wins about as often in 100 fast bouts, and every attack is seen at least once in ten.
- Names, labels and life bars don't cover the fighters.
- Update [architecture.md](architecture.md) and mark the stages here.

## Limits

- **Phone:** 60 fps is the goal, never long under 50. Unpacked fighter pictures stay within 24 million pixels.
- **Download:** the first bout stays under 30 MB on a phone (today 23 MB). One picture is about 4 KB there, so an attack of 22 pictures adds 0.7 MB per fighter. Start the
  bout with standing, being hit and the main attacks; load the rest behind it, and use an attack only once it is there.
- **Repository:** all fighters take 93 MB now, and every bake adds its full size to the history. Commit a fighter's pictures once, when they are final.
- Fighters in `idle/public/sprites/` and this page stay out of the offline download (`idle/tests/offline.test.ts`).
- **Variety is a rule.** Every fighter has at least four attacks of his own, not counting the kick everyone shares, that differ as a dark shape in one still frame and not only
  in their numbers. They differ in direction (down, up, across, straight), speed, distance and what they do to the victim. A test checks that no attack comes three times
  in a row and that each fighter shows at least four kinds in an ordinary bout.

## Handover

What the next stage must know: names of new functions and files, decisions taken for the user, what is missing. Newest first, at most ten lines a stage.

### Azramel, the demon lord (2026-12-28)

- A first version to try out, after a picture of the user's (not in git, don't publish it): ram's horns, ash-violet skin, purple coat with a crimson front, gold bracers and greaves, hooves, bat wings, a tail with a flame, a long sword in one hand.
- Made to stand alone against two or three. His health depends on how many they are (`against` in `showcase-lineup.js`). He won about half of his bouts when he was made. Since the weaker skeleton, goblin and lesser demon joined, it is 76 in 100 against two (110 bouts), 77 against three (165) and 82 against four (330), measured on 2027-01-01. The user wants no new balance pass for now.
- The user wants him to feel superior and invincible, so he parries about five times as often as at first: some 21 times a bout against two, 47 against three. In return he has less health. How he fences is his line in `showcase-ward.js`, and `swats` and `answers` in `showcase-demon.js`; the proud poses are `proud` in `demon.cjs`.
- What he can do: `nova` (a ring of fire), `rime` (ice for all but one, so that he can take that one on alone), `gather` (draws them in), `pillars` (fire under everybody's feet), `fire`, bats, a beat of his wings, and out of sight to somebody's back for `ambush`, his hardest blow. Rules in `showcase-demon.js`, looks in `showcase-bats.js`.
- He is 15% bigger than the others (`SIZE` in `demon.cjs`, `size` in `live_kit.py`), and does with a blade what a man does in four fifths of the time (`quicker`). Both need a new model.
- Open: the book on his belt has no use, his face does not move, and there are no sounds of his own.

### Isidor, the wizard (2026-12-28)

- A first version to try out, after a picture of the user's (not in git, don't publish it): white braid, pale cloak and waistcoat, black breeches, a staff with a blue lantern.
- Five spells. Fire, ice that holds a man for 1.5 s, and a storm that takes 2 s to call, cannot be dodged or blocked, and is broken off by any hit. Soul Siphon draws health back to him and Sunburst sends a wave out around him. See `lists.wizard` and `showcase-magic.js`.
  The book on his belt has no use yet.
- The user wants the dagger for whoever is close, and does not mind that he is too strong. He wins 87 in 100 alone (70 bouts) and 84 in pairs (210). Only Cassius beats him about every second time.
- About two storms in three strike home. Cassius would shoot him out of each, so against him he calls it only while Cassius is in ice.
- About half his fire lands on those who fight up close. Slower than 16 (`reaches`) nearly everybody steps aside.

### Corvin, the black knight (2026-12-28)

- Made after a picture of the user's (not in git, don't publish it): long brown hair, beard and scar, black plate, a white bird with two necks, a pale left shoulder, a tan belt.
- The black is lighter than in the picture: darker, he sank into the floor of the arena. His side's color is the cloth at hips and throat.
- One on one he wins about half his bouts, from 1 or 2 in 10 against Cassius to 6 in 10 against Astrid, Brutus and Kalypso and 7 in 10 against Varro. Measure over 100 bouts a pairing or more: with 20 the shares jump by 15 points. Weak: from the side one sees a gap in his armpit while both arms are up.
- He fights as in [sword-handling.md](sword-handling.md): roof, ox and plough at rest, wards (`showcase-ward.js`), a distance of his own, a step back or aside (`showcase-steps.js`), fifteen blows (`knight-moves.cjs`). Those rules are lines of numbers per
  fighter, so others can join (issue 266, on hold until the user says so).
- He wards and dodges less than planned, because he is busy striking half the time. More waiting made the bouts longer, not better.
- His recoils off a shield are in `knight-caught.cjs`: four ways to be thrown back (up, aside, down, back), and each blow says which is its own. Only the shoulder charge has none. `meets` and `off` in the list of attacks keep his point from going
  through the shield; in the quick answer it still dips into Varro's for an instant.
- Against a tall shield everyone kicks it aside and strikes into the gap; Corvin also bursts it with his shoulder or feints (`showcase-guile.js`). Varro used to stop 60% of Corvin's blows, up to 15 in a row; now it is about 30%, seldom three in a row.
  Varro's `alone` went up from 660 to 920 for it. Against small shields only the kick and the shoulder are left, and nobody rushes. Kalypso has no kick.
- Varro's sword points forward from his hip (`gladius.cjs`), in 3D only.
- Whoever is staggered takes a critical blow (`showcase-openings.js`), nearly always in duels. It is about 40% of all damage and ends every second or third bout, so everyone's `hp` and `alone` were raised for it. One pairing suffers: Cassius beats Corvin
  8 times in 10.

### Stages 5 to 7

- Varro (`gladius.cjs`, `legionary.py`), Brutus (`maul.cjs`, `brawler.py`) and Cassius (`arbalest.cjs`, `arbalest.py`: dagger, backslash, kick, shove, snap shot) are done.
- **Of stage 6, Drusus is missing**: the eight hours ended first. He still has his first pictures and light and four attacks. The page needs nothing for him: `showcase-attacks.js`
  already lists `smash`, `bash` and `whirl` and uses each as soon as it is baked.
- To go on: brief in `work/brief-men.md`, a beginning in `work/flail/` (neither is in git). Then judge, `sh work/bake.sh flail` (25 minutes), distances in
  `showcase-attacks.js`, `bash work/precheck.sh flail`, `sh work/ship.sh TITLE`.
- Decided: a man too close for the dagger's stab gives ground while he draws it (`back` in the list), rather than stabbing past the other.
  Cassius' run keeps its long steps: the page moves everybody's feet by the same stride.
- Stage 7 is live: line-ups, a start in about 6 seconds at 1 MB/s, life at the feet, even bouts (`node tools/showcase-balance.ts` in `idle/`). Missing: a new balance once Drusus is
  done, and numbers from the iPhone.
- The page asks who fights (`showcase-picker.js`): 1 v 1 or 2 v 2 by drag and drop. After a bake run `tools/gladiator/faces.py` for the cards.
- A first bout of four men weighs about 36 MB on a phone, over the 30 of the plan; of two, about half.
- The coloured attack wedges on the floor are off on this page: they covered the arena. About 3% of the blows land on somebody the picture does not quite reach.
- A phone unpacks the next line-up only when the bout is over, and looks ahead by three pictures: more was thrown away unseen.

### Stage 4

- `kalypso.py`, `blades.cjs`; `spin` turns the whole body about a spot on the sand, `again` is the second hit. The page carries the two units of her leap.
- Weak: from side 2 the sword crosses her face in the lunge's windup; in the sweep the hand on the sand slides a little.
- Decided: stages 5 and 6 go one fighter at a time, each with his own bake and commit, so that a bake always runs beside the next man's animation.

### Stage 3

- Page: `showcase-attacks.js` (`lists`, `wits`), `showcase-lineup.js` (`men`, `roster`), `sprites/showcase/cast.json` (add a fighter here once baked). Stage 7's changing line-ups are in.
- Blender side: `axe.cjs`, `shieldmaiden.py`, `cloth.cjs`, `hanging.py`, `lying.cjs`. Feet on a line about 19 degrees off his own direction stay apart from every side; 45 degrees hides one leg.
- `cast.py` now finishes pictures in three more processes and draws the ink once for both teams: nine poses a minute instead of three to seven, the same pictures.
- The four old fighters show `hurt:turn` and `hurt:fold` where Astrid has `hurt:drag` and `hurt:knee`, until they are baked again.
- Weak: in her backhand's windup the axe is hidden from side 0; the hook is hard to see from the front.

### Stage 2

- `showcase-life.js` (`wake`, `hear`) and `showcase-crowd.js` (`gather`, `stir`, `leap`, `cheer`); the dead come from `arena_dead.py` (`arena.py -- --only dead`, 20 seconds).
- Work per frame, headless Chrome: phone 1.1 ms, desktop 1.5 ms. Every step was forced once.
- The camera follows the fight closely, so the crowd is mostly seen at the edges and between bouts.

### Stage 1

- Page: `Render.init(canvas, { stage })`, `showcase-arena.js`, `showcase-ground.js` (WebGL), `showcase-pace.js` (steps). Stage 2's lava, cracks, bowls and steps 3 to 5 are in already.
- Art: `arena.py` with `arena_build.py`, `arena_paint.py`, `arena_noise.py`; 4 to 5 minutes for everything, `--only lava` 7 seconds, `--draft` for looks.
- `arena.json`: a bowl is `[x, y, size, floor y]`; `atlas` is the size of the large sheet of cut-outs. `lava.webp` covers 10 floor units.
- Work per frame, headless Chrome, same moment: phone 0.9 ms (1.3 before), desktop 1.4 ms. Not measured on an iPhone.
- The Browser pane is throttled to 1 fps when the Claude window is covered. `work/drive.mjs` plays the page in headless Chrome instead (not in git).
- Decided: only the front half of the rim has cut-outs, because nobody can stand behind what is at the back. The four stone blocks are gone.

### Outside the plan

- While others worked, the game was searched for bugs and eleven were fixed (7b15855, ca59737). The worst one: good saves of shades that could be raided were refused as damaged.
- `CHANGELOG.md` had reached 1,000 lines, so its oldest notes, never shown in the game, moved to `docs/changelog-older.md`.

### The run

- Started 2026-12-27 21:50 +0100, ends about 05:50. The Mac ran on battery at 10% (about 20 minutes left) and had 8.9 GB of free disk space at the start.
- `git fetch` fails on this Mac: iCloud made copies of ref files with a " 2" in the name inside `.git/refs`. They were left alone; `git ls-remote origin main` shows
  whether main has moved, and pushing works without a fetch.

## The prompt

For about eight hours without anyone at the machine.

```
Work through docs/showcase-plan.md for Ash & Obol on your own for about 8 hours: every open stage, in order, each one all the way to the live page. I am away and will not answer. Never ask me anything and never wait for me: decide yourself, write the decision into the plan's Handover, and go on.

FIRST
- Work in the worktree "/Users/anemeth/Documents/ChatGPT/gladiator 3d manager/.claude/worktrees/opus-varro" on branch claude/blender-gladiator-v3. Not in the main checkout: it has files that aren't yours.
- Read AGENTS.md (above all "Fight animation"), docs/showcase-plan.md, and in docs/architecture.md only "Sculpted Varro", "The new blows" and "The showcase". My pictures are in work/reference/.
- Keep the Mac awake for the whole run (request_keep_awake until session_idle). If it runs on battery, or has under 4 GB of free disk space, put that in the Handover and go on as long as it lasts.
- Set an hourly job in this session (CronCreate, recurring): "Go on with docs/showcase-plan.md at the first stage that isn't done, by the rules of the first message. If every stage is done, or 8 hours have passed since the start, delete this job and write the final report." It picks the work up again after a usage limit or an error. Write the start time into the Handover.

WHAT I WANT
- The fights must look AMAZING. Movement starts in the legs and hips, the weapon comes last, everything has weight, and every attack is recognizable from its outline alone.
- Many different attacks are what makes a fight fun to watch. Every fighter mixes at least four of his own that clearly differ in direction, speed, distance and effect, and never repeats one or two. Everyone who shoots, starting with the crossbow man, also draws a dagger when someone gets close.
- Keep the Blender look I like. Never slant or squash a character when he is hit: it looks cheap.
- It must run smoothly on my iPhone. I had very low fps before commit ffedcfe. You can't test on it, so keep to the plan's limits and let the page step its effects down by itself.
- Only the showcase page changes, never the fighters, arenas or rules of the actual game.
- Improve the plan where you see something better.

SUBAGENTS: use them. This replaces the "Subagents" rules in AGENTS.md for this run.
- You are the lead. Keep your own context small: plan, hand out, check, commit, push, deploy. Leave the building to subagents.
- One fresh subagent per stage, or per clear piece of it. Its brief names the section of the plan, the files it may change, what done looks like, and asks for a report of at most 15 lines. It commits nothing.
- At most two may edit at once, and only in different files: one on Blender and animation (tools/gladiator/), one on the page (idle/). So while stage 2 is built, stage 3's body and poses can already begin.
- Before each bake, a fresh read-only subagent judges the strips against AGENTS.md and my pictures and lists what looks stiff, weak or alike. Fix what it finds, two rounds at most.
- Only you start full bakes, in the background: one Blender at a time on this 8 GB Mac, draft strips included. Nobody measures fps while one runs.

SAVE TOKENS
- Search by the names in the plan instead of reading whole files. Keep command output short.
- Judge poses on draft strips (tools/gladiator/strip.py --draft): several clips on one sheet, at most 1600 pixels wide. Fix everything you see before the next strip.
- Bake a fighter only when all his poses are final, and commit his pictures once. Wait for the notice, don't poll. Use the bake's time for the next piece.

WHEN SOMETHING GOES WRONG
- After three different tries, leave that piece out in a way that still works, mark the stage "partly" with the reason, and go on.
- If a permission is refused or a login is missing, don't look for a way round it. Note it and do what needs none.
- If main has moved on, merge it in and keep both sides. If a deploy breaks the live page, fix it, or revert your own commit first.
- Never delete or overwrite what isn't yours, never force-push, never weaken a test or a check to get past it, never spend money.

EACH STAGE IS DONE WHEN
- Whole bouts play without errors at desktop size and 375x812, and fps and ms were compared before and after.
- Tests, typecheck, 100% changed-line coverage and the build pass. CHANGELOG.md, docs/architecture.md, the stage table and the Handover are up to date.
- It is pushed to main, the Pages run is green, and you watched a bout on the live page. You have my OK for these pushes and deploys of the showcase page.

FINAL REPORT, once, at the end
- What is live, what is only partly there and why, and what you decided for me.
- One film strip per fighter, two pictures of the arena, and the link https://yodeah.github.io/fictional-octo-telegram/idle/showcase.html.
- What I should look at on my phone, and which numbers to send you.
```
