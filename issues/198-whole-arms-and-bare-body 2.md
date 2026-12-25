---
title: Make the unarmored gladiator whole
status: done
depends_on: []
priority: 112
tokens: 3k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** a gladiator without armor has one connected body, and no arm in the game has black holes.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

Two separate faults in `idle/public/engine/sprites.js`:

- `drawLimb` fills the arm's contour and its three joint circles as one path. The contour can wind the opposite way to the circles, so they cancel and leave a hole with the ink showing. It affects every champion body, armored or not.
- With `appearance.bare`, the torso is one capsule from waist to chest. It has no shoulders, so from the front and back the arms hang in the air.

## What to do

1. In `drawLimb`, fill the contour and each circle separately. The outline stroke stays as it is.
2. Draw the bare torso from the same masses as the armored one (hips, waist, ribs, shoulders, neck), a little narrower for women and nonbinary gladiators as today. Share the list instead of copying it.
3. Add the chest and stomach lines the leather body has. Close the loincloth at the back, so nobody is bare from behind, and keep the chest band.
4. Check the preview on the new-gladiator screen, the portrait and the Crossing fight.

## Done when

- In 16 facings of guard, run, hurt, stagger and fallen, no arm shows a hole and both arms touch the torso, for all three genders.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `d76e080`, pushed and live on `/idle/`.

- Arms: the contour and each joint circle are filled on their own, so no more black holes.
- Bare body: it uses the armored body's list of masses (ribcage narrower for women and nonbinary gladiators), with chest
  and stomach lines in front, shoulder blades behind, a loincloth all the way round and the chest band kept. The top of
  each thigh is loincloth colored too, so a fallen body is not bare across the hips.

**Try:** `npm run build && npm run preview` in `idle/`, then **Enter Lanternfall**, make a gladiator, start a hunt and
turn the figure on the **Pack** screen.

**Checked:** `npm test` (318), `npm run typecheck`, `npm run build`. In 16 facings of guard, run, hurt, stagger and fallen
for all three genders, every bare figure is one connected shape (18 of 240 were split before). Armored fighters in all
20 armors are pixel for pixel the same as with only the arm fix. Looked at the new-gladiator screen, the Pack portrait, a
live hunt, the Tollkeeper duel and a Fight Sim bout to its end, at phone and desktop sizes.

**Left unchecked:** a real phone. The only console error was the browser pane failing to register the service worker.
The Tollkeeper duel was reached by editing a test save, and was not watched to its end.

**Note for later:** during this work the local ref of `claude/idle-rpg-6210f4` was found renamed to
`idle-rpg-6210f4.lock` (not by these commands). No git process held it and it matched the pushed head, so it was renamed
back. `.git` also holds an `index 2`, which looks like a file sync copy.
