## 12-tester: agent-kit P1a-2 (doctor, schema, VERSION)

The new and extended tests pass (89/89), and so do lint, typecheck and `pnpm test`. I found no bugs in `doctor.mjs`, `config.mjs` or the schema. A mutation check on scratch copies killed 13 of 14 mutants; the one survivor is explained below.

**Files I changed** (test files only, no source):
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.test.mjs`: new, 312 lines.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs`: 5 schema drift tests appended (+81). One existing line changed: the import now also brings in `KEYS` and `PATTERNS`. No existing test body changed.

The test repos' `.claude/project.config.json` files are written with Node `fs` inside `os.tmpdir()/agent-kit-doctor-*` folders, which are deleted by `after()` (0 left after the run). I did not touch the real config or `settings.json`, and the guard was never triggered.

### AC → test → result
| AC | Test (`doctor.test.mjs` unless noted) | Result | Note |
|---|---|---|---|
| AC1 rows and exact messages | Table `AC1: <case> gives exactly the expected findings` (26 cases). Each one deep-equals `{ errors, warnings }` against literal strings. Cases: unknown key (with the full allowed-key list), missing config, `schemaVersion` 2, placeholder, `docs[1]` missing, `docs[0]` is a folder, `apps[0].docs[0]` missing, `apps[1].path` missing and as a file, app folder missing with its docs (checks order), `securityPaths` folder missing and as a file, file-name prefix that matches / matches nothing, review skill missing, core clash with and without `SKILL.md`, VERSION missing | PASS | |
| AC2 output and exit codes | `AC2: the CLI prints errors, then warnings, then the summary, and exits 1 on any error`; `AC2: the CLI exits 0 with only warnings or no findings`; `AC2: config-error lines match the line format too`; `AC2: an unknown argument or --project without a value exits 2 with usage on stderr` | PASS | Every finding line matches the AC2 regex. The full stdout is asserted, including the order. |
| AC3 short-circuit | `AC3: a missing app folder skips its path-style commands but still looks up bare names`; `AC3: an invalid config with a missing VERSION reports only config and VERSION errors`; the AC1 "unknown top-level key" case (AGENTS.md is missing too, yet only the config error is reported) | PASS | |
| AC4 never throws | `AC4: runDoctor never throws and returns an error for a broken project dir`: nonexistent dir, empty dir, config path that is a directory (EISDIR), bad JSON, a file passed as project dir | PASS | A missing VERSION is covered in AC1. |
| AC5 executable lookup | AC1 rows: bare command not on `pathEnv` (2 warnings, one per location); bare command without the execute bit; path command found under the app path; path command only at the repo root; path command without the execute bit; `fullCheck` path command at the root (no finding) and only under an app (warning) | PASS | Both coder wording variants ("relative to the app path" / "relative to the repo root") are asserted. |
| AC6 skills | AC1 rows: missing skill, core clash, clash without `SKILL.md` (only the clash is reported), unreferenced `.claude/skills/escalate/` (no finding) | PASS | |
| AC7 VERSION | `AC7: readVersion reports <case>` ×6 (not X.Y.Z, no `coreSkills`, empty `coreSkills`, bad skill name, unknown key, no `version`); `AC7: readVersion reports a missing file and reads the real VERSION` (`0.1.0` and the 6 names in order) | PASS | |
| AC8 real repo | `AC8: the real repo has no doctor errors and pnpm test runs the doctor CLI last`; `D6: without --project the CLI checks the repo it lives in, whatever the cwd` | PASS | `pnpm test` output ends with `agent-kit doctor: 0 errors, 0 warnings`. |
| AC9 fixtures | `AC9: the ShopLab, python-single and three-apps configs give no findings in a repo built from them` | PASS | ShopLab uses `loadConfig(repoRoot).config`. |
| AC10 schema | `config.test.mjs` › `the schema is draft-07 and sits where the ShopLab config $schema points`; `…keys, required lists and additionalProperties match KEYS at all 6 levels`; `…schemaVersion enum and name/verdict patterns match config.mjs`; `…requires sources when checks has lintFile or typecheck, and every $ref resolves`; `…path and extension patterns accept and reject what config.mjs does` | PASS | The last test is extra: it checks the `repoPath`, `appPath` and `exts` patterns against `validateConfig` on 16 path and 4 extension values. |
| AC11 no behaviour change in `config.mjs` | All 40 existing `config.test.mjs` tests, bodies unchanged | PASS | |
| AC12 neutral, no dependencies | `AC12: doctor.mjs imports only node: built-ins and ./config.mjs, runs nothing, and is neutral` (no `child_process`, `import(` or `require(`; no `shoplab\|pnpm\|apps/` in `doctor.mjs`, the schema or `VERSION`) | PASS | `package.json` diff is only the `test` script (1+/1−), so there is no new dependency. |
| AC13 full suite | `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | |

### Bugs found
None.

One test failed on the first run, and the cause was my own expectation. In `AC1: an app folder that is missing with its docs`, I had left out the `securityPaths[0]` error, but that folder lies under the missing `services/api`, so reporting it is correct. I fixed the expected list. No source was changed.

### Mutation check
I ran it on scratch copies under `/tmp/claude-1000/s/847163698218/scratchpad/mut/`, using the script `/tmp/claude-1000/s/847163698218/scratchpad/mutate.mjs`. The repo files were not touched; `doctor.mjs` is still 183 lines.

Killed (13 of 14):
- prefix match disabled
- path command resolved from the repo root instead of the app path
- no short-circuit for a missing app
- clash and missing-skill both reported
- execute bit ignored
- unknown VERSION key ignored
- CLI exits 0 on errors
- warnings printed before errors
- no early return on an invalid config
- unknown argument accepted
- app docs not checked
- `fullCheck` not checked
- empty `coreSkills` accepted

Survived (1): default dir taken from the cwd. The scratch copy has no real repo config, so the D6 test already fails at baseline and cannot show the difference there. In the real repo, D6 runs the CLI from an empty temp cwd, so a cwd-based default would give `file not found` errors and exit 1, which fails the test. I did not prove this in the scratch run.

### Commands run (this session)
```
$ node --test .claude/agent-kit/doctor.test.mjs .claude/agent-kit/config.test.mjs
# tests 89 / # pass 89 / # fail 0        (first run: 88/1, my wrong expectation, fixed as above)
$ pnpm lint        → apps/api Done, apps/web Done, exit 0
$ pnpm typecheck   → apps/api Done, apps/web Done, exit 0
$ pnpm test        → exit 0
  web: Test Files 6 passed (6), Tests 16 passed (16)
  api: Test Suites 3 passed, 3 total; Tests 9 passed, 9 total
  node --test (scripts, hooks, agent-kit): # tests 109 / # pass 109 / # fail 0
  agent-kit doctor: 0 errors, 0 warnings
$ node mutate.mjs (scratch) → 13 KILLED, 1 SURVIVED (explained above)
$ git diff --numstat master
  23 12 .claude/agent-kit/config.mjs
  81  1 .claude/agent-kit/config.test.mjs
   1  1 package.json
$ wc -l (untracked)
  3 VERSION · 183 doctor.mjs · 312 doctor.test.mjs · 257 project.config.schema.json
  (not counted: 321 .ai/runs/.../10-planner.md, 76 .ai/runs/.../11-coder-tooling.md, 584 docs/l5-setup-explained.md)
```
**Size:** 7 counted files, about 860 added and 14 removed lines. That is above the planner's estimate of 490–600, mainly because `doctor.test.mjs` is 312 lines (estimate 200–240) and the schema is 257 (estimate 90–120). The diff-size limit does not apply because nothing under `apps/` changed; the reviewer should note the size. Every new line I wrote is 120 characters or less. Older lines in `config.test.mjs` are longer, and I left them as they were.

### Not verified / NOT RUN
- **API e2e:** NOT RUN, because no app changed.
- **Playwright:** NOT RUN, because no user journey changed.
- **Internal-error catch in the CLI:** not tested, since no input I found makes `runDoctor` throw.
- **win32 `PATHEXT` branch:** not tested (the plan documents it as best-effort).
- **Empty PATH entries never search the cwd:** not tested directly. The bare-name tests pass an explicit `pathEnv`.

### Notes for the reviewer
- When VERSION is missing or invalid, `coreSkills` is `[]`, so the core-clash check does not run. The VERSION error is still reported, as D1 intends. This is not a bug.
- `docs/l5-setup-explained.md` (584 lines, untracked) is in the working tree, but this plan does not mention it. Confirm whether it belongs in this PR.

TESTS: PASS
