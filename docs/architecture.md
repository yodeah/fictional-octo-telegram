# Architecture

How Ash & Obol fits together, and the rules that are easy to break without noticing. Written
2026-11-29 against `c7afcdd`. The code wins over this file; fix it when they disagree.

`docs/idle-rpg-plan.md` is the original design, not a description of the build. It still lists
things that don't exist (accounts, the Ledger market, the Pale Coliseum, the Java backend) and old
numbers (HP is now `150 + 3 × level`).

## Shape

Everything runs in the browser. There is no server. Paths are under `idle/`.

```
index.html → src/main.tsx → ui/App.tsx          hash routes: menu, #grind[/tab], #grind/{pack|sutler}/item/<key>, #encyclopedia
                              │
                 ui/*  ──act()──▶  state/store.ts ──▶ localStorage (one save)
                   │                    │
                   │                    ▼
                   │               rules/*          pure TypeScript, no DOM, no React
                   │                    │ fighter lineups, and `sim` passed in
                   ▼                    ▼
            fight/FightView.tsx ──loadHades()──▶ public/engine/  data → sim → sprites → render
                                                      ▲
public/fight.html ── <script> tags ───────────────────┘ + main.js (Fight Sim page only)
```

- **`public/engine/`** is plain script, copied as is by Vite. Each file sets a global
  (`HadesData`, `HadesSim`, `HadesSprites`, `HadesRender`); `data.js` and `sim.js` also export for
  Node, which is how tests and `tools/` run bouts. It has its own `package.json` marking it CommonJS.
- **`src/rules/`** never imports the engine. Code that needs a bout takes a `SimApi` argument.
- **`fight/FightView.tsx`** is the only way the app loads the engine. `loadHades()` injects the
  scripts once. One arena canvas is shared; the view mounted last has it (`claimArena`).

## Two combat models

The same build is resolved two different ways.

| Used by | Model | Code |
| --- | --- | --- |
| Hunting, offline progress, bot levels | formulas: damage per second, time to kill, rest | `rules/combat.ts`, `rules/farm.ts` |
| Gloam attacks, bot raids, Cinder Pit, watched fights, the Tollkeeper quest | the arena sim, stepped at 1/60 s | `engine/sim.js` via `rules/build.ts` |

- `rules/build.ts` is the bridge: it turns a shade, bot or enemy into a lineup entry with a `stats`
  block. RPG fighters wear one of the two champion bodies (blade: murmillo; bow or staff:
  sagittarius). The hunt's enemy portraits use their own `kit` sprites.
- The live hunt (`fight/HuntFight.tsx`) is a sim bout for show: `rules/huntBout.ts` picks one the
  shade wins and paces it so the enemy falls when the formulas say. Watching a hunt fight is for show
  too; neither changes the save.
- A balance change usually has to be made, or at least checked, in both models.

## Save and time

- One JSON save at `localStorage['ash-and-obol.shade.v1']`, typed as `Shade` in `rules/shade.ts`.
  There is no migration step: `load()` rejects anything but `v: 1`, so **new fields must be
  optional** and read with a default.
- `useGame()` ticks every 250 ms and saves every 5 s and on hide. Live and offline progress run the
  same `advance()`. Offline time is capped at 24 h.
- Catching up moves `lastSeen`, and raids need the sim, so `useGame()` waits for the engine before its
  first catch-up (`Game.ready`; `Playing` shows no screen until then). If the engine fails to load,
  farming continues without raids.
- `ui` changes the save through `game.act(fn)`: catch up, clone, run `fn`, save, then copy back onto
  the same object. An error string from `fn` discards the clone. The copy is `Object.assign`, so
  **deleting a top-level field inside `act` doesn't stick**; set it to `null`.
- Rules functions mutate the shade they are given and return an error string or `null`.
- Daily resets (shop, grudges) use the UTC day.
- `shade.seen` remembers what you have looked at, for the "!" marks on the tabs (`rules/seen.ts`). `load()`
  sets a baseline for older saves before offline catch-up, so gains while away can still be marked.
- Item keys are `type@tier`; a reinforced weapon adds `+N` (`sword@3+2`, `rules/gear.ts`). +0 has no suffix, so
  old saves are unchanged. Reinforcement adds `PLUS_POWER` per level to weapon power in both combat models
  and draws from `shade.rng`, so a failed gamble can't be rerolled by reloading.
- Item art is keyed by item key in `ui/art/items/`. Reinforcements use the base item’s art.
  Gear illustrations use the shapes and color accents drawn by `public/engine/sprites.js` as references.
  Pack and Sutler open the same item detail view through their own hash routes. Hunt estimates try a swap on
  copied equipment and inventory using `equip()` and the same `huntInfo()` as Hunt. Drag-and-drop and
  the Pack buttons pass the real swap through `game.act()`.
- Hunt journal entries for kept gear and charms record an optional `itemKey`. Entries from older
  saves still display their text. The journal and away report link their highlight to the Pack item page.

## Determinism

- Rules use seeded randomness (`rules/rng.ts`): `shade.rng` carries farm state, and Pit, PK and raid
  bouts hash a seed from the save, so reloading doesn't reroll them.
- Bots are not stored. All 240 are derived from the save's `seed` and `created`, and their level at
  any time is computed. Only what happened between you and them is saved.
- A replay is `lineup + seed + map` run again. Stored raids keep the result too, but **an engine
  change can make an old raid replay disagree with its recorded result**, and it re-resolves an open
  Pit wager.
- `Math.random` is fine in `render.js` and `main.js`, never in `sim.js` or `rules/`.
- Cross-browser floating-point differences are not handled (plan §14.3). It matters only once results
  are shared between devices.

## Things that must stay in step

| Change | Also change | Guard |
| --- | --- | --- |
| Weapon, shield or armor numbers | `engine/data.js` and `rules/gear.ts` | `rules.test.ts`: "gear numbers match the arena engine" |
| Hit chance | `rules/combat.ts` and `engine/sim.js` | `fight.test.ts` |
| Enemy spellbooks | `rules/build.ts` and `engine/data.js` | `fight.test.ts` |
| A new weapon | also `techniques` in `data.js`, `altRules` in `sim.js`, drawing in `sprites.js` | none |
| Mechanics, progression, quests, stages, enemies | `ui/Encyclopedia.tsx`, including the tutorial `lessons` | none |

**The sim has two modes.** Bouts where fighters have no `stats` block (the Fight Sim) must stay
bit-identical: `sim-identity.test.ts` hashes 100 of them. Gate RPG behavior on `stats`. The hit roll
and rated damage need both sides to have it. The hash does not cover rated bouts. If you change the
unrated sim on purpose, run `node tools/hades-balance.js` and update the hash.

## Build, offline and deploy

- `npm run build` writes `dist/`. A plugin in `vite.config.ts` generates `sw.js`, which precaches
  every built and `public/` file. Hashed assets are cache-first; everything else is network-first.
  The worker registers only in production builds.
- Tests are `node --test` on the TypeScript directly, so imports keep their `.ts` extension and
  TypeScript syntax must be erasable (no enums or parameter properties).
- Pages is built by `.github/workflows/pages.yml` on the **`swords-and-sandals`** branch, which
  checks out `claude/idle-rpg-6210f4` for `/idle/`. **Pushing this branch deploys nothing.** Run:

```bash
gh workflow run pages.yml --ref swords-and-sandals
```
