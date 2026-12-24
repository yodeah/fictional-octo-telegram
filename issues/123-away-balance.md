---
title: Show the net change in obols after a return
status: done
depends_on: []
priority: 10.0
tokens: 4k
tags: [done]
source: tasks.md
---

Follow the [playtest prompt](../tasks.md#123--show-the-net-change-in-obols-after-a-return) for While you were away. The signed total reconciles with the purse across merged reports.

## Result

Commit `b883f46`, pushed and deployed (Pages run 51620639297; the live `/idle/` page serves `index-DwIIV_W2.js`).
While you were away opens with the signed net obols, the purse before and after, and the hunt, full-Pack sales,
raids, fall loss and anything earned since you returned.

**Try:** `npm run build && npm run preview` in `idle/`, start a hunt, leave the game closed for a while, reopen it
and add up the lines under **Net obols**.

**Checked:** 295 tests, typecheck and build. In the preview, with injected saves, at 375×812 and 1280×800: hunt
with raids (the reported loss), raids only, all draws (bouts forced to their time limit in the page), full Pack,
a fall that takes earlier run earnings, and two absences with live play between (absences simulated by moving the
page clock). Net matched the purse and the lines summed to it. A raid replay, a rival fold, dismissal, a new shade's
hunt and a Fight Sim bout to victory ran with no console errors. The second-absence and replay steps were not
all repeated at both sizes: live "Since you returned" and the replay were checked on the phone size.

**Left unchecked:** a real phone, a real absence with the screen locked, and the Ferryman's Lantern 48 h cap.
