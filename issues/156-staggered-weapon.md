---
title: Rest a staggered fighter’s weapon on the sand
status: done
depends_on: []
priority: 10.0
tokens: 3k
tags: [done]
source: tasks.md
---

Follow the [arena review prompt](../tasks.md#156--rest-a-staggered-fighters-weapon-on-the-sand) for staggered fighters.

**Done when:** No weapon goes below the sand while a fighter is staggered.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.

## Result

Commit `3eb8141`, deployed to GitHub Pages (run 51651747209).

A staggered fighter's weapon now tilts up about the hand until its point rests on the sand. Broad blades and bows
lie flat, flails, the lash and the sling drape on the sand, and weapons carried on the back stay above it. The
Bellows Keeper's hammer and hook no longer sink while it is staggered.

**What to try:** in `idle/`, `npm run build && npm run preview`, open Fight Sim, give a fighter a Spear or Flail and
watch when STAGGERED shows.

**Checked:** the lowest drawn point of all weapons and unique looks, held and on the back, on four fighter rigs in
16 facings is at or above the sand (measured with a scratch script; flat discs such as mace heads reach up to .04
below in screen terms). `idle/tests/stagger.test.ts` keeps the held point above the sand. Before and after pictures
and live Fight Sim staggers at 375 and 1280 px.

**Not checked:** real phones; every weapon in every facing by eye (samples only); the Bellows Keeper in a live bout;
Safari and Firefox. The fall after a stagger still starts from the standing pose, as before. The Gate Hound's heads,
and slightly the Tomb Brute and Grave Wisp, still measure below the sand when staggered; they carry no weapon.
