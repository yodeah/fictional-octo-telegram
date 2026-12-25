# Architecture and testing guidelines

Apply these rules to new work and to each part of the [incremental rewrite](architecture-plan.md#incremental-rewrite).
[Architecture](architecture.md) describes the current implementation.

## Interfaces catch mistakes before play

Use a typed interface at each boundary where one module supplies behavior to another. Define the
smallest useful contract beside its consumer. Agree on inputs, results, errors and which data may
change before splitting work across owners. Keep helpers private. A local calculation can remain
a function. A new class or framework is unnecessary.

- Give each implementation and test double a compile-time check. Use a typed parameter or return
  value, `implements`, or `satisfies`. Pass the value directly. Avoid `any`, double casts and
  suppressions that discard the check. Prefer function properties for callbacks so strict
  TypeScript checks their parameter types.
- Use the existing interfaces. The store exposes `Game`. The Pit and raids use `SimApi`,
  rooms use `CatacombSim` and clips use `DemoSim`. Passing `loadHades().then(...)` results
  straight to these consumers lets `npm run typecheck` catch incompatible required fields and
  return types before the tests start.
- Treat data from save JSON and plain JavaScript as untrusted shapes. TypeScript interfaces
  disappear at runtime. Validate external data at the boundary and exercise the real adapter
  with contract tests. [The fight suite](../idle/tests/fight.test.ts) checks the engine's actual
  fighter state, clock and events. Test the same observable behavior on substitutes.
- If an interface changes, update affected implementations, callers and tests in the same
  playable change. For a longer migration, preserve the old entry behind a tested adapter until
  its last caller moves. One owner coordinates interface changes.

For example, the following proposed writer accepts a shade and reports whether persistence
succeeded. Returning a string from either implementation fails typechecking.

```ts
interface SaveWriter {
  write: (shade: Readonly<Shade>) => boolean
}

const browserWriter = { write: save } satisfies SaveWriter
const failingWriter = { write: () => false } satisfies SaveWriter
```

## Boundaries for features

- Keep rules deterministic and usable directly in Node. Pass time, seeds and simulation
  capabilities explicitly. Keep React, storage, script loading and DOM access at the edges.
- Give session code ownership of catch-up, action ordering and committed state. Screens render
  results and initiate actions. Writes are typed use cases in `application/`, committed by `game.execute`.
- Group feature logic, styles, guide entries and tests by owner. Use public exports across
  features, keep dependencies acyclic and prefer typed data for ordinary content additions.
  Preserve saved identifiers, seeded ordering and the difference between idle and arena combat.
- Keep the arena engine as plain scripts. Protect the Node entry points and all browser
  consumers. Profile Fight Sim changes separately from gameplay assertions.
- For authorized parallel work, agree on the interfaces and example fixtures first, then assign
  disjoint files. Follow [repository rules](../AGENTS.md) for scheduling and integration.

## Automated boundaries

Run `npm run architecture` from `idle/`. The same check runs before `npm run build` and
in the commit hook. [The checker](../idle/tools/checks/architecture.ts) uses the Rolldown
parser installed with Vite. It follows relative imports, literal dynamic imports and re-exports
in application source. Type-only imports still obey layer boundaries and do not form runtime
cycles. Keep dynamic import paths literal and use ESM inside `src/`.

| Importing layer | Other local layers it may import |
| --- | --- |
| `rules` | None |
| `application` | `rules` |
| `adapters` | `rules`, `application` |
| `fight` | `rules`, `adapters` |
| `state` | `rules`, `application`, `adapters`, `fight` |
| `ui` | `rules`, `application`, `state`, `fight` |

Within a layer, keep dependencies acyclic. Use relative imports. Rules and application code
cannot import packages or browser assets. A feature subdirectory exposes `index.ts` or
`index.tsx` to outside callers. Keep plain engine scripts under `public/` behind the browser loader.

Run `npm run typecheck`. [`tsconfig.json`](../idle/tsconfig.json) turns on strict mode, unchecked index access,
exact optional properties, implicit returns, unused locals and parameters, and switch fallthrough. No file
has an allowance. Narrow missing values, and assert with `!` only where an invariant guarantees the value.

## Save schema

Use the [versioning and recovery protocol](architecture-plan.md#save-schema-migrations) before
changing a persisted field. Keep a synthetic fixture for each supported version. Test loading,
backup recovery and code import with the same inputs. Prove a second load cannot repeat rewards
or refunds. A rejected candidate must leave the saved bytes and backup intact.

## Test suite required

Every behavior change needs an automated test in the same commit. For a bug, reproduce it first.
For a rewrite, pin the existing result before moving code. Add a new test or extend an existing
suite in `idle/tests/*.test.ts`. Files in subdirectories alone are outside the current test glob.
Use `node:test` and strict assertions. Verify observable results and failure paths. Keep tests
independent with fresh state, explicit clocks and seeds.

Write each new or edited scenario as **GIVEN** the initial state, **WHEN** one action takes
place, **THEN** the observable result. Use those three uppercase words in that order with
nonempty clauses in the test title. The staged linter parses test calls, including a change
inside an existing body. Untouched scenarios retain their old names. Use `node:test` directly
and a string or template literal for the title. Reviewers check that the body actually exercises
the behavior described.

```ts
test('GIVEN a level one smith WHEN XP reaches 40 THEN Smithing reaches rank two', () => {
  const xp = 40
  const rank = skillLevel(xp)
  assert.equal(rank, 2)
})
```

| Area | Minimum evidence |
| --- | --- |
| Rules and progression | Normal case, boundary, rejection and unchanged state on refusal |
| Saves and session | Legacy load, repeated restoration, failed write, reload and no duplicate payout |
| Interfaces and adapters | Typecheck the actual consumer call and test real runtime data where static checks stop |
| Arena | Seeded rated and unrated examples, event order and final outcome. Preserve the existing identity check for structural changes. |
| UI and browser integration | Automate the underlying decision or interaction and play the changed path at mobile and desktop sizes. Check console, clipping and navigation. |
| Developer tools | Exercise both accepted and rejected inputs, with temporary repositories for Git operations |

Run a focused test while editing, for example `node --test tests/fight.test.ts` from `idle/`.
Before release run the full checks in [AGENTS.md](../AGENTS.md), including build and preview.
Never weaken an assertion or regenerate a baseline just to pass a structural change.

## Coverage of changed code

Require **100%** of added or modified JS and TS lines in each commit, including JSX, TSX,
engine scripts and tooling. Every changed line needs a positive LCOV hit, and functions or
branches reported as starting on those lines must execute. A missing file fails the check.
Test files, declaration files, blank lines, standalone `//` comments and deleted lines are
outside the count. The check is conservative about other source lines. Include real coverage
for UI and engine work. Screenshots alone cannot satisfy it.

The [browser coverage tests](../idle/tests/browser-coverage.test.ts) collect real LCOV from
isolated Node runs of the Back hook and arena loader. Each test checks the original file and
line, first with a missing path and then with the callback exercised. The screen harnesses compile
`.tsx` through [one function](../idle/tests/screen-compile.ts) with a source map, which
`test:coverage` reads with `--enable-source-maps`. Node merges coverage across test processes, so
every harness that runs a screen's code must load that same output. Use a preview to verify the real
controls.

`npm run test:coverage` runs the full Node suite and writes `idle/coverage.lcov`. The hook
generates a fresh report in the staged checkout and checks it against the diff. The suite's
overall percentage includes unchanged historical code. Use `git hook run pre-commit` to see
the actual changed-line result, including missing file names and line numbers.

## Pre-commit

Local `npm ci` or `npm install` in `idle/` runs `prepare`. On an existing installation use
`npm run prepare`. This sets the repository's `core.hooksPath` to `.githooks`. CI and exported
source archives skip installation. If an existing custom hook setup is detected, keep it and
call `.githooks/pre-commit` from its pre-commit hook, propagating failure. Verify with
`git config --get core.hooksPath` and `git hook run pre-commit` from the repository root.

The [hook](../.githooks/pre-commit) checks the proposed commit, including partial staging.
It leaves local edits in place. A failure at any step blocks the commit.

1. **Lint.** Each added, renamed or modified text file may contain at most **1,000 lines**.
   Test files may contain **2,000 lines** under `test/`, `tests/` or `__tests__/`, or with a
   `.test.*` or `.spec.*` suffix. Count blank lines and the final unterminated line. Git-classified
   binaries have no line count. There are no text-file exceptions, so the existing generated
   `idle/package-lock.json` also exceeds the limit if changed. Split source by responsibility.
   Run `npm run lint` in `idle/` after staging to check limits and BDD titles.
2. **Architecture and types.** Run `npm run architecture` and `npm run typecheck`.
3. **Test and coverage.** Run `npm run test:coverage` and check the staged diff against LCOV.
   Missing dependencies or a missing suite also block
   the commit. The temporary checkout uses the installed `idle/node_modules`.
