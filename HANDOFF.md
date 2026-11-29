# Ash & Obol handoff

2026-11-29: the old Underworld Duel prototype is folded into the game. The engine is in `idle/public/engine/`, the Fight Sim is `idle/public/fight.html`, and there is no root `index.html`. Older entries below use the old paths.

Worktree `idle-rpg-6210f4`, branch `claude/idle-rpg-6210f4`. Run checks in `idle/`.

- [x] Add the searchable encyclopedia, illustrated stage guide, optional in-game walkthrough, and encyclopedia maintenance instruction. Commit `bbd0deb`. Tested creating a shade from the guide, following the tour to Shade, leaving it, starting a hunt and completing a browser bout.
- [x] Record the eternal-combat theme in AGENTS.md and apply it to registration, the menu and the ferry quest. Give new gladiators an empty pack and loadout. Preserve existing equipment and provide a default appearance for old saves. Commit `d4b863d`.
- [x] Add skin tone, hair style, hair color and gender to creation and save them. Show linen undergarments when armor is removed. Verified the returning preview pixel-for-pixel in reduced-motion Chrome at 375 px, the initial bare-handed hunt, tests, typecheck, production build and Fight Sim.
- [x] Put animated enemy portraits on Hunt and show the first five kill cycles in a compact fight scene with an expandable view. Drive it from the existing hunt phase and keep combat rewards under the farming rules.
- [x] Verify the fifth-to-sixth kill transition, expanding and closing the viewer, stage-specific backgrounds, reduced motion, desktop and phone layouts, and console output. Update the encyclopedia and this checklist before committing.
- [x] Run the 49 tests, typecheck and production build. Browser verification used local Chrome at 375 px (phone emulation) and 1280 px.
- [x] Shipped the hunt scene above as commit `5da8cb3`, pushed and redeployed.
- [x] Cut `maxHP` by 25% (`150 + 3 × level` instead of `200 + 4 × level`) so fights resolve faster. Both sides scale together, so hit chance, hurt-share and danger thresholds are unchanged — only time-to-kill drops, with kills/XP/gold per hour rising to match. The bare-handed starter fight (`enemyHP`'s special case for the first Restless Shade) had its own fixed 68 HP scaled to 51 to match, or the opening fight goes from "survivable bare-handed" to "too dangerous." 49 tests, typecheck, build and a browser bout verified.

For a future change, start with `git status -sb` and the branch log for its current pushed tip. The automatic hunt-scene viewer counts five kills from the moment a target is selected; reloading preserves that count. The separate Watch-a-kill arena exhibition is unchanged. If you touch HP, stats or level scaling again, check `enemies.ts`'s `enemyHP` special case for the first enemy — it's pinned to a fixed number, not derived from `maxHP`, so it drifts out of balance silently if `maxHP`'s formula changes again.

Launch the RPG with `cd idle && npm run build && npm run preview`. The production preview defaults to port 8164 (if that's locked by another process, reuse its own port — `vite preview` prints it). The Fight Sim is on the menu, at `/fight.html`.

## Next up — pick one from `ideas.md`, best score first

| Idea | Impact | Est. tokens | Score |
| --- | --- | --- | --- |
| Win odds on Gloam targets from a few trial bouts, like the Pit | 4 | 8k | 5.0 |
| Measure ENGAGE in the sim: watched kills run 1.3–1.9× the idle time-to-kill formula; tune it | 3 | 6k | 5.0 |
| Watched bouts fill the screen in landscape on a phone (rotate hint, hide the card chrome) | 2 | 4k | 5.0 |
| Cinder Pit highscores board: net winnings, biggest single win | 2 | 4k | 5.0 |
| Ferryman's Lantern: an upgrade that raises the offline cap from 24 h to 48 h | 2 | 5k | 4.0 |
| Draw Cinder Pit pairs whose trial odds land near-even (currently ~40% one-sided) | 2 | 5k | 4.0 |
| Tune bow mirror bouts: they drag to ~100 s in the sim before PK needs them | 3 | 8k | 3.8 |
| Daily login gift with a 7-day streak | 3 | 8k | 3.8 |
| Shareable bout codes: a seed plus both builds, so anyone can watch a fight | 3 | 8k | 3.8 |
| Compare a Pack item with the equipped item in its slot before swapping | 3 | 8k | 3.8 |
| Loadout presets: switch between a farming build and a PK build in one tap | 3 | 10k | 3.0 |
| Bout recap: damage by weapon, glances, blocks and stance breaks after each fight | 3 | 10k | 3.0 |
| 2v2 PK in the Gloam's regular target list, not just the Ladder (same recruited Sworn) | 3 | 10k | 3.0 |
| Bounties: put obols on a marked shade's head; bots claim them too | 3 | 12k | 2.5 |
| Feats (achievements) with titles shown on the highscores | 3 | 15k | 2.0 |
| Seasonal Infamy board that resets monthly | 2 | 10k | 2.0 |

`ideas.md` has the full list (lower-score items too) including the arena and Fight Sim items. Bigger, uncosted items still open from `docs/idle-rpg-plan.md`: the Pale Coliseum (a named-gladiator PvE ladder, separate from the PK Ladder already built), The Ledger (the player market), and save export/import codes.
