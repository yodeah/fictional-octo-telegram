# How the swords are held, and how Corvin should fight

Research of 2026-12-28 for the showcase (`idle/public/showcase.html`, 3D only), made at the user's request. It covers how a knight holds and wards with
a longsword, how a legionary uses his gladius, what Corvin and Varro do today, and what was to change. The work itself is
[issue 265](../issues/265-corvin-sword-fighting.md); it is built, except the last part about the other champions.

Sources are numbered and listed at the [end](#sources). Modern fencers' essays are marked as such; they are practice, not proof.

## The longsword

**Size.** 100–140 cm in all, a blade of 80–110 cm, a grip of 15–30 cm, 1.2–1.8 kg [1]. One hand-and-a-half sword in Cleveland is 123.9 cm with a blade of 92.3 cm [2].

**Hands.** The right hand sits just behind the cross, the left near the pommel or on it [1][3]. Two hands are the rule. One hand is for grappling, for a large shield, or for a
sudden longer reach, which Fiore teaches in a section of its own [1]. The museum in Cleveland sees the hand-and-a-half sword the other way round: mostly one hand, the second for weight [2]. Corvin may do both.

**Feet.** About shoulder width, knees a little bent, the rear foot turned out about 45°. A cut from the right starts with the left foot in front, and the right foot goes with it [3][4].

**Guards.** The sword is always either up and ready to cut, or has its point on the other man. Four are the base of the German school [3][5], with close relatives in Fiore's [6]:

| Guard | Where the sword is | What it is for |
| --- | --- | --- |
| Roof (Vom Tag; near Fiore's Donna) | Hilt at the right shoulder, or above the head; blade up and a little back | Loaded for the strongest cuts from above |
| Ox (Ochs, Finestra) | Hilt beside the head and a little above it, point at his face | Covers the head, thrusts from above |
| Plough (Pflug) | Hilt at the hip, point at his face or chest | Covers the body, thrusts from below, sets thrusts aside |
| Fool (Alber; near the Iron Gate) | Arms down in front, point to the ground | Looks open, invites a blow, comes up under it |
| Long point (Langort, Longa) | Arms out, point at his face | Keeps him away; most thrusts end here |
| Crown (Kron, Frontale) | Hilt out at head height, point up | Catches a cut from above on the cross, then close work |

A guard is a place to start from and pass through, not one to stay in [6][7].

## Warding with the blade

- **With the strong, against the weak.** From the hilt to the middle a blade can hold; from the middle to the point it can not. So the cut is met with the lower half [3][4].
- **Turn it off, don't stop it.** The blade meets the blow at a slant and leads it past, while the feet leave the line [4][8].
- **Ward and answer in one.** Ringeck's best wards also hit: from the plough he winds against a thrust or a cut, steps in and puts his own point in the face or chest (Absetzen). He warns against those who only ward [4].
  Meyer allows the plain ward too, as long as something follows it [9].
- **The high crosswise cut** (Zwerchhau) goes out with the hilt in front of the head, so it hits and covers against a cut from above at once [4][10].
- **Armour.** Cuts slide off plate. In armour the left hand takes hold of the blade (half-sword) for short, exact thrusts, and pommel and cross strike as well. The murder stroke holds the sword by the blade and hits with the hilt [1][11].

## Distance, stepping back and dodging

- **There is a zone where only the longer sword hits.** A longsword reaches about 20 cm farther than a one-handed sword. A modern fencer's essay on exactly this pairing says its owner should keep the other man in that zone, and aim for the hands [12].
- **The short weapon must come through it.** It wins inside: it wards while stepping in, and there its owner is quicker and has a free hand [12]. So a good longsword man does not let him, and once he is in, uses pommel, cross, shoulder and kick.
- **Step back, let it fall short, strike.** The same essay calls this the obvious danger for whoever attacks the longer sword [12]. In the German school, running over (Überlaufen) answers a low attack with a high one that outreaches it, often with a small step back [10].
- **Step off the line.** Ringeck springs to the side of the cut with nearly every counter [4]. Low iron gate: step out while the sword comes up under the blow [8].
- **Leave behind a blade.** Meyer advises a cut while stepping back, so that nobody follows for free [13].

## The gladius

- **Size.** Blades of 37.5–56.5 cm (Pompeii) up to about 65 cm (the older Hispaniensis) [14].
- **Stance.** Slightly crouched, left foot in front, body a little in profile, the shield close in front of him, the sword in the right hand [14]. The sources put no exact angle on the sword.
  From the short thrust that follows, the fitting hold is: hand by the right hip, elbow bent, **point forward** past the edge of the shield.
- **Attack.** Punch with the shield, step with the right foot, stab up from below [14]. Vegetius: recruits learned to stab, not to cut, because a stab of two inches kills and the body stays covered, while a cut bares the right arm and side.
  He says this drill at the post served gladiators too, and that it taught them to advance and to retire [15]. Polybius does say that the sword was used for cuts as well as thrusts [16].
- **Warding.** With the shield. A small movement meets the blow with its rim or face, and he punches or closes in the same motion [14][16]. **No source found says that a gladius regularly parried.**
  So a ward with the short blade should be a last resort, for when the shield is pulled away, hangs low or comes too late.

## What they do today

Since issue 265. Measured with `node tools/showcase-balance.ts 1v1 40 knight NAME`: 80 duels against each opponent, distance between the two men's middles in arena units. One unit is about 0.7 m, if Corvin is 1.8 m tall.

| Against | Apart while neither strikes (median) | Corvin's blows begun where the other could not begin one | Blows at him: warded | dodged | hit |
| --- | --- | --- | --- | --- | --- |
| Varro | 3.14 | 32% | 23% | 13% | 64% |
| Astrid | 3.22 | 30% | 19% | 19% | 60% |
| Drusus | 2.64 | 0% | 11% | 11% | 75% |
| Brutus | 2.82 | 0% | 19% | 13% | 65% |
| Kalypso | 2.87 | 0% | 7% | 8% | 84% |

1. **He keeps his distance** from sword and axe. Drusus' chain, Brutus' haft and Kalypso's leap reach as far as he does, so there is none to keep.
2. **His sword is longer than the short one.** From grip to point: Corvin 1.52, Varro 1.31, Kalypso 1.14. Varro's blade would be about 82 cm in life, far more than any gladius; it stays so.
3. **He wards with the strong of the blade,** blade on blade. What gets through is mostly what no blade stops (kicks, hooks, chain, bolts) or comes while he strikes himself.
4. **He holds the sword in both hands,** up in the roof guard, and passes through ox and plough. One hand only for lunge, charge and kick; in the half-sword thrust the left takes the blade.
5. **He steps back or aside,** if he has breath, free feet and room behind him.
6. **Varro's sword is low at his right hip, point forward** past the edge of his shield. His blade turns a light blow only when the shield is away, and then seldom.
7. **He does not hammer at a tall shield.** After a blow or two he kicks it, puts his shoulder to it, or threatens a cut from above and cuts low, and strikes when it is out of the way.

Before that he stood at 2.55 from Varro, began 6% of his blows out of the other's reach and warded 5% at most.

## What was to change

The rule is for **whoever fights with a two-handed sword**, not for Corvin by name. He is the only one so far. Exact work, numbers and checks: [issue 265](../issues/265-corvin-sword-fighting.md).

- **Hold:** both hands, sword up in the roof guard, passing through plough and ox. One hand only for the long lunge, the shoulder charge and the kick.
- **Distance:** just outside where the other man can start a blow and inside where he can start his own.
- **Answers to a blow:** ward with the strong of the blade, step back so that it falls short, or step off the line. Sometimes he is too late.
- **After it:** an answer of his own while the other is open.
- **Sword:** a tiny bit longer, 1.42 → 1.52 (about 1.35 m in all, blade about 1 m: still within the real sizes).
- **More attacks,** each from a source above: answer from the ward, high crosswise cut, one-handed lunge, cut while stepping back, half-sword thrust.
- **Varro:** point forward by his right hip; the shield still does the warding, the blade only when the shield is not there.

## The other champions: stepping back and dodging, not yet

The user wants every champion to have the chance to step back or dodge when it is possible, but **they are not to be reworked for it yet**. It waits in [issue 266](../issues/266-dodge-for-every-champion.md) until the user says so.
Whoever builds it for Corvin should therefore build the rule so that a fighter joins by having the clip and a line of numbers. The ideas below are design, not research.

| Champion | What would suit | When it is not possible |
| --- | --- | --- |
| Varro (sword, tall shield) | A short step back behind the shield, mostly from what a shield can't stop: kick, hook, chain | Rarely otherwise: the shield is his answer |
| Astrid (axe, round shield) | A step back or aside from heavy blows, then the axe | While she hooks a shield |
| Drusus (flail, round shield) | A step back to keep the chain's distance | While the ball is swinging |
| Brutus (war hammer) | A slow, early step back; the shaft as a ward is a question of its own | With the hammer up, or stuck in the sand |
| Cassius (heavy crossbow) | A step back or aside from whoever reached him | While he aims or draws |
| Kalypso (sword and dagger) | Ducks already; a quick side step would fit her best of all | In the middle of her leap |

For all of them: never while striking, reeling, knocked down, out of breath or with the wall, a friend or an enemy behind them. It costs breath, it can come too late, and never twice in a row.

## Sources

Read on 2026-12-28.

1. Wikipedia, [Longsword](https://en.wikipedia.org/wiki/Longsword)
2. Cleveland Museum of Art, [Hand-and-a-Half Sword, 1916.1506](https://www.clevelandart.org/art/1916.1506)
3. myArmoury, [Call to Arms: The German Longsword](https://myarmoury.com/feature_arms_gls.html) (modern introduction)
4. Wiktenauer, [Sigmund ain Ringeck, translated by Christian Trosclair](https://wiktenauer.com/wiki/Sigmund_ain_Ringeck/Christian_Trosclair) (15th century)
5. Academy of Historical Fencing, [The principal guards in Meyer's longsword](https://swordfight.uk/principal-guards-of-the-longsword/) (after Meyer, 1570)
6. HEMA Penzance, [The Twelve Guards of Fiore's Longsword](https://hemapenzance.pages.dev/blog/the-twelve-guards-of-fiores-longsword) (modern, after Fiore, about 1410)
7. Science and Fiction, [A list of guards](https://science-and-fiction.org/swordfighting/guards.html) (modern)
8. HEMA Penzance, [Porta di Ferro](https://hemapenzance.pages.dev/blog/porta-di-ferro-the-iron-gate-of-fiores-longsword) (modern)
9. Scholar Victoria, [Meyer's Longsword: On Parrying](https://scholarvictoria.com/2015/12/23/meyers-longsword-on-parrying) (modern)
10. Wikipedia, [German school of fencing](https://en.wikipedia.org/wiki/German_school_of_fencing)
11. HEMA Penzance, [Half-Sword and Mordschlag](https://hemapenzance.pages.dev/blog/half-sword-and-mordschlag-the-longsword-in-armour) (modern); Wikipedia, [Half-sword](https://en.wikipedia.org/wiki/Half-sword), [Mordhau](https://en.wikipedia.org/wiki/Mordhau_(weaponry))
12. Science and Fiction, [Tactics in One-handed vs. Two-handed Sword Combat](https://science-and-fiction.org/swordfighting/one_vs_long.html) (modern)
13. Science and Fiction, [Phases of an exchange](https://science-and-fiction.org/swordfighting/phases.html) (modern, cites Meyer)
14. Wikipedia, [Gladius](https://en.wikipedia.org/wiki/Gladius) (its section on use follows N. Fields and Vegetius)
15. Vegetius, [The Military Institutions of the Romans, book 1](https://archive.org/stream/pdfy-sOkC3FmoLlr4C6zz/The+Military+Institutions+Of+The+Romans+%5BDe+Re+Militari%5D_djvu.txt), the post exercise and the chapter after it (Clarke's translation)
16. Polybius, [Histories, book 18](https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Polybius/18*.html), chapter 30

The sources disagree on names: Vadi calls Donna what others call Finestra [7]. And [5] speaks of crossed hands in every guard, which fits ox on the right side but not the usual hold.
