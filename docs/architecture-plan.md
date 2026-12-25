# Ash & Obol architecture review and migration plan

Review against `267d6e7`, 25 December 2026. [Current architecture](architecture.md) · [Architecture and testing guidelines](architecture-guidelines.md) · [Repository rules](../AGENTS.md)

**Keep one offline game.** Scale development by giving each feature a small public API, its own tests
and a clear owner. Start with save safety, then make the session and arena usable from tests without
mounting React. Split shared files where changes repeatedly collide. Keep performance work inside
the Fight Sim and its shared engine.

**The first milestone** is a player who can import an older save, hunt, make a purchase, close the
tab and return to exactly the expected state. A Node test should exercise that sequence with fixed
time and fake storage. A second test should force the purchase write to fail and prove no purchase
was applied. This gives the next feature a trustworthy way to change the game.

## Findings in the current build

Paths below are relative to [idle/](../idle/). The existing separation is worth preserving.
The 51 modules in `src/rules` run without React. Seeded rolls, explicit times, a shared online and
offline progression path, and a CommonJS entry to the plain script sim make real integration tests
cheap to write. The 56 test files include progression scenarios, balance bands and a pinned trace
of 100 unrated fights. Keep the two combat models. Hunt rewards follow formulas even when a bout
is on screen. Arena outcomes for wagers, raids and rooms come from the simulation.

### Save compatibility

**Issue 215.** At `64714d5`, `importCode` accepted a synthetic shade without equipment.
Both screens could replace a working save with it, then fail to restore it on reload.
The [regression test](../idle/tests/save-code.test.ts) now exercises the shared reader before
replacement. Run the probe from `idle/` without writing any browser data.

```sh
node --input-type=module <<'JS'
import { newShade } from './src/rules/shade.ts'
import { exportCode, importCode } from './src/rules/saveCode.ts'
import { readShade } from './src/rules/saveSafe.ts'
const { equip, ...partial } = newShade('Probe', 'blade', 100, 1)
const candidate = importCode(exportCode(partial))
console.log(typeof candidate, readShade(JSON.stringify(candidate))) // string null
JS
```

The [preview tests](../idle/tests/preview/save-import.test.mjs) exercise both screens with synthetic
storage, including a failed replacement. With Playwright installed locally or on `NODE_PATH` and
Chrome available, run `node --test tests/preview/save-import.test.mjs` against `npm run preview`.
The shared reader checks v1 fields and runs restoration. [233](../issues/233-v1-save-validation.md)
adds validation before and after restoration. Current input and output are both v1.
Coordinate write ownership with
[144](../issues/144-two-tabs-one-save.md).

### Save schema migrations

**Design for milestone A.** The deployed game still writes `Shade.v = 1` under
`ash-and-obol.shade.v1`. Its backup key is `ash-and-obol.shade.backup.v1` and its text code
starts with `AO1.`. Keep that format for this phase. The following protocol applies when the
reader is rewritten. Introducing a new payload version requires a separate compatibility change.

1. Capture anonymized synthetic fixtures for the original v1 shape, a fully populated current
   shade and each later version. Keep the input bytes and expected restored state under
   `idle/tests/fixtures/saves/`. Test the reader before changing the writer.
2. Read the primary slot, backup wrapper or decoded code as `unknown`. Distinguish missing,
   inaccessible, malformed and newer-than-supported data. Validate the version before dispatch.
   Never interpret an unknown version as a new character.
3. Use one decoder for all three entry points. Validate required fields for the source version
   before migration. Check finite values, item quantities, equipment, stats, clocks and active
   hunt, wager and delve references. Default only fields that were optional in that version.
   Keep the original text available for recovery.
4. Apply explicit, ordered `vN → vN+1` functions to a fresh candidate. Validate each result
   before moving on. Require deterministic output with no storage, timers or RNG draws.
   Normalize older v1 markers once, preserving existing location restoration, training refund,
   equipment stowing and seen-item initialization. Catch up only after restoration succeeds.
5. Before replacing a working save, validate the final candidate and round-trip its serialized
   form through the reader. Confirm import, retain a readable recovery copy and check ownership.
   If a write fails, preserve the last good save and report the failure. Never start autosave
   over an unrecognized or damaged slot. Offer a verified backup, a raw export and explicit reset.
6. Roll out readers before writers. When rollback to an older reader is possible, keep a compatible
   recovery copy and test it before enabling new writes. A downgrade must refuse unfamiliar data
   without overwriting it. Record the last supported input and output versions with each release.

| GIVEN | WHEN | THEN |
| --- | --- | --- |
| A legacy shade with a Pit stake and no training marker | Load, serialize and restore twice | One refund, one rebuild entitlement and stable subsequent state |
| The same valid payload as a primary save, backup and code | Decode each copy | Equivalent state before catch-up, including seed, inventory and active room |
| A malformed code missing equipment, or a future version | Attempt replacement through either screen | No write, no backup loss, clear recovery instructions |
| Unavailable storage, quota failure or interrupted migration | Retry and reload | No silent reset, duplicate payments or partial state |
| An older build and a save written after upgrade | Roll back offline | The older build can restore a compatible copy or preserve the newer payload untouched |

### Other risks, in order

| Where | Evidence | Consequence |
| --- | --- | --- |
| [store.ts](../idle/src/state/store.ts) | The hook owns timers, storage, bot creation, engine readiness, catch-up, reports and action commits. It imports the loader from a React view. The tick and action paths handle away time and raids differently. | A tested rule can still be applied or reported incorrectly. There is no direct session test in the Node suite. Preserve the differences until each has a test. |
| [Gloam.tsx](../idle/src/ui/Gloam.tsx) | Attack reads the clock repeatedly, awaits the engine, constructs the lineup and runs the fight before `act` catches up and resolves it. | A changing target or shade could make the displayed fight and settlement refer to different states. This is an ordering risk, not a reproduced mismatch. |
| [pit.ts](../idle/src/rules/pit.ts), [catacombs.ts](../idle/src/rules/catacombs.ts), [FightView.tsx](../idle/src/fight/FightView.tsx) | Odds, raids and hunt previews depend on Pit for general bout operations. The room, demo and playback interfaces differ. Double casts hide the differences, including a creature passed as a geared champion. | A changed field can typecheck and break one consumer. The unrated hash cannot detect rated replay drift. |
| [trades.ts](../idle/src/rules/trades.ts) ↔ [errands.ts](../idle/src/rules/errands.ts) | Trades imports quest unlocks and patterns. Errands imports the trade rank formula. Both are runtime imports. | Initialization order and independent testing get harder as these modules grow. Extract `skillLevel` and `nextSkillXp` into a leaf depending only on the tier cap. |

### Where work collides

In the last 100 commits touching application or engine code at the review revision, these four
files changed most. Counts measure how often a file was touched, not actual merge conflicts.

| File | Commits | First boundary to introduce |
| --- | ---: | --- |
| `src/ui/Encyclopedia.tsx` | 39 | Feature-owned articles with stable IDs. Keep search, ordering and the tutorial sequence in the shell. |
| `public/engine/render.js` | 34 | Extract a pure impact classifier first, then separate camera calculations, scenery and effects. Leave canvas lifecycle and draw order in the renderer. |
| `src/ui/style.css` | 29 | Move the selectors of one feature with that feature. Preserve cascade order and keep shared typography, spacing and controls central. |
| `public/engine/sprites.js` | 27 | Separate weapon poses from body and gear painting. Keep cache keys, resolution and baking under one owner. |

```sh
# From the repository root
git log -100 --format= --name-only 267d6e7 -- idle/src idle/public/engine | sort | uniq -c | sort -nr | head -4
```

## Target dependency rules

Arrows mean “may import”. These are proposed boundaries within the existing Vite app.
Introduce directories as a working feature moves. Keep existing exports until callers migrate.

```text
src/main.tsx + state/store.ts     wire browser adapters to the session and React
     ├─ ui/<feature>/              → application/<feature>/ and read-only rule queries
     ├─ fight/                     → arena contracts and browser engine loader
     ├─ adapters/                  → application ports and arena contracts
     └─ application/session.ts     → rules/<feature>/ and narrow ports
          application/<feature>/   → rules/<feature>/ and narrow ports
          rules/<feature>/         → shared rule values and arena contracts
          rules/arena/             → data types only at the engine boundary
public/engine/                     plain scripts, loaded by adapters or standalone pages
```

- **Single responsibility.** A rule decides what is legal. A use case orders several rules. The
  session owns committing a change. React owns interaction and display. Browser adapters own
  timers, storage, script loading and canvas access. Move one responsibility at a time.
- **Open/closed.** Add a normal recipe or guide article as a typed entry in its feature. Validate
  duplicate IDs, missing references and order at assembly. A genuinely new mechanic gets an
  explicit rule and tests. Preserve saved keys, seeded list order and the engine's hidden creature
  entries. Keep intentionally different hunt and arena damage values independent.
- **Liskov substitution.** Run the same save contract against memory and browser storage, including
  failed writes and deletion. Check the real Node and browser sim with identical fixtures. A fake
  that only returns a winner can stand in for a winner query, never for a room with waves and HP.
- **Interface segregation.** A portrait needs sprite lookup. Odds need a winner. Raids need a
  margin too. Rooms need final fighter states. Expose only what each consumes from one typed
  battle description. Keep engine-specific mutable objects inside the stepping and playback code.
- **Dependency inversion.** Define small function types beside the use cases that need them. Pass
  time, the save writer and bout resolver in at composition. Keep React, browser globals, storage
  and engine scripts out of the rules and application modules. No container or class hierarchy is needed.

The [architecture check](../idle/tools/checks/architecture.ts) runs before builds and commits.
It checks imports, re-exports, literal dynamic imports, runtime cycles and cross-feature access.
The trades/errands cycle was removed by extracting `skillRanks.ts`. Track allowed dependencies
in the [guidelines](architecture-guidelines.md#automated-boundaries). Retire the two Catacombs
entry exceptions after migrating callers. Direct uses of browser globals still need review.
Keep new test entry points at `tests/*.test.ts` so today's npm command discovers them.

## Two contracts to agree on first

### Session and saves

Use a framework-free session with explicit `tick(now)` and `execute(now, action)`. Pass an
already loaded simulation capability or an explicit unavailable state. Keep waiting for engine
readiness before advancing time. A load failure still permits farming without raids.

1. Sample time once per operation. Advance the live shade and collect the applicable report.
   Preserve the tick's restock, away summary and moment rules separately from action reporting.
2. Clone the advanced shade. Run a synchronous action on the draft. Return a typed success value
   or a reason for refusal. Keep the existing `act` callback as a compatibility wrapper.
3. On success, persist the draft, then use `copyShade` to preserve identity and propagate deleted
   fields. Publish the action result and moments only after success. On refusal or write failure,
   discard the draft. Elapsed time already processed stays advanced.
4. Keep autosave, visibility events and replacement/deletion guards in the browser integration.
   Test that a stale cleanup cannot resurrect or overwrite a shade.

Pilot this with one purchase, then Gloam. For Gloam, await readiness outside the transaction,
pass the target ID and mode, resolve eligibility and rank at the same time on the advanced draft,
run the seeded bout, apply the result and return the precise replay inputs. Test a target becoming
ineligible while loading. Review this ordering change separately from moving code.

For example, the purchase pilot needs just these proposed contracts. The browser writer catches
storage exceptions. The test writer records serialized values and can return `false` on demand.

```ts
type Result<T> = { ok: true, value: T } | { ok: false, error: string }
type WriteSave = (shade: Readonly<Shade>) => boolean
type Action<T> = (draft: Shade, now: number) => Result<T>

const purchase = (key: string): Action<string> => (draft, now) => {
  const error = buy(draft, key, now)
  return error === null ? { ok: true, value: key } : { ok: false, error }
}
```

In the failure test, compare the live purse, stock and Pack with a control shade advanced to
the same time without buying. Check that the stored bytes still match the last successful write.
On retry, assert one debit, one stock decrement and one item added.

### Arena and playback

Move general bout operations behind `rules/arena/`. Define a battle request with slots, seed,
map and optional waves and traps. Distinguish champion, creature and unrated inputs at the
adapter. Preserve the plain JS wire format. Keep dressing and camera inputs separate. Narrow
the global engine once at the loader, validate required exports there and remove double casts at
call sites as they migrate.

Use one fixed-step policy for comparable bouts. Capture winner, elapsed steps, remaining HP
and deaths at the **first terminal step**. In the RPG the 150-second limit means a Pit draw but
a failed room. Keep those policies with each feature. Demo searches and the standalone page
retain their own stopping rules. Drain events in order. Playback can continue animating after
victory, so comparing the final rendered frame to settlement would give a misleading test.

Keep the shared canvas claim stack and renderer reset in one browser owner. Test Watch opening
over Hunt, closing, then Hunt resuming. Keep the engine scripts usable without Vite. Before
extracting a new script, test load order for the React loader, both public HTML pages, rooms,
pack camera, sprite and contact sheet tools and Node VM tests. Update the relevant consumers
together. Preserve CommonJS for headless simulation and check offline precaching.

### Example of extending a feature

For a new forge pattern using existing gear, put the definition in `rules/workshop/patterns.ts`.
Keep `trades.ts` as the public entry to recipes and ordering during migration. Test allowed tiers,
cost, quest locks and a full Pack in `tests/forge.test.ts`. Put its explanation and any new
selectors in `ui/workshop/guide.ts` and `ui/workshop/workshop.css`. The shell imports the
Workshop article list once. Subsequent patterns should require no edits to the search component.

A new weapon family crosses a different boundary. Agree on the ID, hunt stats, arena moves
and event examples first. Then rules, code-painted weapon art and guide entries can be developed
independently. Check kit lookup, alternate moves, both damage models and the rendered pose together
before enabling the weapon in shops. A catalog validator should reject a hidden creature weapon
that would overwrite a visible weapon ID.

## Incremental rewrite

Replace one working path at a time in the current game. Start with A and B below. Keep the
existing save format, hash routes, browser script globals, Node exports and offline build working
throughout. The pre-commit checks, direct interface checks at simulation call sites and a test of
the JavaScript duel state are in place. The session, feature and engine extractions are planned.

For each path, the owner follows this sequence.

1. List callers and record current results with deterministic tests. Put intentional bug fixes
   in separate changes from code movement.
2. Define the consumer interface. Run the same examples against the old implementation and its
   replacement, including failure cases. Keep compatibility exports while callers migrate.
3. Switch one caller, run focused and full checks, play the preview and deploy. Compare results
   with the recorded baseline. Revert the switch if they differ unexpectedly.
4. Move the remaining callers, confirm with a repository search that the old entry is unused,
   then remove the duplicate and any temporary import exception. Keep the regression tests.

### TypeScript rollout

Run `npm run typecheck` from `idle/`. The base project has zero allowed errors.
`noFallthroughCasesInSwitch` is active there. The second pass uses
[`tsconfig.migration.json`](../idle/tsconfig.migration.json), inheriting that setting and
enabling the other five flags together. The initial [diagnostic counts](../idle/tsconfig.debt.json)
record 478 existing errors across 92 files, grouped by file and compiler code. A new file has
no allowance. Counts cannot grow. Remove unused counts when code is fixed. Counts do not
identify individual lines, so review edits that exchange one diagnostic for another.

| Order | Promote to the base configuration | How to migrate |
| --- | --- | --- |
| 1 | `noFallthroughCasesInSwitch` (active) | Give each branch an explicit outcome |
| 2 | `noUnusedLocals`, `noUnusedParameters` | Remove obsolete imports, values and parameters. Keep required public signatures. |
| 3 | `noImplicitReturns` | Make success, rejection and empty results explicit in callbacks |
| 4 | `exactOptionalPropertyTypes` | Decide when an absent save field differs from a present value. Test old fixtures first. |
| 5 | `noUncheckedIndexedAccess` | Narrow missing catalog keys, fighters, inventory stacks and array entries before use |

After each group reaches zero, enable those flags in the base and remove the duplicate settings.
Retire the migration pass and debt file when the base passes all six. Preserve strict mode
throughout. Do not mask errors with casts or broad non-null assertions.

### Milestones

Each row is a milestone. Deliver its steps as small, independently playable commits. Dependencies
refer to this table. The progress table tracks the queued steps and release evidence.

| ID | Depends on | Work in delivery order | Exit test |
| --- | --- | --- | --- |
| A | — | Reproduce the import failure, fix it with [215](../issues/215-save-import-preflight.md), then add legacy save fixtures. | The same valid code loads from both screens. A rejected code leaves both storage keys untouched. |
| B | — | Dependency checks and the trade rank split are in place. Pin the public session and arena shapes with examples and reduce compiler debt throughout A–H. | The checker catches a forbidden import and a runtime cycle. Existing forge and quest scenarios still pass. |
| C | A, B | Extract storage and clock adapters, then the session, then migrate one Sutler purchase. | The first milestone runs in Node, including failure, replacement and hide. Existing screens still work through `act`. |
| D | B | Capture rated fixtures before extraction. Move the loader out of React, move bout helpers out of Pit, adapt rooms, then demos and playback. | Node and browser agree at the terminal step. No simulation double casts remain in screens or the store. |
| E | B | Pilot feature-owned articles and styles in Workshop. Then extract the Pit screen's articles and styles using the same pattern. | Each feature can change its guide text and styling independently. Search, lesson links, Back, deep links and layout pass at both widths. |
| F | C, D | Migrate Gloam attack, then Pit settlement and delve resume, one use case at a time. | Each success returns the saved result and replay request. Repeating settlement cannot pay twice. Failures show no successful outcome. |
| G | D | Once current arena edits have landed, split impact classification, then independent drawing functions. Reassess after each extraction. | Script consumers load, seeded frames match at fixed poses, performance stays within baseline variation and both modes retain their traces. |
| H | E, F, G | Move remaining actions by feature, starting with Hunt and Pack, then quests, trades and progression. Remove each obsolete wrapper after its last caller moves. | React delegates writes to the session. No feature imports another feature's internals. Every migrated boundary has tests and the application can load old saves offline. |

### Progress

Baseline `64714d5` passed 343 tests, both compiler passes, architecture and build. Chrome passed
creation, hunt, reload and the seed 7 Fight Sim bout at 375×812 and 1280×800. The intervening
`46d3405` records the arena decision for 161. The integrator owns contracts, commits and deployment.
The C, D and E assignments below are planned until A and B pass.

| Milestone | Owner | Dependencies | Tests | Commit | Pages | Remaining |
| --- | --- | --- | --- | --- | --- | --- |
| A | Integrator | — | 357 tests, 194 changed lines covered for 233. Three v1 fixtures pass all readers and two reloads. Both screens preserve both slots on rejection and quota failure. | `2068552` preflight, `b2a4c1f` fixtures, `a0f2e22` validation | [215](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51832275932), [232](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51833401616), [233](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51835127608) verified | Storage access and ownership in C |
| B | Integrator | A | 362 tests and 43 changed lines covered for 234. Browser checks reject missing Back and loader branches on their original source lines. | `2edaade` contracts, `46594b6` coverage | [234 verified](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51836255964) [235 verified](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51837336797) |
| C | Session worker | A, B | Fixed clock, failing writer, reload and a real away report | `bfcefa4` storage, `b7c3136` session, `fe82d68` purchase | [236](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51840683500), [237](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51841606310), [238](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51842892866) verified | 144 tab ownership |
| D | Arena worker | B | Four rated traces, timeout policies, first terminal step watched and skipped | `96c4e8f`, `d41937f`, `0440381`, `8f6ee4e` | [239](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51839194246), [240](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51842435512), [241](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51844079222), [242](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51845794195) verified | — |
| E | Guide worker | B, D for Pit | Identical built CSS and guide text. Pit and Workshop edit separate files | `80a3d2c` Workshop, `cc288b8` Pit | [243](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51839711801), [244](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51845023469) verified | Total article count is pinned by one test |
| F | Integrator | C, D | Stale eligibility, failed writes and repeat settlement for Gloam, Pit and delves | `ca6a06e`, `764aef9`, `1846e7d` | [245](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51847276920), [246](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51848275706), [247](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51849550055) verified | — |
| G | Integrator | D, arena coordination | Matching seeded bouts and canvas traces. Fight Sim phone and desktop checks | `a4923ec`, `598e2c6`, `2c269ad` | [248](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51849017291), [249](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51852400184), [250](https://github.com/yodeah/fictional-octo-telegram/actions/runs/51860097929) verified | Real phone and Safari not tried |
| H | Integrator | E, F, G | Old saves offline, strict compiler and architecture | Pending | Pending | 251–253 feature actions, wrappers and allowances |

### Split oversized files

The first change to each of these files must leave it and all extracted files within the
[line limits](architecture-guidelines.md#pre-commit). Land the relevant characterization tests
before the split. Assign one owner to a file and its consumers for the cutover. Each row is a
separate playable change. Coordinate with open arena work before editing the same files.

| Existing file | Milestone | Extraction order within the change | Evidence to keep |
| --- | --- | --- | --- |
| `style.css` (1,282 lines) | E | Move complete feature sections into ordered stylesheet imports. Keep shared tokens and controls in the base. | Phone and desktop screenshots, deep links, cascade order and overlay behavior |
| `sim.js` (2,037) | D | Separate fighter creation, decisions, action resolution, and room hazards behind plain script functions. Keep one step coordinator and explicit per-battle state. | Both Node and browser loading, identical seeded event order, RNG consumption, rated outcomes and unrated hash |
| `render.js` (5,401) | G | Group projection and camera, floor, stands, obstacles, ambient effects, impacts and HUD. Pass the required drawing state into each group. Keep resize, reset and draw order together. | Matched frames, camera checks, canvas handoff and Fight Sim frame timings |
| `sprites.js` (5,141) | G | Separate brushes, rig, poses, body, armor, weapons and effects. Leave baking, cache and public exports together. | Contact sheets, frame edges, pose and weapon alignment, cold and warm cache runs |

The rewrite is complete when A–H pass, all four splits meet the limits, all six TypeScript flags
pass without allowances, the import checks have no migration exceptions, and the saved-game
and fight comparisons pass with the old paths removed.

**Stop after the pilots and measure.** Try a new recipe for existing gear and an unrelated guide
edit. They should need disjoint feature files and focused tests, with no change to the session,
engine or save format. A new mechanic may still need a coordinated schema change. Use the
next feature request to drive further extraction. Revert an extraction if it breaks behavior
or adds indirection without separating ownership. Keep data migrations and balance changes
out of structural commits so rollback remains safe.

### Working in parallel

The repository defaults to one editing agent. This is a proposed division for explicitly authorized
parallel rounds, following the [arena worktree approach](arena-parallel-plan.md). The regular
work queue stays serial. Parallel work can also be rehearsed as sequential patches on one base.

1. One integrator lands the shared types, fixtures and examples first. Record the base commit,
   paths owned, public API consumed, tests and expected output in each assignment. A change to a
   shared type, save field, seed order or event contract returns to the integrator before work resumes.
2. Run C, D and E independently after A and B. C owns `application/session.ts`, storage, store,
   purchase logic and session tests. D owns `rules/arena/`, the loader, `fight/`, simulation
   adapters and parity tests. E owns Workshop and guide/style extraction. The integrator switches
   the store's loader import and wires shared entry points. Reserve the Pit screen for D until
   its adapter lands, then finish E. Avoid simultaneous edits to a file even in different worktrees.
3. Give each worker a separate worktree, branch, preview port and browser profile. Workers hand
   back focused patches, test evidence and proposed log text. The integrator owns shared assembly,
   issue state, changelog, final commits and deployment. Run heavy builds and tests one at a time
   on this machine. Keep profiling isolated.
4. Integrate one patch at a time against the latest deployed revision. Rerun affected contracts
   and the release checks below. If a patch changes an agreed interface, retest every consumer
   before accepting the next patch. Track overlapping file edits and integration failures across
   the next ten changes to decide where another split pays off.

## Verification and release

Every step uses [BDD tests and changed-code coverage](architecture-guidelines.md#test-suite-required).
Write `GIVEN … WHEN … THEN …` titles for new and edited tests, including edits inside a test body.
Stage the change and run `npm run lint` in `idle/`. The hook runs the full suite with fresh LCOV
and requires 100% of changed JS/TS lines, functions and branches starting there. Missing coverage
fails. Exercise failure paths as well as success. New and moved modules need real tests on the
new path. No migration milestone waives this rule.

- **During development**, run a focused selection in `idle/`, for example
  `node --test tests/save-code.test.ts tests/save-safe.test.ts`. Use fixed clocks, synthetic
  shades, explicit seeds and recording or failing writers. Avoid sleeps for rule and session tests.
  Include exactly 90 seconds away, just over it, a raid, the offline cap, and engine load failure.
- **Fight contracts** should include a rated duel with a weapon swap, a 2v2 with boons, and a
  boss with reinforcements plus a trapped room. Compare the same input headless, watched, skipped
  and resumed where applicable. Record the first different step and event on failure. Preserve
  the unrated hash and existing rated balance bands. Test historical raid records separately
  because replaying an old seed under changed rules can disagree with the recorded result.
- **Browser checks** should run as an automated preview test in fresh storage at 375×812 and
  1280×800. Cover creation, hunt, reload, a failed and successful import, one purchase, a full
  seeded Fight Sim bout, console errors and overflow. Exercise offline reload after the service
  worker takes control. Test the actual controls and check readable screenshots for UI changes.
- **Before each commit**, run `npm test`, `npm run typecheck`, `npm run build` and play
  `npm run preview` in `idle/`. Keep [architecture.md](architecture.md), mechanics, the
  Encyclopedia and tutorial current as applicable. Follow [AGENTS.md](../AGENTS.md) for log,
  issue updates, push, Pages dispatch and live build verification. The Pages build alone does
  not run the test suite.

### Fight Sim performance only

Use [issue 009](../issues/009-profile-and-speed-up-2v2-bouts-on-phones.md) for optimization targets. First gather a
baseline on the same device, browser, pixel ratio and revision. Run the
[seeded 2v2](http://localhost:8164/fight.html?map=temple&mode=2v2&seed=7&fps) and a fixed
Catacombs hoard room through the shared engine. Record the room input. Compare at least three
cold starts and three warm rematches with identical gear and seeds. Use normal playback.
`hadesTest.run()` skips draws and cannot measure frame pacing.

The current overlay reports averages. Separately time simulation steps and drawing, record
p95 frame time, worst frame, frames over 25 ms per minute, bakes and cached pixel bytes.
Measure on a real phone when available and label throttled desktop results separately.
For a structural change, investigate a repeatable regression outside the baseline spread before
merging. For optimization, use the cache and slow-frame targets in 009. Preserve warnings,
hit readability, fixed-step order and outcomes. Leave unrelated UI and idle throughput tuning
outside this plan.
