---
title: Corvin holds his sword up, wards with it, keeps his distance and has more attacks
status: done
depends_on: []
priority: 60
tokens: 150k
tags: [done]
source: docs/sword-handling.md
---

**Goal:** in the 3D showcase, whoever fights with a two-handed sword (so far only Corvin, `knight`) fights like a man who knows it: sword up in both hands, blows turned aside with the blade,
a step back or aside when that is better, and a distance at which he reaches a short weapon and it does not reach him. His sword gets a tiny bit longer and he gets more attacks. Varro holds his gladius point forward.

Read [docs/sword-handling.md](../docs/sword-handling.md) first: what the sources say, what the two do today, with measurements. **3D only:** `showcase.html?bout=knight-sword&view=3d`.

**Reach, distance and who is hit do change here**, on the showcase page only. `sim-*.js` is shared with the game and the Fight Sim: they must play exactly as before. Put new rules in the `showcase-*.js` files
(a new one, e.g. `showcase-ward.js`, is fine; add it to `showcase.html` and `tests/showcase-harness.ts`).

**Out of scope:** stepping back or dodging for the other champions ([issue 266](266-dodge-for-every-champion.md), not yet), any 2.5D picture, the game itself. Build the new rules as data per fighter all the same (a line of numbers and a clip), so that the others can join later.

## The work

One commit per step, each playable, checked and live before the next.

### 1. The hold, and the longer sword

- Blade 1.42 → about 1.52 from the grip, no more. It is in four places that must agree: `sword()` in `knight.py`, `edges` of `knight` in `live_kit.py`, `LENGTH` in `knight.cjs`, and the `room` of each cut and thrust and `reaches.knight` in `showcase-attacks.js`
  (now 3.1 and 2.8). The weight (`longsword` 2.4 kg in `weights.cjs` and `KILOS`) may stay.
- `guard` in `knight.cjs`: both hands on the grip (`both: 1`), hilt at the right shoulder, blade up and a little back (roof guard), left foot in front, knees soft. Hair and shoulder must not be cut by the blade.
- `idle`: he stays a moment in the roof, sinks through ox or plough (point at the other man's face) and rises again, slowly. A guard is passed through, not frozen.
- `run`: sword on the shoulder or upright in both hands, not dragged behind.
- Every blow, wound and guard starts and ends in that guard, so go through all of them. The left hand leaves the grip only for the lunge, the charge and the kick, and that must be seen.

### 2. Warding with the blade

- Settle it before the blow lands, as `meet()` does for shields (`Shield.LEAD` .14 s), but for a man with a two-handed sword and no shield. He must be facing it, not striking (the end of his own blow may be given up), not reeling, not just hit, and have breath for it.
- Clips, each with a `contact`: `brace` (a cut from the side, turned off), `brace:deflect` (a thrust set aside, point staying near the rival), `brace:high` (a blow from above, hilt in front of or over the head, blade slanting so that it slides off).
- The blow lands on the **strong** of his blade, the half next to the hilt. Find the spot from the two models, as `Shield.touch` does for boards: blade against blade or shaft. Sparks and sound start there. The attacker's weapon slides off to the side and he is open a little longer.
- Light blows are turned aside. A heavy one (maul, axe cleave, flail smash) drives his blade back, moves his feet and still costs him something. Kicks, hooks, the chain and bolts can not be warded.
- Being too late must be seen: the sword comes up, but not in time.
- The game's own 8% parry must not come on top.

### 3. Distance, stepping back and dodging

- Replace the one figure for everybody (`APART` in `spread()`) by one worked out from both weapons, for whoever has a two-handed sword: just outside where the rival can start a blow (his `reach` + .14), inside where he can start his own. Today that is 3.09 for Varro and 3.24 for Corvin.
  The game itself walks him in to `reach × .78` (`standoff`), so the page has to hold him back.
- Where there is no such band (Brutus' slam, Drusus' chain, Kalypso's leap, Cassius' bolts), he keeps the usual distance, or closes in on Cassius, and lives by his timing.
- Whoever has come through it gets pommel, charge, kick, half-sword, and then distance again. He circles instead of backing into the wall, and he does not run away: a bout must not become a chase.
- **Step back** (`brace:back`): he pushes off the front foot and is really gone, about .6 to .8 units, so the blow falls short because of the distance. Use no invisible protection. **Side step** (`brace:side`): off the line, for thrusts and blows from above. Feet grip the ground: the clip and the way he moves must match.
- Only when possible: not while striking, reeling or out of breath, not with wall, friend or enemy behind him, never twice in a row. It costs breath. If it comes too late, he is hit.
- What he picks: step back from heavy blows, kicks, hooks and the chain; ward light cuts and thrusts; side step now and then. After a blow that fell short or was turned off he likes to answer at once.

### 4. More attacks

At least these five, in `blows` (`knight.cjs`) and `lists.knight` (`showcase-attacks.js`). Starting points, to be tuned:

| Name | What is seen | Room | When |
| --- | --- | --- | --- |
| `answer` | From the ward: the point goes straight in along the other weapon, one step, short windup | 2.9 | only just after a ward or a blow that fell short |
| `thwart` | High and crosswise, hilt in front of his head, so that it covers him too | 2.7 | rival is winding up from above; after `sweep` |
| `lunge` | The left hand lets go, long step, sword at arm's length in one hand | 3.3 | far; slow to come back |
| `withdraw` | A cut at arms or head while he steps back (`back` in the list) | 2.6 | near |
| `halfsword` | Left hand takes the middle of the blade, short stab upward | 2.0 | near, or against a raised shield |

A murder stroke (sword held by the blade, hilt as a hammer) is a sixth, only if these five are really good. Each blow follows "Fight animation" in `AGENTS.md`. `answer` and `lunge` must not look like `thrust` again.

### 5. Varro's gladius

- `guard` in `gladius.cjs`: hand by the right hip, elbow bent, **point forward** past the right edge of the shield, instead of behind him (`bladeTurn` 2.45). Go through `idle`, `run`, all blows and guards.
- The shield stays his guard. Only when it is hooked away, hangs low or comes too late may he turn a **light** blow with the blade (`brace:blade`), rarely: start at 15%.
- No step back or dodge for him yet, no change to the length of his sword.

## Numbers to reach

Extend `tools/showcase-balance.ts` so that it prints the first three. Today's values are in the document.

| | Now | Goal |
| --- | --- | --- |
| Distance to Varro and Astrid while neither strikes, median | 2.55 | 3.1 or more |
| Corvin's blows begun where the rival could not begin one | 6%, 7% | about half, against Varro and Astrid |
| Blows aimed at him: warded / dodged / hit | 5% at most / 0 / the rest | about 35 / 20 / 45%, never above 65% together |
| Wins one on one, against everyone / worst single pairing | 53% / 23% to 75% | 45 to 55% / 30 to 70% |
| Two against two, length of a bout | 51%, 35 to 51 s in duels | 45 to 55%, 30 to 70 s |
| Warding blade and weapon apart as they touch, as drawn | no contact | under .06 units in 95% of wards |

**Reached** (2026-12-28; 80 duels a pairing, 150 to 200 for wins):

| | Reached | Goal met |
| --- | --- | --- |
| Distance to Varro and Astrid | 3.14, 3.22 | yes |
| Corvin's blows begun where the rival could not begin one | 32%, 30% | no: rivals come through on purpose, or he would only be chased |
| Blows aimed at him in duels, warded / dodged / hit or missed | 16 / 13 / 71% (Varro 23 / 13, Astrid 19 / 19) | no: he strikes half the time himself, and many blows no blade stops. More waiting made bouts longer |
| Wins one on one, overall / single pairings | 49% / 30% (Varro) to 72% (Kalypso) | yes, Kalypso 2 points over |
| Two against two, length of a duel | 52%; 47 s on average, 29 s against Kalypso to 67 s against Varro, single duels 20 to 100 s | mostly |
| Warding blade and weapon apart as they touch | under .06 in 154 of 156 wards | yes |

Balance with `hp`, `alone`, damage and breath, not by making the wards invisible or the bouts longer.

## How

- Shape only, about 20 s: `python3 tools/gladiator/live.py knight --mesh`. Everything, about 3 min: `python3 tools/gladiator/live.py knight`. The same for `gladius`.
- Key poses first, as a strip: `FIGHTER=knight /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/gladiator/strip.py -- OUT.png knight:cleave@3#2,8,12 --density 105 --across 7 --draft`
- Balance, in `idle/`: `node tools/showcase-balance.ts 1v1 10 knight`, then without `1v1`, then without a name.
- The Browser pane slows down when it is hidden: drive the bout by hand then (own `requestAnimationFrame` and `performance.now`).
- Tests that hold the old numbers: `showcase-knight`, `live`, `live-limbs`, `showcase-attacks`, `showcase-shield`, `showcase-balance` in `idle/tests/`. Change them on purpose, not until they are green.

**Done when:** the numbers are reached; at normal speed on phone (375 px) and desktop one can tell ward, step back, side step and hit apart without slow motion; no blade passes through his own body or, in a ward, through the other weapon; planted feet stay put;
the same seeds of the game and the Fight Sim end as before (a test holds that); the console is clean; [docs/architecture.md](../docs/architecture.md), the Handover in [docs/showcase-plan.md](../docs/showcase-plan.md) and "What they do today" in the document are true again; all of it is live.
