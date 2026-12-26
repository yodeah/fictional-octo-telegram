---
title: Cut the dead time after a dash
status: in-progress
depends_on: []
priority: 68
tokens: 10k
tags: [open-issue, in-progress]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#161--cut-the-dead-time-after-a-dash) for bouts from the first dash on.

**Done when:** Dead time is under 15% for greatswords and 10% for the rest, inside the weapon balance limits.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Not merged. A version is on the local branch `fight/161` (commit `c4a039a`, not pushed): between gladiators a dodge leaves the
dodged fighter open, blades slip round a swing and strike back, and shooters answer with a quicker shot.

| Level | Dead time before → after | Median bout |
| --- | --- | --- |
| 20 | 15.5 → 4.3% | 20.7 → 17.9 s |
| 50 | 14.6 → 4.4% | 24.2 → 21.3 s |

Still to fix:

- `arena-balance.test.ts`: at level 30 the weapon win spread is 9.8 points (limit under 9, unchanged game 7.7). The test stops there,
  so its draw and bout-length checks have not run.
- `signatures.test.ts`: `tribune@3` wins 48% of its mirror over 64 bouts (needs 50–75%). Over 256 bouts it was 60% before and 62%
  after, so this may be noise. Later uniques were not checked.
- Pilum is over its dead-time target by under 1 point at levels 20 and 50.

Nothing was checked in a browser. The measuring script was temporary and is not in the repository.
