# Ash & Obol: prompts for the next stages

**Next big feature:** the Catacombs run mode. Its prompt and status are in
[catacombs-build.md](catacombs-build.md).

## Arena fight: finish round 1 — next

This prompt stands alone; it does not use the block further down.

> Finish round 1 of the arena fight work in `/Users/anemeth/Documents/ChatGPT/gladiator 3d manager`, on `claude/idle-rpg-6210f4`. Read `AGENTS.md` first. Do these four issues one at a time, without subagents, and commit, push and deploy each before the next: 153 (dress the fighters' backs), 181 (close the armor at the waist), 076 (stop a dead caster's bolt killing the winner), then 161 (cut the dead time after a dash). For 161 a version is already on the local branch `fight/161`; the Result section of `issues/161-dead-time-after-dash.md` says what still fails. Rebase it and make the failing tests pass without loosening them. The commit hook rejects `sim.js` and `sprites.js` because they are over 1,000 lines: for these four issues only, you may commit with `--no-verify` after `npm run architecture`, `npm run typecheck`, `npm run build` and `npm test` all pass. Every other commit goes through the hook. Check each change in the preview at 375x812 and 1280x800, including `fight.html?seed=3`. Do not start other issues. At the end, report, and give me a prompt for splitting the oversized engine files (milestone G in `docs/architecture-plan.md`), which has to happen before round 2 of `docs/arena-parallel-prompt.md`.

Stages 1 and 2 are live at https://yodeah.github.io/fictional-octo-telegram/idle/: the offline grind,
watched hunts in the arena (the sim's `stats` block, `rules/build.ts`, `FightView`), the Cinder Pit
(stakes on random bouts), the Infamy board (bots only so far), the painted menu and a PWA that
installs on an iPhone and picks up each deploy.
Paste one prompt per new session, in order. Each starts in the same worktree and ends deployed. The
backend (plan §14) stays out of scope.

Every prompt starts with this block:

> Work in the worktree `/Users/anemeth/Documents/ChatGPT/gladiator 3d manager/.claude/worktrees/idle-rpg-6210f4` on branch `claude/idle-rpg-6210f4`. The game is the Ash & Obol PWA in `idle/` (React + Vite + TS); the rules live in `idle/src/rules/`. Read `AGENTS.md` and the plan section named below in `docs/idle-rpg-plan.md` first. No backend work. When done: run `npm test`, `npm run typecheck` and `npm run build` in `idle/`; play it with `npm run preview` (port 8164) and check the console; commit; push the branch; then deploy with `gh workflow run pages.yml --ref swords-and-sandals` (a push to this branch alone doesn't deploy), wait for the run to succeed and check `/idle/` live. Commit, push and deploy after each playable step so I can check it on my iPhone, and check every screen at 375 px with no sideways scrolling. Remove anything you implement from `ideas.md` and add new ideas you notice. When the context fills up or the stage is done, give me the next stage's prompt.

## Stage 2: watch your hunts in the arena (done)

Shipped in `7c8ef7b`, with the phone and PWA pass, the menu art, the Cinder Pit and the Infamy board
after it. Calibration notes for later stages: watched kills take 1.3–1.9× the idle formula's time
(ENGAGE is too high), and bow mirror bouts run about 100 s. Both are at the top of `ideas.md`.

## Stage 3: PK in the Gloam, 1v1 (plan §5, milestone 8, first half) — next

> [block above] Add PK against the 240 bots, 1v1 for now, so my Infamy on the Highscores board finally moves. Split gold into the purse and the Vault (1% deposit fee). Add 4 grudges a day reset at 00:00 UTC, the 12 h Bloodmark (2.5× losses, no deposits), new-shade protection (72 h and below CL 10), level brackets with the XP and Infamy factors, and gold-loss caps. Build each bot's fighter with `rules/build.ts` from its archetype, kit and tier, and fight it as a watched bout on the map of the zone it hunts, with the seed drawn from the save. Add bot attacks on me while I'm away, applied in time order, with a Watch button for the last 10. My `shade.infamy` feeds the Infamy board; switch the bots' board numbers to the same rules if that's cheap. Test every rule in `idle/tests/`.

## Stage 4: the Pale Coliseum, your Sworn and 2v2 PK (plan §6, milestone 7)

> [block above] Add the Pale Coliseum: six tiers of five named NPC gladiators, climbed one rung at a time. Each fight is a watched sim bout with seeds drawn from the save. Add first-clear gold and arena marks, three paid repeat wins a day, a guaranteed tier item from each final rung, a quartermaster who sells charms for marks, and Varro and Cassian at the top. Let me recruit a Sworn companion here. Add the Coliseum board to Highscores, with bots placed on it by level. Then turn on 2v2 PK in the Gloam: me and my Sworn against a bot and theirs, for one grudge.

## Stage 5: save codes and device accounts (plan §12, milestone 2)

> [block above] Add an export/import save code (`AO1.` + base64url JSON + CRC32) on the Shade tab, so I can move my shade between phone and laptop. Then add the device-only accounts from §12 (PBKDF2, several shades per device, with the plain "not real security" warning), migrating the current localStorage save into IndexedDB.

## Stage 6: the Ledger market (plan §9, milestone 9)

> [block above] Add the Ledger: buy and sell limit orders with price-time matching, partial fills, the 3% toll that is destroyed, the ½×–2× guide-price band, escrow and settlement in the Vault, 8 open orders and 7-day expiry. Bots act as market makers, with stock from their simulated drops, refreshed hourly and caught up on return. Test the matching against the §9 worked example.

## Stage 7: polish and phone pass (milestone 10)

> [block above] Do a polish pass: tap targets, frame rate during watched fights on a phone (the sprite cache and canvas size), landscape full-screen bouts, and a README section. Then work through the top of the Ash & Obol table in `ideas.md`.
