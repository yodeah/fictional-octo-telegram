---
title: Give Astrid's shield weight, so Kalypso's sword stops on it
status: in-progress
depends_on: []
priority: 52.5
tokens: 20k
tags: [open-issue, in-progress]
source: fighting-ideas.md
---

**Goal:** in Astrid against Kalypso in the showcase, the shield is a solid, heavy thing. A light sword stops dead on it and springs back; the shield hardly gives.
You can see it in one paused frame and feel it at normal speed.

**3D only.** The user dropped the 2.5D view on 2026-12-28 ([decision](../docs/showcase-plan.md#direction-real-time-3d)). Work and judge in `view=3d`. Don't bake pictures, and don't
adapt or check the 2.5D view; it only must not throw errors.

Open `showcase.html?bout=axe-blades&view=3d`. The user's words: "it seems like you can just slash through it like it wasn't a real asset … a heavy shield meeting
a light sword behaves differently".

## What happens now

Measured on commit `57c3581`: 60 bouts of `axe-blades`, seeds 500 to 559, 2,099 of Kalypso's hits and blocks on Astrid.

| What became of the blow | Count |
| --- | --- |
| Blocked by the shield | 119 (6%) |
| Hit her although the shield was up, ready and in front | 313 |
| Hit her with an unblockable blow (hook, sweep), shield in front | 443 |
| Hit her during a blow of her own | 866 |
| Hit her while she reeled, or with her guard forced down | 358 |

1. **Dice decide, not the shield.** `strike` in `sim-damage.js` blocks with a chance of `hit.block + guard.block`, here .25 + .10. So 72% of the blows that meet a raised shield go
   straight through it.
2. **A blocked blade goes on.** Nothing tells the attacker's clip about the block. The swing plays to its end, through shield and body. At contact, the tip is .3 to .6 units
   *behind the middle* of Astrid, while the middle of the shield is about .6 *in front* of it.
3. **The guard comes too late.** `stage.guard` starts the clip on the `block` event. At contact the shield is still at rest, and it takes about 50 to 100 ms to get there.
4. **No pause.** `tell` in `showcase.js` sets `pause` only for a `hit`. A block, even a perfect one, never holds the picture.
5. **Sparks in the wrong place.** The `block` event has a fixed spot, .6 in front of her, and the effects a fixed height of 1.15. The shield's middle is at 1.61 in `brace`, 1.99 in
   `brace:deflect` and 2.43 in `brace:high`. The sparks burst at her hip.
6. **Weight counts for nothing.** `blocked` pushes her by 2, or 4 for a heavy blow, whatever the weapon and the shield weigh.

When each blade first touches the shield of its guard, from the shipped models (`live-model.js`: edge from `edges` and `hands`, shield on bone 26 of `axe`, radius .54):

| Blow | Guard | First touch, from `contact` |
| --- | --- | --- |
| lunge | `brace:deflect` | −29 ms, sword |
| cross | `brace` | −5 ms, sword |
| leap | `brace:high` | −7 ms, sword |
| hook | unblockable | −187 ms, the dagger that hooks the shield |
| sweep | unblockable | none by the leg, which goes under it |

## What the research says

- A Viking sword weighs about 1.0 to 1.5 kg ([Wikipedia](https://en.wikipedia.org/wiki/Viking_sword)). A useful round shield comes to an estimated 4.5 to 5.5 kg, and an iron rim
  alone adds up to 1.3 kg ([science-and-fiction.org](https://science-and-fiction.org/swordfighting/viking_shield.html)). Astrid's has iron rim, bands and boss: call it 5 kg, with
  her arm and shoulder behind it. The sword must lose nearly all its speed, and the shield take up little.
- Such a shield is held by a grip in the middle. The bearer should push it forward into the blow and turn it aside, not wait behind it
  ([Rolf Warming](https://sagy.vikingove.cz/interview-with-rolf-f-warming)). So a blow near the rim turns the shield about its grip, and one on the boss pushes it straight back.
- In Smash Bros. both fighters freeze equally long, longer for harder hits up to a cap, and the picture shakes while it holds
  ([Sakurai](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)).
- In Monster Hunter a weapon that meets a hide it cannot cut bounces, and the attacker is stuck in the recoil
  ([overview](https://scalacube.com/blog/monster-hunter-wilds/weapon-bouncing-explained-in-monster-hunter-wilds)). The attacker's body tells you how hard the thing was.

## What to do

Fix 1 to 4 first and look at them before adding any effects. Contact and recoil make the weight, not sparks.

1. **Decide early.** In `wits` (`showcase-attacks.js`), much as `duck` does it, settle about .12 to .15 s before contact whether the shield catches the blow, and start the guard then. The
   shield is in place, moving toward the blade, when they meet. Make the sim agree with that decision, for example with a variant of the blow in `arm` whose `block` is 1 or below 0.
   Nothing may be decided twice.
2. **What meets the shield is stopped by it.** Shield up and in front, not busy, guard not down, blow blockable: always caught, as long as she has the energy. When she is too slow or tired, show it: the
   shield is still low or turned away, and the blade goes past it. The hook drags the shield aside first, and the sweep goes under it.
3. **Stop the blade on the wood.** Give each blow a `meets`: the moment in its clip when the blade first touches the shield (table above). For a caught blow `momentOf` ends the windup at
   `meets` instead of `contact`, so touch, event and pause fall on the same step. The clip never goes past `meets`.
4. **Throw it back.** After the pause, the blade springs off: start by playing the clip backward from `meets` for about .08 to .12 s, fast at first, then pass into `idle`. Kalypso's hips
   and shoulders follow the blade back, her feet stay planted. If that looks like a film run backward, key a short recoil of its own for each guard (`blades.cjs`) and export it with
   `python3 tools/gladiator/live.py blades`, a few minutes. A caught first hit also ends the series: no second hit (`again`) of `cross` or `lunge`.
5. **Weigh both.** One small table: kilograms for each weapon and each shield. From the ratio come how far the shield gives, how far the attacker is thrown back, how long the picture holds
   and how far she slides. It replaces the fixed push of `blocked` on this page only. Starting points, to be tuned by eye:

   | Meets Astrid's shield | Hold | Shield gives | She slides | Attacker |
   | --- | --- | --- | --- | --- |
   | Kalypso's dagger or sword | .05 s | .04 to .06 | hardly | blade thrown well back, .15 s longer to recover |
   | Kalypso's leap, both blades | .08 s | .12, knees give | .15 | lands, staggers half a step back |
   | A perfect block | + .03 s | comes forward .08 | not at all | arm flung wide, open for her answer |
   | Later: maul | .11 s | .25, driven into her shoulder | .5 | rebounds a little |

6. **Move the shield itself.** Add a quick push and a damped return to the shield's bone in `live-cast.js`, after the clip is posed, and take hand and forearm along so that no gap
   opens. A blow off the middle turns it about its grip, at most about 12 degrees. The shoulder follows a moment later, then the hips. Each bone's matrix stands on its own in arena
   space, so whatever hangs on a moved bone has to be moved too. Don't squash or slant the whole body; the user dislikes that.
7. **Mark the spot.** Sparks, flash and light start where the blade touches the shield. Wood gives a few splinters and few sparks; rim, bands and boss give a bright burst.

## Watch out for

- Only the showcase changes. The game's own fights, the Fight Sim, their numbers and the pinned traces stay as they are.
- The mechanism is for every shield and weapon, but tune it on this pair. Check that Varro and Drusus, who also carry shields, still look right.
- More blocks make Astrid stronger. Rebalance health in `showcase-lineup.js` (`alone` for duels, `hp` for teams). Today duels are at 45 to 53% and teams at 47 to 55%, with bouts of 44 and 39 s.
  `tools/showcase-balance.ts` only plays teams: give it a way to play duels.
- If too many blows are stopped, the bout gets dull. Aim for 20 to 30% of Kalypso's blows. She should answer a raised shield with hook and sweep, which already like a guard.
- Blows that are caught must not leave blood, a hurt pose or a wound.
- The pause holds the whole picture. Watch 2v2 for stutter when blows land close together.
- `live.test.ts` holds the models' clips equal to the baked pictures' index. If you change or add clips, let the models go ahead: compare only what the pictures still have, and keep the
  checks on the models themselves.
- Hold 60 fps in 3D on desktop and at phone size, and add no large downloads.
- The dash is gone from the showcase. Don't bring it back.

## Done when

- A test on the shipped models holds that in no caught blow of Kalypso's a blade gets more than .1 units past the face of the shield, from the touch to the end of the recoil.
- A test over many bouts holds that no blockable blow hits Astrid through a shield that is up, ready and in front.
- Before and after strips of the same seed, ten frames from 60 ms before the touch to 250 ms after, for lunge, cross and leap, at 1280 × 860 and 375 × 740. In every frame the blade
  is on the attacker's side of the shield, and the sparks are where they touch.
- At normal speed, someone who doesn't know the code can tell a sword on the shield from a sword in the body.
- `docs/architecture.md` tells how a block works on this page. Balance, tests, changelog, push and live check follow [AGENTS.md](../AGENTS.md).

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.
