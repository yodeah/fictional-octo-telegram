# Fight loop log

One line per round. Odd rounds are LOOK, even rounds are FEEL.

| Round | Focus | Problem | Result |
|---|---|---|---|
| 1 | LOOK | No tool could save fight pictures, so nothing could be compared before and after | Shipped: `idle/tools/fight-capture.ts`. No change in the game. Leads seen, not yet tried: the white impact ring and burst cover the struck fighter (LOOK); a raised maul jumps to the end of its swing in one frame (FEEL) |
| 2 | FEEL | About four hits in five drew no reaction: the swing and stagger poses hid the recoil, so a maul landed on a body that did not move | Shipped: a struck body is thrown over its feet along the blow, in any pose (drawing only). Leads seen, not yet tried: the cut smear and white burst hide the struck fighter (LOOK); the spear passes through the body and stays there (issue 163, FEEL); the killing blow freezes on a victim still standing (issue 185, FEEL) |
