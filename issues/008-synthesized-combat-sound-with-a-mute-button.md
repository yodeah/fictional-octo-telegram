---
title: Synthesized combat sound with a mute button
status: open
depends_on: []
priority: 4.2
tokens: 12k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the arena has sound: steel, impacts, blocks, dashes, deaths and a crowd, with a mute button. No audio files.

## What happens now

There is no audio code anywhere. Both players of a bout already pass every event through one place: `handle()` in `useBout` (`idle/src/fight/FightView.tsx`) and `handleEvents()` in `engine/main.js`. Events carry what a sound needs: `hit`
(`heavy`, `critical`, `glance`, `style`, `damage`), `block` (`perfect`), `parry`, `swing` (`shape`, `heavy`), `dash`, `roll`, `blink`, `kick`, `stagger`, `guardbreak`, `shieldbreak`, `wallslam`, `support`, `death`.

## What to do

1. Add `idle/public/engine/audio.js`, a plain script like the others, exposing `HadesAudio = { unlock, onEvent, setMuted, muted, crowd }`. Load it in `loadHades` and `fight.html`.
2. Build sounds from oscillators and one shared noise buffer: swing (filtered noise sweep, lower for heavy), cut (short noise plus a low thump), blunt (low sine drop), block and parry (2–3 detuned metallic partials, brighter for perfect), arrow, spell
   (by spell color), dash, stagger, shield break, death sting.
3. Crowd: a quiet looped noise murmur that swells on staggers, guard breaks and kills. `render.js` already keeps `excitement`; use the same events rather than reading it.
4. Limits: at most 8 voices, the same sound not twice within 40 ms, ±6% pitch variation, a compressor on the output.
5. Browsers only start audio after a tap: create the `AudioContext` in `unlock()`, called from the button that opens a bout and from the first tap on the page. Suspend it on `visibilitychange` and when no `FightView` is mounted.
6. A mute button in `Watch`, on the live hunt, in the Catacombs' `fight-controls` and in the Fight Sim. Store it in localStorage under its own key, not in the save. **The live hunt on Hunt starts muted**, watched bouts start with sound.
7. Slow motion (`slow > 0`) lowers the pitch of new sounds a little.

## Watch out for

- Skipping a bout runs thousands of events: `onEvent` must not be called then, except for the last death.
- iPhone: the silent switch mutes Web Audio; that is expected. Test that sound returns after locking the phone.
- The service worker precaches the engine files (`pwa.ts`, `vite.config`); the new file must be included.

## Done when

- Every listed event is audible and distinct on desktop and on a phone, mute works and is remembered, and a 2v2 and a full Catacombs room stay free of crackling.
- No sound plays with the tab hidden or after closing a bout.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Listen to one sword, bow and staff bout. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
