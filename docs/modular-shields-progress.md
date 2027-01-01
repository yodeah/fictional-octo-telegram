# Modular shields: progress

**Status:** done, live as `74551e1` · branch `claude/modular-shields` in `.claude/worktrees/modular-shields`, from `82135d9` · issue [279](../issues/279-modular-shields.md)

**Scope:** sword, axe and flail each with Varro's tall, Astrid's round or Drusus's round shield (nine pairs) in the 3D showcase creator. Hammer, twin blades and
crossbow keep their sets, empty hands stays a neutral preview. Named fighters, enemies, clips, timing and the original results don't change.

**The plan file was not delivered.** `modular-shields-plan.md` came with neither the prompt nor the repository. The gates below are taken from the execution prompt.

## Gates

- [x] A · Baseline recorded and the earlier investigation checked against HEAD
- [x] B · Any of the three shields assembled onto any of the three rigs: transform, normals, triangles, bounds, cache. Defaults take the old path
- [x] C · Rules, weight, blows with the shield, contact surface and fallen shield follow the shield that is drawn. Selector, portrait, save and reload
- [x] D · Tests and coverage, nine pairs looked at in 3D, phone and desktop, a finished team bout, docs, commit, live check

## Decisions

- Three separate facts: the shield model (`varro`, `astrid`, `drusus`), its rule type (`scutum`, `round`) and the bone it hangs on, which is read from the vertices.
- An old save, an unknown shield or one that doesn't fit the weapon gives the weapon's own shield. A shield picked on purpose survives a change between the three weapons.
- Damage of blows with the shield stays that of the weapon's list. Their push, reel and pause follow the mass, by the formula of `tools/gladiator/weights.cjs`.
- Health and pace come from the weapon. No balancing.

## Log

**2027-01-01 12:43 +0100 · A done.** In `custom-{gladius,axe,flail}` every shield vertex hangs on bone 26 alone, no triangle crosses pieces and `rest[26]` is there, rigid and without roll.
Baseline: SHA-256 traces (events, life, places, touches) of 16 original pairings at seeds 3, 11 and 29, all finished. Measured over every clip: after a fall from the knees a
foreign shield would end up to .2 sunk or afloat, as the three differ in depth, so a lying shield needs to settle. `git fetch` fails on a broken local ref; `git fetch origin main` works.

**2027-01-01 12:53 +0100 · B and C done, D checked up to the commit.**

- `live-shield.js` joins two packs in 16 to 25 ms. All nine lie within the tolerance of the original boards and come to rest on the sand as the old shields did.
- 48 traces of the originals (16 pairings, seeds 3, 11, 29): identical to the baseline, before and after. Custom fighters with the weapon's own shield: identical at seed 7.
- `tests/showcase-equipment.test.ts` (9 tests, 13 s) and two more in `showcase-creator.test.ts` pass. Typecheck and build pass.
- The spot of a stopped blow lies .02 to .10 (median) from the drawn shield for every pair. A few blades start behind it, as often with the original shields: [280](../issues/280-blades-behind-shields.md), left alone since a fix would change the named fighters' bouts.
- Looked at: all nine in idle, run, guard, blows, bash and both deaths; frame by frame contact against Kalypso and Brutus; the editor at 375 × 812 and 1280 × 800; quick changes, save, reload and portrait.
- Played to the end on the page: axe with tall shield in a 2 v 2 (25.8 s, 375 × 812), flail with tall shield against Brutus, sword with Drusus's shield against Azramel, axe with tall shield against Corvin. No errors.
- **Not measured:** real frames per second and play at normal speed. The browser pane was hidden and held the page at 1 fps, so the page was driven on a virtual clock. No iPhone check.

**2027-01-01 13:00 +0100 · D done.** `74551e1` passed the hook: 1,148 tests, 172 of 172 changed lines covered. Pushed to `main`, Pages run 53135180063 succeeded, and the six changed page
files served live equal the commit. On the live page a flail with Varro's shield fought Kalypso to the end (42.1 s, no errors). A new shade, a hunt and a finished Fight Sim bout were checked
in the preview beforehand.

**Left:** look at it at normal speed on a desktop and an iPhone. [280](../issues/280-blades-behind-shields.md) is the only follow-up.
