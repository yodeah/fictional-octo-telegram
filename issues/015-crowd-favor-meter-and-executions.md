---
title: Crowd favor meter and executions
status: open
depends_on: [17]
priority: 2.3
tokens: 22k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** the crowd takes sides: big moments fill a favor meter, and a full one earns a rare execution.

## What happens now

`render.js` has a mood only for show: `excitement` rises with `thrills` per event and drives the crowd. The sim knows nothing of it. Issue 017 adds the finishers this needs. The premise and art rules ask for rare, short executions.

## What to do

1. In the sim, for rated and unrated 1v1 and 2v2, but not packs: `f.favor` from 0 to 100. Gains: stagger 22, wall slam 25, guard break 14, perfect block 12, combo 15 (if issue 050 is done), rear hit 8, a kill in 2v2 20. Loses 3 a second after 4 quiet seconds.
2. At 100, emit `favor`: "THE CROWD IS YOURS". The next killing blow by that fighter within 12 s sets `execution: true` on the `death` event. Favor never changes damage or who wins.
3. The renderer plays issue 017's rarest finisher for an execution, with 0.6 s more slow motion, the crowd on its feet and the loudest roar if sound exists (issue 008).
4. A thin gold meter under each life bar in `FightView`'s HUD and the Fight Sim's cards.
5. About one bout in eight should end in an execution. Measure it over 400 bouts and tune the gains.

## Watch out for

- A new field on the `death` event and a new event change the identity HASH although no bout ends differently. Prove that by comparing winners and times of the 100 bouts before and after, then re-pin.
- Skipped bouts show only the death, so the execution must work from that event alone.
- Fights stay idle: no button.

## Done when

- The measured rate is 10–15%, winners are unchanged, and the meter is readable at 375x812.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch ten bouts. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
