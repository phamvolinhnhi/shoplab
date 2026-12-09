## 13-reviewer: agent-kit P1a-2 (doctor, schema, VERSION)

**Verdict: PASS.** I found no blockers and no majors. There are 2 minors and some nits, and the plan doc needs updating when this lands (listed below).

**Scope.** The branch is `chore/agent-kit-doctor` against `master`. It changes only `.claude/agent-kit/*` and the root `package.json` `test` script. Nothing under `apps/` changes, so the diff-size limit does not bind; the size is noted below. I ignored `docs/l5-setup-explained.md` as you asked. The required handoffs are on disk: `10-planner.md`, `11-coder-tooling.md` and `12-tester.md` (`TESTS: PASS`). security-reviewer was not flagged, and correctly so: no auth, payment, user-data or migration change. No checkout or UI skill applies.

### Commands I ran
- `node --test .claude/agent-kit/*.test.mjs` → 89 tests, 89 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs` → `agent-kit doctor: 0 errors, 0 warnings`, exit 0.
- `--bogus` → usage on stderr, exit 2. `--project /nonexistent` → 1 error, exit 1.
- `pnpm lint` exit 0 · `pnpm typecheck` exit 0 · `pnpm test` exit 0.
  - web: 16/16.
  - node --test: 109/109.
  - The last line of the output is `agent-kit doctor: 0 errors, 0 warnings`.
- No line over 120 characters in `doctor.mjs`, `doctor.test.mjs` or the schema.
- I re-read the schema after the orchestrator compacted it (now 138 lines) and re-ran the tests on that version. The compacting question is closed.

### Risk items from the planner
- **No `child_process` in the doctor.** Confirmed. `doctor.mjs` imports only `node:fs`, `node:path`, `node:url` and `./config.mjs`, and AC12 enforces this with a test. `doctor.test.mjs` uses `spawnSync` only to run the CLI under test.
- **No new protected path needed.** Confirmed. `.claude/project.config.json` is only read, and the tests write their configs inside `os.tmpdir()` using Node `fs`.
- **The `config.mjs` refactor changes no behaviour.** Confirmed.
  - `KEYS` holds the same arrays and order as the old inline lists. `CHECK_KEYS` is `KEYS.checks.optional`.
  - The `limits` loop now uses `KEYS.limits.required`, which is the same list.
  - The 40 existing tests pass, and only their import line changed.

### Schema vs `config.mjs`
These match: keys, required lists and `additionalProperties: false` at all 6 levels; the `schemaVersion` enum; the `name` and `verdict` patterns; `minItems` on `docs`, `protectedPaths`, `securityPaths`, `reviews[].paths`, `apps`, `fullCheck` and `exts`; app `docs` and `sources.dirs` with no `minItems`, as in `config.mjs`; the `repoPath` and `appPath` patterns, including `"."`; the `exts` pattern; both `sources` if/then blocks; and `lintFile` containing `{file}`.

The drift tests compare against the exported `KEYS` and `PATTERNS`, and they check 16 path and 4 extension values against `validateConfig`, so they would catch drift.

Rules the schema cannot express or leaves out: unique app names, `{file}` being forbidden outside `lintFile`, and `{file}` glued into a word inside `lintFile`. The schema is documented as editor hints only, so this is acceptable.

### Findings

**[minor] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs:181`: running the doctor through a symlink silently does nothing.**
- The direct-run guard compares `path.resolve(process.argv[1])` with `fileURLToPath(import.meta.url)`. Node resolves symlinks for `import.meta.url` but not for `argv[1]`.
- I reproduced it with a symlink in the scratchpad: `node <symlink>/doctor.mjs` printed nothing and exited 0.
- That is a silent pass in a check gate, which matters for projects that symlink or vendor the kit.
- Suggested fix: compare against `fs.realpathSync(process.argv[1])` (in a try), plus a test.
- This does not block ShopLab, which runs the real path.

**[minor] `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md` (lines 4, 198, 222): must be updated when this lands.**
- Line 4: the status still says "P1a-2 trở đi chưa bắt đầu" (P1a-2 onward not started). Mark P1a-2 done.
- Line 198: the §6 checksum row now belongs to P5. The checksums are generated at kit release time, with no `--write-checksums` in the repo.
- Add to §6:
  - the `AGENTS.md` `## Core rules (agent-kit vX.Y)` / `## Project` heading check → P4;
  - the full `.claude/skills/` core-name scan → P5, gated on `enabledPlugins`;
  - `securityPaths` existence is an error;
  - executables not found are warnings;
  - `VERSION` format: `version` plus `coreSkills`, and `0.1.0` means "not released".
- §7 / line 222: P1a-2 is done; the symlink fix above is a follow-up for P1a-3 if you take it.
- The planner estimated about 6 lines in `docs/`, which is not counted.

**[nit] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/project.config.schema.json`: two small schema issues.**
- In draft-07, keywords next to `$ref` are ignored, so the `description`s on `docs`, `protectedPaths` and `securityPaths` are dropped by strict tools. VS Code still shows them.
- The top-level description names only placeholders as something the schema leaves out. App-name uniqueness and the `{file}`-outside-`lintFile` rule are also only in `config.mjs`. "e.g. placeholders" would be more accurate.

**[nit] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs:57-65`:** a duplicate key in `VERSION` is silently overwritten by the last one. This is harmless today.

**[nit] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs:176`:** the summary says "1 errors". This is the planned format and the tests pin it, so leave it unless the format changes everywhere.

**[nit] Neutrality for the public repo:**
- `doctor.mjs`, the schema and `VERSION` are clean, and AC12 enforces it.
- The test files still say "ShopLab": the `shoplab` variable and the AC9 title in `doctor.test.mjs:22,72`, and the AC10 title in `config.test.mjs`.
- The tests stay generic because they read whatever repo they sit in, but the names need neutralising when P5 extracts the kit.

### AC coverage
Each of AC1 to AC13 has a real test with exact string or deep-equal assertions:
- AC1: 26 table cases;
- AC2: the full CLI stdout with exit codes 0, 1 and 2;
- AC3: two short-circuit tests;
- AC4: 5 broken project dirs;
- AC5: the PATH, app-path and repo-root rules;
- AC6: the clash rule and the deferred full scan;
- AC7: 7 `VERSION` cases;
- AC8, AC9: the real repo and fixtures;
- AC10: 5 schema tests;
- AC11: the 40 existing tests;
- AC12: an import and name scan.

The tester's mutation check killed 13 of 14 mutants. The survivor (the default dir taken from the cwd) is covered by the D6 test, which runs from an empty temp cwd in the real repo. Every test the tester cites exists in the diff.

### Readability, portability and "never throws"
- Readability: the code is short and the comments explain why. Messages follow `<where>: <problem>. Fix: <hint>`, with the same `$` root as `config.mjs`.
- Never throws:
  - every filesystem probe is wrapped;
  - config-dependent checks run only after the config validates, so the shapes are guaranteed;
  - the CLI has a top-level catch.
- Portability: nothing assumes a stack, and the default project dir comes from the file's location, not the cwd. The symlink case is the exception (first minor above).

### Size
| File | Lines |
|---|---|
| `doctor.mjs` | 183 |
| `doctor.test.mjs` | 312 |
| `project.config.schema.json` | 138 |
| `VERSION` | 3 |
| `config.mjs` | +23 / −12 |
| `config.test.mjs` | +81 / −1 |
| `package.json` | +1 / −1 |

That is about 741 added and 14 removed lines in 7 files, against a planned 490–600 (about 25% over). Most of it is the test file (312 against 200–240). Because nothing under `apps/` changes, this is a note only.

### Not verified
- The win32 `PATHEXT` branch (documented as best-effort).
- The CLI internal-error catch (no input makes `runDoctor` throw).
- That empty PATH entries never search the cwd (no direct test).
- Validating the schema with a real JSON Schema validator such as ajv (none is installed; the checks are the structural drift tests only).
- The api Jest count: `pnpm test` exited 0, but I did not pull the api count out of the log.
- API e2e and Playwright: not run, because no app changed.

VERDICT: PASS
