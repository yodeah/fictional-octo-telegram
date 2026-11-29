# Ash & Obol handoff

Worktree `idle-rpg-6210f4`, branch `claude/idle-rpg-6210f4`. Run checks in `idle/`.

- [x] Add the searchable encyclopedia, illustrated stage guide, optional in-game walkthrough, and encyclopedia maintenance instruction. Commit `bbd0deb`. Tested creating a shade from the guide, following the tour to Shade, leaving it, starting a hunt and completing a browser bout.
- [x] Record the eternal-combat theme in AGENTS.md and apply it to registration, the menu and the ferry quest. Give new gladiators an empty pack and loadout. Preserve existing equipment and provide a default appearance for old saves. Commit `d4b863d`.
- [x] Add skin tone, hair style, hair color and gender to creation and save them. Show linen undergarments when armor is removed. Verified the returning preview pixel-for-pixel in reduced-motion Chrome at 375 px, the initial bare-handed hunt, tests, typecheck, production build and Fight Sim.
- [x] Put animated enemy portraits on Hunt and show the first five kill cycles in a compact fight scene with an expandable view. Drive it from the existing hunt phase and keep combat rewards under the farming rules.
- [x] Verify the fifth-to-sixth kill transition, expanding and closing the viewer, stage-specific backgrounds, reduced motion, desktop and phone layouts, and console output. Update the encyclopedia and this checklist before committing.
- [x] Run the 49 tests, typecheck and production build. Browser verification used local Chrome at 375 px (phone emulation) and 1280 px.

For a future change, start with `git status -sb` and the branch log for its current pushed tip. The automatic viewer counts five kills from the moment a target is selected. Reloading preserves that count. The separate arena exhibition remains available.

Launch the RPG with `cd idle && npm run build && npm run preview`. The production preview defaults to port 8164. Open the standalone arena with `open index.html` from the worktree root.
