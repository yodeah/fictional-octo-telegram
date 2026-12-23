---
title: Better fallen poses and rare finishers
status: open
depends_on: []
priority: 2.0
tokens: 15k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** deaths look different by weapon, and now and then one is unforgettable.

## What happens now

There is one fall: `anim === 'dead'` in `posture` (`p.fall`, 6–8 frames, 0.6 s), turned to face the blow, with a body thrown by `vx, vy` and a blood burst. Issue 072 fixes how the body lies. The killing blow plays at 0.3× speed for 1.1 s, long enough to see more.

## What to do

1. `deathKind(e, duel)` in `render.js` from the killer's weapon and move (`blowKind` of issue 071, if done): `cut`, `point`, `blunt`, `magic`, `shot`.
2. Four falls in `sprites.js`, passed as the `shape` of `dead`: spin and drop (cut), fold over the point, then to the knees and forward (point), thrown flat on the back (blunt), crumple (magic, shot). 8 frames each.
3. Rare finishers, 1 in 12 deaths of a non-monster, from `hash` of the seed and time so a replay shows the same: a helmet knocked off and rolling, a weapon left standing in the body (spear, trident, arrow), a severed crest or shield arm for heavy axes and falxes. Severing at most 1 in 40.
4. Loose pieces are simple sprites with a short flight that end in the decal layer.
5. Keep `deathKind` and the choice of finisher in one place, so issue 015 can force the rarest.

## Watch out for

- AGENTS.md: brief, stylized, no close-ups. After the fall the body lies still.
- The cache: `dead` frames multiply by five. They are used in few facings, so watch `stats()`, not the theory.
- Pack fights: creatures keep their own falls.
- With `prefers-reduced-motion`, use the plain falls.

## Done when

- In 20 seeded deaths the kinds are easy to tell apart, one or two are special, and no weapon or limb floats.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch deaths by a sword, spear, maul, bow and staff. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
