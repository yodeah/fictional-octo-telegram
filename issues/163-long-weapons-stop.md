---
title: Stop long weapons at the body
status: done
depends_on: []
priority: 87
tokens: 6k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#163--stop-long-weapons-at-the-body) for spears, tridents, tide lances and rapiers up close.

Apply the distance-based grip through guard, movement, windup, release and recovery. Keep the point
clear before the strike, then meet the actual target at contact. A close jab should read as a jab.
Check the grip against the opponent in front, including when a second enemy is closer behind the fighter.
Keep damage, timing and bout results identical.

**Done when:** A long weapon never comes out of the target’s back. In Fight Sim use Sun & Tide seed 36,
set both weapon slots to war maul for the first fighter and spear for the second. Compare the first
thrust eight playback frames before the 18-damage hit, at contact and through recovery. Show the matched
before and after images at both sizes. Check the three ranges in the linked plan for all four weapons.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

`3f61018` uses the front opponent's distance to draw three grips and the struck fighter's distance at contact.
Try Sun & Tide seed 36 with war maul versus spear in both slots. The first 18-damage thrust reaches the torso.
All 701 tests passed in a tracked-files snapshot, with full coverage of changed lines. Checked the game at
1280 × 800 and 375 × 812 in Chrome, including creating a shade, hunting and playing through the bout.
The three distances for all four weapons were checked in the rig tests. Physical phones were not tested.
