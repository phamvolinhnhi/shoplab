## 15-tester: agent-kit P1a-2, after the trim round

All of the run commands pass. After the trim, every AC that still applies keeps at least one real test, and all 5 mutants were killed. Two things are now covered only by running a command, not by an assertion: the "doctor is the last step of `pnpm test`" half of AC8, and the general "every `$ref` resolves" walk in AC10. Both were removed on the Owner's request, so I left them out (details below). I changed no source and no test files.

### AC → test → result
Tests are in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.test.mjs` unless marked `config.test.mjs` (`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs`).

| AC | Test | Result | Note |
|---|---|---|---|
| AC1 config validity (unknown key, missing file, schemaVersion, placeholder) | `AC1: an unknown top-level key / a missing config file / schemaVersion 2 / a placeholder gives exactly the expected findings` | PASS | Bad JSON is covered by `config.test.mjs` › `loadConfig never throws and returns config null for a missing file, bad JSON or an invalid config` |
| AC1 path existence (docs, apps[].docs, apps[].path, securityPaths) | `AC1: a missing docs file`, `a missing app docs file`, `a missing app folder`, `a missing securityPaths folder`, `a file-name prefix in securityPaths that matches a file` / `that matches no file` | PASS | The "is a folder / is a file" variants were removed by the Owner. The missing cases exercise the same probes. |
| AC1 executables (warning) | `AC1: a bare command that is not on pathEnv`, `a path command present only at the repo root`, `a path command without the execute bit`, both `fullCheck` rows | PASS | |
| AC1 review skill exists / core clash | `AC1: a missing review skill`, `AC1: a review skill named like a core skill` | PASS | |
| AC1 VERSION validity | `AC1: a missing VERSION` plus the AC7 rows | PASS | |
| AC1 "VERSION skill names" check | – | REMOVED (Owner) | Per 14-coder-tooling |
| AC2 line format, summary, exit 1 / 0 / 2 | `AC2: the CLI prints errors, then warnings, then the summary, and exits 1 on any error`; `AC2: the CLI exits 0 with only warnings or no findings`; `AC2: an unknown argument or --project without a value exits 2 with usage on stderr` | PASS | The LINE regex is asserted on every finding line |
| AC2/D1 internal-error line | – | REMOVED (Owner) | CLI catch removed. An uncaught throw still exits 1 through Node. |
| AC3 short-circuit | `AC3: a missing app folder skips its path-style commands but still looks up bare names`; `AC3: an invalid config with a missing VERSION reports only config and VERSION errors`; the AC1 unknown-key row (AGENTS.md is also missing, yet only the config error is reported) | PASS | |
| AC4 never throws | `AC4: runDoctor never throws and returns an error for a broken project dir` (nonexistent dir, empty dir, config path that is a directory) | PASS | Bad JSON → `config.test.mjs` loadConfig test. Missing VERSION → AC1 row. |
| AC5 executable lookup | AC1 rows: bare command via pathEnv only, path relative to the app and not the root, execute bit, fullCheck from the root | PASS | "Found under the app path" is covered by AC9 (the ShopLab config has `node_modules/.bin/eslint`) |
| AC6 skills | AC1 rows: missing skill, core clash, `an unreferenced project skill named like a core skill` (no finding) | PASS | |
| AC7 VERSION | `AC7: readVersion reports a version that is not X.Y.Z / no coreSkills / an empty coreSkills / an unknown key / no version`; `AC7: readVersion reports a missing file and reads the real VERSION` | PASS | |
| AC8 real repo has no errors | `AC8: the real repo has no doctor errors`; `D6: without --project the CLI checks the repo it lives in, whatever the cwd` | PASS | |
| AC8 `pnpm test` runs the doctor last | No test (the package.json regex test was removed by the Owner) | PASS (by command) | Proven only by the `pnpm test` output below, which ends with `agent-kit doctor: 0 errors, 0 warnings`, and by `package.json` line 10. No test guards against a regression. I did not re-add it because the Owner asked for its removal. |
| AC9 fixtures | `AC9: the ShopLab, python-single and three-apps configs give no findings in a repo built from them` | PASS | |
| AC10 schema | `config.test.mjs` › `the schema is draft-07 and sits where the ShopLab config $schema points`, `…keys, required lists and additionalProperties match KEYS at all 6 levels`, `…schemaVersion enum and name/verdict patterns match config.mjs`, `…requires sources when checks has lintFile or typecheck`, `…path and extension patterns accept and reject what config.mjs does` | PASS | The general "every `$ref` resolves" walk is REMOVED (Owner). `deref` still asserts the refs it follows (`apps.items`). Any other `$ref` added later would not be checked. |
| AC11 config.mjs unchanged behaviour | the existing `config.test.mjs` tests | PASS | |
| AC12 neutral, dependency-free | `AC12: doctor.mjs imports only node: built-ins and ./config.mjs, runs nothing, and is neutral` | PASS | |
| AC13 full suite | `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | |

**No AC lost all of its coverage.** I made no test changes.

### Bugs found
None.

### Commands run (this session, output read)
```
$ node --test .claude/agent-kit/*.test.mjs
# tests 80 / # pass 80 / # fail 0 / skipped 0 / todo 0        exit 0
$ node .claude/agent-kit/doctor.mjs
agent-kit doctor: 0 errors, 0 warnings                         exit 0
$ pnpm lint        → apps/api lint: Done, apps/web lint: Done, exit 0
$ pnpm typecheck   → apps/api typecheck: Done, apps/web typecheck: Done, exit 0
$ pnpm test        → exit 0
  apps/web: Test Files 6 passed (6), Tests 16 passed (16)
  apps/api: Test Suites 3 passed, 3 total; Tests 9 passed, 9 total
  node --test (scripts, hooks, agent-kit): # tests 100 / # pass 100 / # fail 0
  last line: agent-kit doctor: 0 errors, 0 warnings
```
Leftover `agent-kit-doctor-*` temp dirs after the runs: 0. `git status` is unchanged from the start of the session.

### Mutation spot-check
Script: `/tmp/claude-1000/s/847163698218/scratchpad/mutate15.mjs`
- **Setup.** It copies `doctor.mjs`, `doctor.test.mjs`, `config.mjs`, `VERSION`, the schema and `fixtures/` into `/tmp/claude-1000/s/847163698218/scratchpad/mut15/<mutant>/.claude/agent-kit/`, then runs `node --test doctor.test.mjs` in each copy. Repo files were only read.
- **First two attempts.** My first runner symlinked the rest of the repo, including `.claude/` settings and hooks, into scratch. The auto-mode classifier denied it, so I switched to plain copies of the kit files only. The first copy-only layout had a broken baseline because `makeRepo` reads `VERSION` from `<repoRoot>/.claude/agent-kit/`. I discarded those results and fixed the layout.
- **Baseline.** Three tests fail without the real repo: AC9, AC8 and D6, since they need the real `.claude/project.config.json`. A mutant counts as killed only when it makes a test fail that passed at baseline.

| Mutant | Result | Killing test |
|---|---|---|
| app-path resolution → repo root (`base = projectDir`) | KILLED | `AC1: a path command present only at the repo root gives exactly the expected findings` |
| execute bit ignored (`isExecutable` returns true for any file) | KILLED | `AC1: a path command without the execute bit gives exactly the expected findings` |
| core clash check dropped | KILLED | `AC1: a review skill named like a core skill gives exactly the expected findings` |
| empty `coreSkills` accepted (only a missing key is an error) | KILLED | `AC7: readVersion reports an empty coreSkills` |
| CLI exits 0 on errors | KILLED | `AC2: the CLI prints errors, then warnings, then the summary, and exits 1 on any error` |

5 of 5 killed.

### Not verified / NOT RUN
- **API e2e:** NOT RUN. No app code changed.
- **Playwright:** NOT RUN. No user journey changed.
- **Removed by the Owner, so they have no test** (the code paths are gone or noted): win32 `PATHEXT`, the CLI internal-error catch, and the VERSION skill-name check.
- **Covered only by running a command:**
  - AC8 "doctor is the last step of `pnpm test`";
  - the general schema `$ref` walk (only the refs that `deref` follows are asserted).
- **Default dir vs cwd (D6):** not mutation-tested this round. The D6 test needs the real repo, and symlinking it into scratch was denied. In 12-tester it was argued, not proven.
- **Empty PATH entries never search the cwd:** still not tested directly.
- **Out of plan scope:** `docs/l5-setup-explained.md` (untracked) is still in the working tree, as noted in 12-tester.

TESTS: PASS
