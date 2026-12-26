---
title: Cut the dead time after a dash
status: done
depends_on: []
priority: 68
tokens: 10k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#161--cut-the-dead-time-after-a-dash) for bouts from the first dash on.

**Done when:** Dead time is under 15% for greatswords and 10% for the rest, inside the weapon balance limits.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

The version on `fight/161` was ported into `engine/sim-core.js`, `sim-actions.js` and `sim-decisions.js`, with three changes:

- A shooter or caster who breaks away from a crowding blade also gets the quick draw, and it is twice as fast (was 30% faster).
- Arena weapon damage was retuned (`data.js`, listed in `docs/mechanics.md`) to hold the weapon spread. Unrated Fight Sim bouts use
  the same numbers: in `tools/hades-balance.js` the Marksman went from 53% to 43% wins and the Breaker from 51% to 55%.
- A locked or shackled foe cannot dodge, Keening is 40% and The climb burns 50% (were 30%), so every signature mirror stays
  within 50–75%.

Measured over every weapon pairing, dead time at levels 20 and 50 is 3.8% and 3.6% of a bout (greatsword 3.0% and 3.4%), and no
weapon is over its target. The weapon win spread in `arena-balance.test.ts` is 8.1 points (limit under 9, before 7.7). At level 12,
before the first dash, crossbow and pilum are still about 11%, as they were before this change. The measuring scripts were
temporary and are not in the repository.

The sword went from 13 to 14 damage, so it no longer matches the Pack's number: at 13 it won 39% and `tribune@3` failed.
