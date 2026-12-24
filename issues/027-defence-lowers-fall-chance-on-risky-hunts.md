---
title: Defence lowers fall chance on risky hunts
status: done
depends_on: []
priority: 6.0
tokens: 5k
tags: [done]
source: ideas.md
---
**Goal:** Defence makes a risky hunt safer, so a sturdy build is the one that dares more.

## What happens now

`huntInfo` in `idle/src/rules/farm.ts` sets `fall = fallChance(hurtShare)`, and only the share of life a kill costs counts. More Defence means slower kills, so more blows taken. Measured with
`sampleShade` blades that move points between Attack, Strength and Defence:

| Hunt | Defence 10% of points | 25% | 40% | 55% |
| --- | --- | --- | --- | --- |
| Level 40, Forge Thrall | 9.3% a kill | 9.6% | 10.4% | 13.5% |
| Level 40, Hollow Duelist | 18.6% | 20.4% | 22.9% | 26.8% |
| Level 62, Grave Warden | 25.4% | 26.4% | 28.7% | 32.3% |

## What to do

1. Add `steadiness(stats, level)` = `min(1, d / (level × 0.5))` and multiply the fall chance by `1 − 0.6 × steadiness`. By hand, the Forge Thrall row becomes about 7.9%, 5.8%, 4.2%, 5.4%.
2. `huntInfo` only gets a `Combatant`. Add an optional `steady` field that `combatOf` fills for shades, next to `mend`. Bots and enemies stay without it.
3. Keep a floor of 1% a kill for any risky hunt.
4. Show it on the enemy dialog's odds: "Your Defence halves the risk of falling" with the real figure.
5. Tests in `tests/risky.test.ts`: at equal level a 40% Defence build falls less often than a 10% one on all three hunts above, and safe hunts stay at 0.

## Watch out for

- `dangerous` and `risky` depend on `hurtShare`, not on the fall chance. Leave them, or `betterHunt`, the Gaoler's tasks and the bots change too.
- Two profiles in `tools/pacing.js` matter: "Reckless" (216 falls in 90 days now) and "Tank".

## Done when

- The table above, measured again, falls from left to right up to 40%, and `docs/mechanics.md` has the formula.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `e95bb63`, pushed and deployed to Pages (run 51556701307); the live `/idle/` page serves the new build.

**One change from the spec:** `steadiness` is `min(1, (d − 1) / (level × 0.5))`, not `d / (level × 0.5)`. Every shade
starts with 1 Defence, which at level 1 is already more than half the level, so the written formula gave every new
shade the full 60% cut and no hunt read "Deadly" for it. To go back, drop the `- 1` in `steadiness`
(`idle/src/rules/combat.ts`).

The table above, measured again (Attack and Strength split evenly, `sampleShade` blade gear):

| Hunt | Defence 10% of points | 25% | 40% | 55% |
| --- | --- | --- | --- | --- |
| Level 40, Forge Thrall | 7.6% a kill | 5.8% | 4.5% | 5.2% |
| Level 40, Hollow Duelist | 15.7% | 12.8% | 9.8% | 10.6% |
| Level 62, Grave Warden | 21.8% | 17.7% | 13.0% | 12.7% |

**Pacing:** only "Reckless" moves. At 90 days it goes from level 59 to 40 and from 216 falls to 254, because its script
takes the best XP with under 10% to fall, and harder hunts now pass that line. With the old choice of hunts and the new
odds it reaches level 60. "Tank" is unchanged.

**Also:** a shade with full steadiness falls at most 36% a kill, so it never sees "Deadly" (50% and up). The new idea
about the Defence preview on Shade is issue 119.

**Try:** `npm run build && npm run preview` in `idle/`, put points into Defence on **Shade**, then on **Hunt** tap the
name of a risky enemy and read the line under its odds.

**Checked:** `npm test` (284 pass), typecheck, build, and in the preview (port 8165) a new shade, a hunt, the enemy card
at 375×812 and 1280×800, a 2v2 Fight Sim bout to the end and no console errors.

**Unchecked:** nothing on a real phone.
