---
title: Techniques work on hunts
status: open
depends_on: []
priority: 4.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the techniques you unlock with stat points also help on hunts, where most of the game is spent.

## What happens now

`milestones.ts` has 22 techniques in six branches. They reach the arena through `stats.milestones` in `fighterFrom`; the idle formulas in `combat.ts` never read them. A Strength 10 + Defence 10 shade gets Shield Bash and nothing changes on the
hunt, where a player spends nearly all their time.

The hook exists: `HuntSignature` in `signatures.ts` (`power`, `foeDps`, `leech`, `crit`, `glance`, `execute`) is already read by `swing`, `dps` and `huntInfo`.

## What to do

1. Add `hunt?: HuntSignature` and a short `huntText` to each `Milestone`. Small numbers, about 1% each, 1.5% for rank 70:
   - Damage (`power`): Heavy Hand, Follow Through, Sunder, Earthshaker, Find the Gap, Master's Timing, Counter Bash, Shieldbreaker, Snap Draw, Deadeye, Ash Step, Echo.
   - Glances: Sure Cut `glance: .27`.
   - Damage taken (`foeDps` 0.985–0.99): Shield Bash, Driving Bash, Brace, Steady Guard, Hold Fast, Pinning Shot, Ward, Second Wind, Last Stand.
2. Write `combine(...sigs)`: multiply `power` and `foeDps`, take the highest `glance`, add `crit` and `leech`, keep one `execute`.
3. Merge them in `combatOf` for shades only. Techniques must fit the weapon: ranged ones need a ranged weapon in hand, shield ones a shield.
4. Show "On hunts: …" under each technique on the Techniques page, and one line in the enemy dialog ("Techniques: +4% damage, −2% taken").
5. Test: a level 60 preset of each path gains 3–8% kills an hour, and no single technique gives more than 2%.

## Watch out for

- `combatant()` is shared by enemies and bots. Don't put it there, or the whole world shifts.
- The arena must not count them twice: `fighterFrom` reads `signatureOf`, not the combined value. Keep it so.
- The pace of levelling rises a little. If issue 028 is done, check its targets still hold.

## Done when

- Unlocking a technique changes the hunt's odds, and the page says by how much.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch the odds before and after spending a point in the preview. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
