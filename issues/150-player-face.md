---
title: Give the player a face
status: done
depends_on: []
priority: 8.3
tokens: 6k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#150--give-the-player-a-face) for every bout, hunt and preview with an unhelmeted shade.

**Done when:** Eyes, brows, nose and hair read from every facing, and nothing sticks out of the head.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `9c3163c`, deployed (Pages run 51742864891); the live `sprites.js` matches the commit.

**Try:** `npm run build && npm run preview` in `idle/`, start a hunt with no helmet on and tap **Watch a kill**. On the new-gladiator screen, switch **Hair style**.

**Checked:** 16 facings, three hair styles, the five skin tones, 105 and 46 pixels per unit, every hat, fallen and staggered poses; creation preview, hunt and watched kill at 375 and 1280 px; a Fight Sim 2v2 to the end; typecheck and 317 tests. The goggle lenses and the half mask's eye hole moved to meet the new eyes.

**Left unchecked:** real phones. Not every hat at every facing or at 46 pixels per unit: hats were compared mostly at three-quarter and front views. At 46 pixels per unit the eyes are only a few pixels wide. On the creation screen the bare-handed guard covers the mouth ([167](167-face-in-creation-preview.md)).
