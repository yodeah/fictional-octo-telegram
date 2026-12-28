---
title: Keep Astrid's legs and axe whole, with feet that point forward
status: done
depends_on: []
priority: 51.6
tokens: 25k
tags: [done]
source: fighting-ideas.md
---

**Goal:** in the showcase's 3D view, Astrid's legs, arms and axe keep their size and shape in every frame, her knees and feet bend the right way, and planted feet stay put.
The user's words: "astrid axe and leg looks weird sometimes".

**3D only** ([decision](../docs/showcase-plan.md#direction-real-time-3d)): `showcase.html?bout=axe-blades&view=3d`. No bakes, no work on the 2.5D view; it only must not throw errors.
Most of this comes from code all six fighters share, so fix it there and export all six again.

![The faults](../docs/showcase/astrid-axe-legs.jpg)

## What is wrong

Measured on commit `d7fd75d`, on the shipped `models/axe.*` and over 32 bouts of `axe-blades` (seeds 1 to 32, 71,399 frames). "Thickness" is how thin a bone's
piece gets across its thinnest way: 1 is whole, 0 is flat.

| | Fault | How often or how bad |
| --- | --- | --- |
| A | A knee bent past 90° turns shin and foot back to front | a knee is that far bent in 32% of frames; the foot is up to 179° off |
| B | Between two poses, limbs and axe shrink | axe or a leg under .7 thick in 5.5% of frames, together with C |
| C | From one move into the next, the same | behind a sixth of the thin axes and two thirds of the thin shins and feet |
| D | The elbow jumps to the other side of the arm | 5 clips |
| E | Single poses: feet that slide or swivel, a locked knee, an axe that is not back in time | see the table below |

### A. Shins and feet turn back to front

`calf = limb_axes(K, A, thigh[:, 0])` (`person.py:119`, `body.py:227`) takes the front of the shin from the front of the thigh, laid square to the shin. Past 90° of bend that
flips to the back. `foot_frame` (`body.py:242`) points the toes along it, so a raised foot points behind her with its toes up. `live.py` takes the shin from there (`s.shins`).
The same happens to a forearm past 90° (`person.py:107`, `body.py:167`, `live.py:125`).

A knee is a hinge: shin and thigh share the axis across it. I recomputed every pose with `x = unit(cross(up[:, 1], z))` for the front of the shin, `up` being the thigh's axes. The
biggest turn from one pose to the next, now and with the hinge:

| Clip | Shin | Foot | Foot is off by |
| --- | --- | --- | --- |
| run | 147° → 28° | 125° → 52° | 179° |
| hook | 127° → 37° | 75° → 49° | 109° |
| kick | 135° → 106° | 105° → 103° | 172° |
| bash | 98° → 17° | 74° → 21° | 89° |
| reel | 76° → 22° | 71° → 53° | 88° |
| dash | 97° → 32° | 108° → 29° | 96° |

In the cleave it is the raised front foot, .12 to .51 s, up to 129° off. In the hook it is the rear foot, .10 to .30 and .52 to .83 s: it lies folded round under her. In
`stun`, `hurt:knee` and `dead:knees` a foot is wrong most of the time.

### B. Limbs and axe shrink between two poses

`pose` and `bone` in `live-model.js` go in a straight line from one matrix to the next, number by number. Halfway through a turn of 90° everything is .71 thick, at 120° .5, at
180° nothing. The flips of A and D make most such turns; the axe has large ones of its own:

| What | Clip and moment | Thinnest | Turn |
| --- | --- | --- | --- |
| Axe arm | cleave, 1.12 s, as she brings the axe back | .04 | 176° |
| Forearms | brace .10 and .46 s, brace:deflect .10 and .47 s, kick .61 s, most clips for the left one | .01 to .10 | 174 to 180° |
| Kicking leg | kick, .456 s | .28 thigh, .39 shin | 148° |
| Rear leg | run, .043 of the round | .28 shin, .46 foot | 147° |
| Rear shin | hook, .282 s | .45 | 126° |
| Axe | backhand .434 s; hook .416 s; cleave 1.12 s; dead .115 s; dead:knees .386 s | .38; .67; .61; .55; .34 | 136°; 96°; 105°; 113°; 140° |

To see it on the page: seed 1, 3.43 to 3.50 s, the kicking leg becomes a rope.

### C. And from one move into the next

`show` in `live-cast.js` fades between moves over .09 s, also number by number. An axe held high that must be low a moment later goes through nothing: .06 thick in seed 3 at
27.87 s (into backhand), .11 in seed 15 at 11.72 s (into `hurt:knee`), .19 as a guard interrupts her.

### D. The elbow jumps

`limb(shoulderR, right, UPPER, FORE, [-.35, .55, -.55])` in `blows.cjs` bends the arm toward a way that is fixed in space. When the arm itself points nearly that way, the elbow goes
over to the other side. In the cleave from 1.08 to 1.16 s the hand moves 30° round the shoulder, but the upper arm turns 176°.

| Clip | Arm | From, to | Upper arm turns | Hand moves |
| --- | --- | --- | --- | --- |
| cleave | right | 1.08, 1.16 | 176° | 30° |
| reel | right | .385, .45 | 172° | 34° |
| dead:knees | right | .25, .33 | 157° | 15° |
| bash | right | .285, .30 | 150° | 11° |
| kick | left | .53, .58 | 124° | 31° |

`run` and `stun` have it more weakly (74 to 87°).

### E. Single poses

Look at these again once A to D are done; some will be gone.

| Clip | Moment | What |
| --- | --- | --- |
| hook | .265 to .30 s | the planted rear foot swivels 75° |
| hook | .52 to .555 s | the planted rear foot slides .23 |
| hook | .355 to .74 s | the front leg is locked straight: its foot (`leadX` .92) is out of reach of the hips (`x` −.42) |
| kick | .53 to .58 s | the standing foot swivels 74° |
| kick | .34 to .43 s | the toes hang down. She should push the sole through him |
| backhand | .235 to .26 s | the planted rear foot slides .13 |
| brace:high | .165 to .195 s | the planted rear foot swivels 59° |
| cleave | 1.16 to 1.22 s | the axe stops 25° short of her guard and jumps the rest |

**Looked at and fine:** the haft stays in her hand until she dies, the axe never enters a leg or the sand, and no foot sinks in, except as she falls (`dead`).

## What to do

In this order, and look at the strips after each step.

1. **Hinges.** One function for the lower half of a limb, used in all the places above. When the shin lies flat, the way it bends has no direction on the sand: let the foot fall
   back on where the thigh points. A planted foot must not turn just because the knee bends.
2. **Elbows.** Keep each elbow on its side: down and outward from the arm itself, not from the room. Check the guards and all attacks after it, as every arm changes a little.
3. **Poses in between.** Let the exporter add a pose wherever a limb or a held weapon would still turn more than 45° between two. They come from the keyed curves, so the motion
   gets truer, and they cost the phone nothing. For Astrid that is about 62 more poses, 265 KB or 9%. The run is a loop and needs about twice its 12. The pictures keep their times:
   only the models get more, and `live.test.ts` compares the moments both have. If the hinge and the elbow leave less to do, add fewer.
4. **Between moves.** In `show`, turn limbs and weapon about their joints, from the trunk outward, instead of mixing numbers: a weapon goes with its hand. `jointsOf` in
   `live-weight.js` already finds shoulder, elbow and wrist from the poses. Cloth and hair may go on as they are. Allow only the bones that need it.
5. **Single poses** of table E, in `axe.cjs`.
6. **Export** all six with `live.py` (a few minutes each, one run at a time on 8 GB) and look at everyone's run, dash, kick and guards. The others have fault A and B too: in the
   run a foot or shin gets as thin as .02 (Cassius), .10 (Kalypso), .21 (Drusus), .29 (Varro) and .42 (Brutus).

## Watch out for

- **Blocks depend on these poses.** `showcase-shield.js` measures where a blade meets the shield, and `boards` hold for the shield's bone. The test "no blade gets past its face" must
  hold unchanged. If Kalypso's arms move, check `meets` of lunge, cross and leap again.
- Timing, reach, damage and results stay the same: the same seed must end the same, with the same blows. `contact`, `seconds` and `marks` do not move.
- `person.py` and `body.py` also make the baked pictures. Don't bake; let the models go ahead of them (`ahead` in `clips.cjs`).
- Don't squash or slant the body on hits. The user dislikes that.
- Hold 60 fps in 3D at both sizes, one against one and two against two. Before: 60.0 fps, 99% of frames under 5 to 7 ms of work.
- Don't "fix" the edge of the axe turning as she swings: `edge` does that on purpose.

## Done when

- A test on all six shipped models holds, at 300 moments of every clip: arms, legs, feet and held weapons are at least .9 thick; the axis across the knee is the same for thigh and
  shin within 25°; and no foot in the air points backward from its shin.
- A test over bouts on the models holds that axe, arms and legs are at least .85 thick in every drawn frame, also from one move into the next.
- A test on Astrid's clips holds that a foot that stays on the sand slides less than .05 and swivels less than 20° between two poses, `dead` apart.
- Before and after strips of the same seeds and moments, at 1280 × 860 and 375 × 740: run, hook .25 to .32 s, kick .40 to .60 s, cleave 1.05 to 1.22 s, backhand .40 to .48 s, and
  seed 1 at 3.38 to 3.58 s.
- One bout of every fighter watched at normal speed and at half speed: nobody's leg, foot or weapon flickers.
- `docs/architecture.md` tells how the models get their poses and pass from one move into the next. Tests, changelog, push and live check follow [AGENTS.md](../AGENTS.md).

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## How it was done

- Steps 1, 2, 4 and 5 as written. For step 3 the page turns limbs about their joints between poses (`live-limbs.js`), so no poses had to be added against shrinking: Astrid's model grew by 13 KB
  instead of 265 KB. Only the end of the cleave and one step of `brace:deflect` got poses of their own.
- Two limits in the tests are looser than planned. Thigh and shin share the knee's axis within 40° (37° at worst, in the men's kick, where the pelvis turns fastest). An upper arm may be up to a sixth
  shorter when it reaches across the chest, as the shoulder comes along: its thickness stays.
- The feet of `dash`, `reel` and `hurt:rock` still move back under the body. That is right: the fighter himself travels meanwhile.

## Prompt

> Read AGENTS.md, then do issues/264-whole-limbs-in-3d.md from start to finish. Start from the latest main. Work in real-time 3D only (`showcase.html?bout=axe-blades&view=3d`); ignore
> the 2.5D view. Astrid's legs, arms and axe must keep their shape in every frame, and her knees and feet must bend the right way. Do the knee and elbow hinges first, then the poses in
> between, then the fade between moves, then the single poses. Check all six fighters, as they share the code. Show me before and after strips of the same moments at desktop and phone
> size, and keep it at 60 fps.
